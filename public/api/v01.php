<?php
declare(strict_types=1);

ini_set('display_errors', '0');

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

function respond(int $status, array $data): void {
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}

function fail(int $status, string $message): void {
    respond($status, ['error' => $message]);
}

function readJson(string $path, array $fallback): array {
    if (!is_file($path)) return $fallback;
    return json_decode(file_get_contents($path), true, 512, JSON_THROW_ON_ERROR);
}

function writeJson(string $path, array $data): void {
    $temporary = tempnam(dirname($path), '.pending-');
    if ($temporary === false) throw new RuntimeException('Temporary file');
    try {
        $encoded = json_encode($data, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
        if (file_put_contents($temporary, $encoded) !== strlen($encoded) || !rename($temporary, $path)) {
            throw new RuntimeException('Write failed');
        }
    } finally {
        if (is_file($temporary)) unlink($temporary);
    }
}

function locked(string $file, callable $operation) {
    $lock = fopen($file, 'c');
    if ($lock === false) throw new RuntimeException('Lock unavailable');
    try {
        if (!flock($lock, LOCK_EX)) throw new RuntimeException('Lock failed');
        return $operation();
    } finally {
        fclose($lock);
    }
}

function value(array $input, string $key, int $limit): string {
    $text = $input[$key] ?? '';
    if (!is_string($text) || !preg_match('//u', $text) || preg_match('/^.{0,' . $limit . '}$/usD', $text) !== 1) {
        fail(422, 'یکی از مقدارهای پرونده معتبر نیست.');
    }
    return trim($text);
}

function validId(string $id): bool {
    return preg_match('/^(?=.*[a-z-])[a-z0-9-]{1,36}$/D', $id) === 1;
}

function moment(): string {
    return gmdate('Y-m-d\TH:i:s\Z');
}

function calendarDay(): DateTimeImmutable {
    return new DateTimeImmutable('today', new DateTimeZone('Asia/Tehran'));
}

function catalog(): array {
    return readJson(__DIR__ . '/../t/01/catalog.json', []);
}

function adminRecord(): array {
    return ['username'=>'admin','name'=>'مدیر نشر','role'=>'manager','phone'=>'','grants'=>[]];
}

function initialData(string $private): array {
    $collected = catalog();
    $legacy = readJson($private . '/books.json', ['books'=>[]]);
    $rows = [];
    $stages = [
        'received'=>'intake','review'=>'review','author'=>'author','recheck'=>'recheck','repair'=>'repair',
        'edit'=>'edit','editCheck'=>'editcheck','authorEdit'=>'author2','editReturn'=>'editcheck2',
        'layout'=>'layout','layoutCheck'=>'layoutcheck','proof'=>'proof','proofCheck'=>'proofcheck',
        'applyProof'=>'fixproof','mock'=>'mock','mockCheck'=>'mockcheck','applyMock'=>'fixmock',
        'pdf'=>'pdf','printCheck'=>'final','sent'=>'sent'
    ];
    foreach ($legacy['books'] as $book) {
        $at = $book['history'][0]['at'] ?? moment();
        $last = $book['history'][count($book['history']) - 1]['at'] ?? $at;
        $status = $book['stage'] === 'sent' ? 'done' : 'active';
        $id = $stages[$book['stage']] ?? 'intake';
        $history = [];
        foreach ($book['history'] as $event) {
            $history[] = ['id'=>bin2hex(random_bytes(16)),'kind'=>'migration','at'=>$event['at'],'actor'=>'نسخهٔ ۰۰',
                'from'=>'','to'=>$id,'owner'=>$book['owner'],'status'=>$status,'note'=>$event['text']];
        }
        $rows[] = $book + ['flow'=>'farda','flowVersion'=>1,'started'=>$at,'stageSince'=>$last,'updated'=>$last,
            'status'=>$status,'reason'=>'','username'=>'','files'=>[],'parallelOpen'=>isset(array_flip(['layout','layoutcheck','proof','proofcheck','fixproof','mock','mockcheck','fixmock','pdf','final','sent'])[$id])];
        $end = array_key_last($rows);
        $rows[$end]['stage'] = $id;
        $rows[$end]['history'] = $history;
    }
    return ['spaces'=>['farda'=>['id'=>'farda','name'=>'کتاب فردا','revision'=>0,'books'=>$rows,
        'profiles'=>$collected,'members'=>['admin'=>adminRecord()],'reads'=>[]]]];
}

function publicState(array $data, string $username, string $id, string $csrf): array {
    $spaces = array_filter($data['spaces'], fn($space) => $username === 'admin' || isset($space['members'][$username]));
    if (!$spaces) fail(403, 'به هیچ فضای نشری دسترسی ندارید.');
    $space = $spaces[$id] ?? reset($spaces);
    $me = $space['members'][$username] + ['root'=>$username === 'admin'];
    unset($me['hash']);
    $space['members'] = array_values(array_map(function ($member) {
        unset($member['hash']);
        return $member;
    }, $space['members']));
    $space['readAt'] = $space['reads'][$username] ?? '';
    unset($space['reads']);
    return ['space'=>$space,'spaces'=>array_values(array_map(fn($s)=>['id'=>$s['id'],'name'=>$s['name']],$spaces)),
        'user'=>$me,'csrf'=>$csrf];
}

function stage(array $profile, string $id): ?array {
    foreach ($profile['stages'] as $step) if ($step['id'] === $id) return $step;
    return null;
}

function flow(array $space, string $id, int $version): ?array {
    foreach ($space['profiles'] as $profile) if ($profile['id'] === $id && $profile['version'] === $version) return $profile;
    return null;
}

function latest(array $space, string $id): int {
    $max = 0;
    foreach ($space['profiles'] as $profile) if ($profile['id'] === $id) $max = max($max,$profile['version']);
    return $max;
}

function idsFrom(array $adjacent, string $origin, callable $condition): array {
    $stack = [$origin];
    $seen = [];
    while ($stack) {
        $next = array_pop($stack);
        if (isset($seen[$next])) continue;
        $seen[$next] = true;
        foreach ($adjacent[$next] as $id) if ($condition($id)) $stack[] = $id;
    }
    return $seen;
}

function makeProfile(array $raw, array $space): array {
    $id = value($raw,'id',36);
    $name = value($raw,'name',100);
    $steps = $raw['stages'] ?? [];
    if (!validId($id) || $name === '' || !is_array($steps) || !array_is_list($steps) || count($steps) < 2 || count($steps) > 32) fail(422,'نام الگو و ۲ تا ۳۲ مرحله لازم است.');
    $requirePermit = ($raw['requirePermit'] ?? false) === true;
    $requireCover = ($raw['requireCover'] ?? false) === true;
    $stages = [];
    $graph = [];
    $parallel = [];
    foreach ($steps as $rawStep) {
        if (!is_array($rawStep)) fail(422,'مرحله نامعتبر است.');
        $key = value($rawStep,'id',36);
        $label = value($rawStep,'name',75);
        $phase = value($rawStep,'phase',75);
        $role = value($rawStep,'role',75);
        $days = $rawStep['days'] ?? null;
        $next = $rawStep['next'] ?? null;
        if (!validId($key) || isset($graph[$key]) || $label === '' || $phase === '' || $role === '' || !is_int($days) || $days < 0 || $days > 365 || !is_array($next) || !array_is_list($next) || count($next) > 32) fail(422,'نام، نقش، مقصد و مهلت مرحله را بررسی کنید.');
        foreach ($next as $target) if (!is_string($target) || !validId($target) || $target === $key) fail(422,'مقصد مرحله معتبر نیست.');
        if (count(array_unique($next)) !== count($next)) fail(422,'مقصدهای تکراری مجاز نیستند.');
        $startsParallel = ($rawStep['parallel'] ?? false) === true;
        $stages[] = ['id'=>$key,'name'=>$label,'phase'=>$phase,'role'=>$role,'days'=>$days,'parallel'=>$startsParallel,'next'=>$next];
        $graph[$key] = $next;
        $parallel[$key] = $startsParallel;
    }
    $start = $stages[0]['id'];
    $end = $stages[array_key_last($stages)]['id'];
    foreach ($graph as $key => $targets) {
        if (($key === $end) !== !$targets) fail(422,'فقط مرحلهٔ نهایی باید بدون مقصد باشد.');
        foreach ($targets as $target) if (!array_key_exists($target,$graph)) fail(422,'مقصد مرحله در الگو وجود ندارد.');
    }
    $always = fn($id) => true;
    if (count(idsFrom($graph,$start,$always)) !== count($stages)) fail(422,'همهٔ مراحل باید از دریافت قابل دسترس باشند.');
    foreach (array_keys($graph) as $key) if (!isset(idsFrom($graph,$key,$always)[$end])) fail(422,'همهٔ مراحل باید راهی به پایان داشته باشند.');
    $parallel[$end] = false;
    if (($requirePermit || $requireCover) && !$parallel[$start] && isset(idsFrom($graph,$start,fn($key) => !$parallel[$key])[$end])) fail(422,'همهٔ مسیرها باید پیش از تحویل از مرحلهٔ آغاز مجوز و جلد بگذرند.');
    return ['id'=>$id,'name'=>$name,'version'=>latest($space,$id)+1,'requirePermit'=>$requirePermit,
        'requireCover'=>$requireCover,'stages'=>$stages];
}

function allowed(array $user, string $flow, string $stage): bool {
    return $user['role'] === 'manager' || ($user['role'] === 'editor' && in_array($flow . '/' . $stage,$user['grants'] ?? [],true));
}

function findBook(array $space, string $id): ?int {
    foreach ($space['books'] as $index => $book) if ($book['id'] === $id) return $index;
    return null;
}

function updateBook(array $raw, array $space, array $user): array {
    $id = value($raw,'id',36);
    if (!validId($id)) fail(422,'شناسهٔ پرونده معتبر نیست.');
    $position = findBook($space,$id);
    $old = $position === null ? null : $space['books'][$position];
    $version = $raw['flowVersion'] ?? null;
    $flow = value($raw,'flow',36);
    if (!is_int($version)) fail(422,'بازبینی الگو معتبر نیست.');
    $profile = flow($space,$flow,$version);
    if (!$profile || ($old && ($flow !== $old['flow'] || $version !== $old['flowVersion'])) ||
        (!$old && latest($space,$flow) !== $version)) fail(422,'الگو یا بازبینی صحیح را انتخاب کنید.');
    $origin = $old['stage'] ?? $profile['stages'][0]['id'];
    if (!allowed($user,$flow,$origin)) fail(403,'اجازهٔ تغییر پرونده در این مرحله را ندارید.');
    $destination = value($raw,'stage',36);
    $step = stage($profile,$destination);
    if (!$step || ($origin !== $destination && (!$old || !in_array($destination,stage($profile,$origin)['next'],true)))) fail(422,'گذار به این مرحله در الگو مجاز نیست.');
    $book = [];
    foreach (['title'=>140,'author'=>100,'username'=>40,'notes'=>2000,'due'=>10,'reason'=>220,'status'=>12] as $key=>$limit) $book[$key] = value($raw,$key,$limit);
    if ($book['title'] === '' || $book['author'] === '') fail(422,'عنوان و نام مؤلف لازم است.');
    $owner = $space['members'][$book['username']] ?? null;
    if ($book['username'] !== '' && (!$owner || !allowed($owner,$flow,$destination)) && !($old && $old['stage'] === $destination && $old['username'] === $book['username'])) fail(422,'برای مرحلهٔ مقصد، مسئول دارای دسترسی را انتخاب کنید.');
    $book['owner'] = $owner['name'] ?? ($old && $old['username'] === '' ? $old['owner'] : '');
    $moveNote = value($raw,'moveNote',400);
    $moves = $origin !== $destination;
    $stages = array_column($profile['stages'],'id');
    $done = end($stages) === $destination;
    if ($moves && array_search($origin,$stages,true) > array_search($destination,$stages,true) && $moveNote === '') fail(422,'برای بازگشت، توضیح کوتاهی ثبت کنید.');
    $book['parallelOpen'] = ($old['parallelOpen'] ?? false) || ($step['parallel'] ?? false);
    foreach (['permit','cover'] as $key) {
        $number = $raw[$key] ?? 0;
        if (!is_int($number) || $number < 0 || $number > 3) fail(422,'وضعیت مجوز یا جلد معتبر نیست.');
        $book[$key] = $book['parallelOpen'] ? $number : 0;
    }
    if ($done && (($profile['requirePermit'] && $book['permit'] !== 3) || ($profile['requireCover'] && $book['cover'] !== 3))) fail(422,'پیش‌نیازهای مجوز و جلد را قبل از تحویل کامل کنید.');
    if ($done) {
        $book['due'] = '';
        $book['status'] = 'done';
    } else {
        if (!in_array($book['status'],['active','waiting','hold'],true)) fail(422,'وضعیت پرونده معتبر نیست.');
        if ($book['status'] !== 'active' && $book['reason'] === '') fail(422,'برای انتظار یا تعلیق، دلیل پیگیری را ثبت کنید.');
        if ($book['due'] !== '') {
            $day = DateTimeImmutable::createFromFormat('!Y-m-d',$book['due']);
            if (!$day || $day->format('Y-m-d') !== $book['due']) fail(422,'موعد پیگیری معتبر نیست.');
        } elseif (!$old || $moves) {
            if ($step['days'] > 0) $book['due'] = calendarDay()->modify('+' . $step['days'] . ' days')->format('Y-m-d');
        } else $book['due'] = $old['due'];
    }
    $now = moment();
    $checks = $old['checks'] ?? [];
    $completed = $raw['completed'] ?? array_column(array_filter($checks,fn($item)=>$item['done']),'id');
    if (!is_array($completed) || !array_is_list($completed) || count($completed) > 30) fail(422,'فهرست اصلاحات معتبر نیست.');
    foreach ($checks as &$item) {
        $marked = in_array($item['id'],$completed,true);
        if ($marked === $item['done']) continue;
        $item['done'] = $marked;
        $item['checkedBy'] = $user['name'];
        $item['checkedAt'] = $now;
    }
    unset($item);
    $newCheck = value($raw,'newCheck',300);
    if ($newCheck !== '') {
        if (count($checks) >= 30) fail(422,'سقف فهرست اصلاحات ۳۰ مورد است.');
        $checks[] = ['id'=>bin2hex(random_bytes(16)),'stage'=>$destination,'text'=>$newCheck,
            'at'=>$now,'actor'=>$user['name'],'done'=>false];
    }
    if ($done && array_filter($checks,fn($item)=>!$item['done'])) fail(422,'اصلاحات ثبت‌شده را پیش از تحویل تکمیل کنید.');
    $changedChecks = $checks !== ($old['checks'] ?? []);
    $book['checks'] = $checks;
    $book += ['id'=>$id,'flow'=>$flow,'flowVersion'=>$version,'stage'=>$destination,'urgent'=>($raw['urgent'] ?? false) === true,
        'started'=>$old['started'] ?? $now,'stageSince'=>!$old || $moves ? $now : $old['stageSince'],
        'updated'=>$now,'files'=>$old['files'] ?? [],'history'=>$old['history'] ?? []];
    if (!$old || $moves || $old['username'] !== $book['username'] || $old['status'] !== $book['status'] ||
        $old['permit'] !== $book['permit'] || $old['cover'] !== $book['cover'] || $moveNote !== '' || $changedChecks) {
        $book['history'][] = ['id'=>bin2hex(random_bytes(16)),'kind'=>!$old ? 'register' : ($moves ? 'handoff' : 'change'),
            'at'=>$now,'actor'=>$user['name'],'from'=>$old['stage'] ?? '', 'to'=>$destination,'owner'=>$book['owner'],
            'status'=>$book['status'],'permit'=>$book['permit'],'cover'=>$book['cover'],'note'=>$moveNote ?: ($changedChecks ? 'فهرست اصلاحات به‌روزرسانی شد.' : $book['reason'])];
    }
    return $book;
}

function readPost(): array {
    $text = file_get_contents('php://input',false,null,0,131073);
    if ($text === false || strlen($text) > 131072) fail(413,'درخواست بیش از حد بزرگ است.');
    try { $input = json_decode($text,true,64,JSON_THROW_ON_ERROR); }
    catch (JsonException $error) { fail(400,'درخواست خوانده نشد.'); }
    if (!is_array($input)) fail(400,'درخواست خوانده نشد.');
    return $input;
}

function readAccount(array $data, string $username): ?array {
    foreach ($data['spaces'] as $space) if (isset($space['members'][$username])) return $space['members'][$username];
    return null;
}

function permittedKeys(array $space, array $new): array {
    if (!is_array($new['grants'] ?? null) || count($new['grants']) > 256) fail(422,'اختیار مراحل نامعتبر است.');
    $known = [];
    foreach ($space['profiles'] as $profile) foreach ($profile['stages'] as $step) $known[$profile['id'] . '/' . $step['id']] = true;
    $keys = [];
    foreach ($new['grants'] as $key) {
        if (!is_string($key) || !isset($known[$key])) fail(422,'یکی از مراحل انتخاب‌شده وجود ندارد.');
        $keys[$key] = true;
    }
    return array_keys($keys);
}

function saveMember(array $input, array $data, array $space): array {
    $username = strtolower(value($input,'username',40));
    $name = value($input,'name',100);
    $role = value($input,'role',10);
    $phone = value($input,'phone',16);
    $password = $input['password'] ?? '';
    if (!preg_match('/^[a-z0-9][a-z0-9._-]{2,39}$/D',$username) || $username === 'admin' || $name === '' ||
        !in_array($role,['manager','editor','viewer'],true) || ($phone !== '' && !preg_match('/^\+?\d{8,15}$/D',$phone))) fail(422,'اطلاعات همکار معتبر نیست.');
    $old = $space['members'][$username] ?? null;
    if ($old && ($input['editing'] ?? false) !== true) fail(422,'این نام کاربری قبلاً ثبت شده است.');
    if (!$old && readAccount($data,$username)) fail(422,'این نام کاربری قبلاً ثبت شده است.');
    if (!is_string($password) || strlen($password) > 72 || str_contains($password,"\0") || ((!$old || $password !== '') && strlen($password) < 12)) fail(422,'گذرواژه باید بین ۱۲ تا ۷۲ بایت باشد.');
    return ['username'=>$username,'name'=>$name,'role'=>$role,'phone'=>$phone,
        'hash'=>$password === '' ? $old['hash'] : password_hash($password,PASSWORD_DEFAULT),
        'grants'=>$role === 'editor' ? permittedKeys($space,$input) : []];
}

function saveAttachment(array $space, array $user, string $store): array {
    $id = $_POST['book'] ?? '';
    if (!is_string($id) || !validId($id)) fail(422,'شناسهٔ پرونده معتبر نیست.');
    $index = findBook($space,$id);
    if ($index === null) fail(404,'پرونده پیدا نشد.');
    $book = $space['books'][$index];
    if (!allowed($user,$book['flow'],$book['stage'])) fail(403,'اجازهٔ افزودن پیوست در این مرحله را ندارید.');
    $file = $_FILES['file'] ?? [];
    if (!is_array($file) || ($file['error'] ?? null) !== UPLOAD_ERR_OK || !is_int($file['size']) ||
        $file['size'] < 1 || $file['size'] > 5 * 1024 * 1024 || count($book['files']) >= 25) fail(422,'پیوست نامعتبر است. حداکثر ۵ مگابایت و ۲۵ پیوست برای هر کتاب.');
    $name = value($file,'name',165);
    if (!preg_match('/\.(pdf|docx|odt|txt|png|jpe?g|webp|zip)$/iD',$name)) fail(422,'نوع این پیوست پشتیبانی نمی‌شود.');
    $used = 0;
    foreach ($space['books'] as $item) $used += array_sum(array_column($item['files'],'size'));
    if ($used + $file['size'] > 100 * 1024 * 1024) fail(422,'سقف پیوست‌های این فضای نشر ۱۰۰ مگابایت است.');
    $fileId = bin2hex(random_bytes(16));
    $target = $store . '/' . $fileId;
    if (!move_uploaded_file($file['tmp_name'],$target)) throw new RuntimeException('File storage');
    chmod($target,0600);
    $book['files'][] = ['id'=>$fileId,'name'=>$name,'size'=>$file['size'],'at'=>moment(),'stage'=>$book['stage'],'actor'=>$user['name']];
    $space['books'][$index] = $book;
    return [$space,$target];
}

try {
    $tls = isset($_SERVER['HTTPS']) && !in_array(strtolower($_SERVER['HTTPS']),['off',''],true);
    $local = PHP_SAPI === 'cli-server' && in_array($_SERVER['REMOTE_ADDR'] ?? '',['127.0.0.1','::1'],true);
    if (!$tls && !$local) fail(403,'میز نشر از طریق نشانی HTTPS باز می‌شود.');
    define('PUBLISHER_INTERNAL',true);
    $config = __DIR__ . '/admin.php';
    $hash = is_file($config) ? require $config : getenv('PUBLISHER_PASSWORD_HASH');
    if (!is_string($hash) || $hash === '') fail(503,'میز نشر آنلاین هنوز فعال نشده است.');
    $root = realpath($_SERVER['DOCUMENT_ROOT'] ?? '');
    if (!$root || dirname($root) === $root) throw new RuntimeException('Document root');
    $private = dirname($root) . '/.chaprah-publisher-' . substr(hash('sha256',$root),0,12);
    umask(0077);
    if (!is_dir($private) && !mkdir($private,0700) && !is_dir($private)) throw new RuntimeException('Private directory');
    $uploads = $private . '/files-v01';
    if (!is_dir($uploads) && !mkdir($uploads,0700) && !is_dir($uploads)) throw new RuntimeException('Attachments directory');
    if (is_link($private) || is_link($uploads) || !is_writable($private)) throw new RuntimeException('Private storage unavailable');

    $db = $private . '/workspaces-v01.json';
    $lock = $private . '/workspaces-v01.lock';
    $read = fn() => readJson($db,[]);
    // The production handover imports version 00 once without overwriting its storage.
    if (!is_file($db)) locked($lock,function () use ($db,$private) { if (!is_file($db)) writeJson($db,initialData($private)); });
    ini_set('session.use_strict_mode','1');
    ini_set('session.use_only_cookies','1');
    session_save_path($private);
    session_name('chaprah_v01');
    session_set_cookie_params(['path'=>'/','secure'=>$tls,'httponly'=>true,'samesite'=>'Strict']);
    if (!session_start()) throw new RuntimeException('Session failed');

    $action = $_GET['action'] ?? 'load';
    $method = $_SERVER['REQUEST_METHOD'];
    if (!is_string($action) || $method !== (in_array($action,['load','download'],true) ? 'GET' : 'POST')) fail(405,'روش درخواست معتبر نیست.');
    if ($method === 'POST' && $action !== 'file' && strtolower(trim(explode(';',$_SERVER['CONTENT_TYPE'] ?? '')[0])) !== 'application/json') fail(415,'قالب درخواست معتبر نیست.');
    $input = $method === 'POST' && $action !== 'file' ? readPost() : [];
    if ($action === 'login') {
        $username = strtolower(value($input,'username',40));
        $password = $input['password'] ?? '';
        if (!is_string($password) || strlen($password) > 72 || str_contains($password,"\0")) fail(401,'نام کاربری یا گذرواژه صحیح نیست.');
        $remote = hash('sha256',$_SERVER['REMOTE_ADDR'] ?? '');
        locked($private . '/auth-v01.lock',function () use ($private,$remote,$read,$hash,$username,$password) {
            $path = $private . '/auth-v01.json';
            $now = time();
            $attempts = array_filter(readJson($path,[]),fn($attempt) => $attempt['until'] > $now);
            $current = $attempts[$remote] ?? ['until'=>$now+900,'count'=>0];
            if ($current['count'] >= 10) fail(429,'تعداد تلاش‌ها زیاد است. بعداً دوباره امتحان کنید.');
            $hashUsed = $username === 'admin' ? $hash : (readAccount($read(),$username)['hash'] ?? '');
            if (!password_verify($password,$hashUsed ?: $hash) || !$hashUsed) {
                $current['count']++;
                $attempts[$remote] = $current;
                writeJson($path,$attempts);
                fail(401,'نام کاربری یا گذرواژه صحیح نیست.');
            }
            unset($attempts[$remote]);
            writeJson($path,$attempts);
            session_regenerate_id(true);
            $_SESSION = ['username'=>$username,'csrf'=>bin2hex(random_bytes(32)),'at'=>time(),'key'=>hash('sha256',$hashUsed)];
        });
        respond(200,['ok'=>true]);
    }

    $username = $_SESSION['username'] ?? '';
    $csrf = $_SESSION['csrf'] ?? '';
    $data = $read();
    $hashUsed = $username === 'admin' ? $hash : (readAccount($data,$username)['hash'] ?? '');
    if (!$username || !$csrf || !$hashUsed || !hash_equals(hash('sha256',$hashUsed),$_SESSION['key'] ?? '') || ($_SESSION['at'] ?? 0) < time()-28800) fail(401,'برای ادامه وارد میز نشر شوید.');
    $_SESSION['at'] = time();
    if ($method === 'POST' && !hash_equals($csrf,$_SERVER['HTTP_X_CHAPRAH_CSRF'] ?? '')) fail(403,'برای ادامه صفحه را تازه کنید.');
    if ($action === 'logout') {
        $_SESSION = [];
        session_destroy();
        setcookie(session_name(),'', ['expires'=>1,'path'=>'/','secure'=>$tls,'httponly'=>true,'samesite'=>'Strict']);
        respond(200,['ok'=>true]);
    }
    session_write_close();

    $id = $_GET['workspace'] ?? '';
    if (!is_string($id) || ($id !== '' && !validId($id))) fail(422,'شناسهٔ فضای نشر معتبر نیست.');
    if ($action === 'load') respond(200,publicState($data,$username,$id,$csrf));
    $space = $data['spaces'][$id] ?? null;
    if (!$space || !isset($space['members'][$username])) fail(403,'به این فضای نشر دسترسی ندارید.');
    if ($action === 'download') {
        $fileId = $_GET['file'] ?? '';
        $bookId = $_GET['book'] ?? '';
        if (!is_string($fileId) || !is_string($bookId) || !preg_match('/^[a-f0-9]{32}$/D',$fileId) || !validId($bookId)) fail(404,'پیوست پیدا نشد.');
        $position = findBook($space,$bookId);
        $files = $position === null ? [] : $space['books'][$position]['files'];
        foreach ($files as $file) {
            if ($file['id'] !== $fileId) continue;
            $stored = $uploads . '/' . $fileId;
            if (!is_file($stored)) break;
            header('Content-Type: application/octet-stream');
            header('Content-Disposition: attachment; filename="chaprah-attachment"; filename*=UTF-8\'\'' . rawurlencode($file['name']));
            header('Content-Length: ' . filesize($stored));
            readfile($stored);
            exit;
        }
        fail(404,'پیوست پیدا نشد.');
    }

    $next = locked($lock,function () use ($read,$db,$uploads,$username,$id,$csrf,$action,$input) {
        $data = $read();
        $space = $data['spaces'][$id];
        $user = $space['members'][$username];
        $revision = $action === 'file' ? filter_input(INPUT_POST,'revision',FILTER_VALIDATE_INT) : ($input['revision'] ?? null);
        if ($action !== 'read' && $revision !== $space['revision']) fail(409,'داده تغییر کرده است. پرونده را دوباره باز کنید.');
        $uploaded = null;
        switch ($action) {
            case 'book':
                $raw = $input['book'] ?? null;
                if (!is_array($raw)) fail(422,'پرونده معتبر نیست.');
                $book = updateBook($raw,$space,$user);
                $index = findBook($space,$book['id']) ?? count($space['books']);
                $space['books'][$index] = $book;
                break;
            case 'profile':
                if ($user['role'] !== 'manager') fail(403,'فقط مدیر نشر می‌تواند الگو را منتشر کند.');
                $profile = $input['profile'] ?? null;
                if (!is_array($profile) || count($space['profiles']) >= 160) fail(422,'ورودی الگو یا تعداد بازبینی‌ها نامعتبر است.');
                $space['profiles'][] = makeProfile($profile,$space);
                break;
            case 'member':
                if ($user['role'] !== 'manager') fail(403,'فقط مدیر نشر می‌تواند اعضا را مدیریت کند.');
                $person = saveMember($input,$data,$space);
                $space['members'][$person['username']] = $person;
                break;
            case 'workspace':
                if ($username !== 'admin') fail(403,'فقط مدیر سامانه می‌تواند فضای تازه ایجاد کند.');
                $name = value($input,'name',100);
                if ($name === '') fail(422,'نام انتشارات لازم است.');
                $id = 'nashr-' . bin2hex(random_bytes(8));
                $space = ['id'=>$id,'name'=>$name,'revision'=>-1,'books'=>[],'members'=>['admin'=>adminRecord()],
                    'profiles'=>[catalog()[0]],'reads'=>[]];
                break;
            case 'read':
                $space['reads'][$username] = moment();
                break;
            case 'file':
                [$space,$uploaded] = saveAttachment($space,$user,$uploads);
                break;
            default:
                fail(404,'مسیر درخواست پیدا نشد.');
        }
        if ($action !== 'read') $space['revision']++;
        $data['spaces'][$id] = $space;
        try { writeJson($db,$data); }
        catch (Throwable $error) { if ($uploaded) unlink($uploaded); throw $error; }
        return publicState($data,$username,$id,$csrf);
    });
    respond(200,$next);
} catch (Throwable $error) {
    error_log('Chaprah 01 API: ' . get_class($error) . ' at line ' . $error->getLine());
    fail(500,'ذخیره‌سازی یا ارتباط با میز نشر در دسترس نیست.');
}
