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

try {
    $tls = isset($_SERVER['HTTPS']) && !in_array($_SERVER['HTTPS'], ['', 'off'], true);
    $local = PHP_SAPI === 'cli-server' && in_array($_SERVER['REMOTE_ADDR'] ?? '', ['127.0.0.1','::1'], true);
    if (!$tls && !$local) fail(403, 'میز نشر از طریق نشانی HTTPS باز می‌شود.');

    define('PUBLISHER_INTERNAL', true);
    $config = __DIR__ . '/admin.php';
    $hash = is_file($config) ? require $config : getenv('PUBLISHER_PASSWORD_HASH');
    if (!is_string($hash) || $hash === '') fail(503, 'میز نشر آنلاین هنوز فعال نشده است. نسخهٔ آزمایشی آماده است.');

    $root = realpath($_SERVER['DOCUMENT_ROOT'] ?? '');
    if (!$root) throw new RuntimeException('Document root');
    $private = dirname($root) . '/.chaprah-publisher-' . substr(hash('sha256', $root), 0, 12);
    umask(0077);
    if (!is_dir($private) && !mkdir($private, 0700) && !is_dir($private)) throw new RuntimeException('Storage unavailable');
    if (is_link($private) || !is_writable($private)) throw new RuntimeException('Storage unavailable');

    ini_set('session.use_strict_mode', '1');
    ini_set('session.use_only_cookies', '1');
    session_save_path($private);
    session_name('chaprah_session');
    session_set_cookie_params(['path' => '/', 'secure' => $tls, 'httponly' => true, 'samesite' => 'Strict']);
    if (!session_start()) throw new RuntimeException('Session unavailable');

    $action = $_GET['action'] ?? 'load';
    $method = $_SERVER['REQUEST_METHOD'];
    if ($method !== ($action === 'load' ? 'GET' : 'POST')) fail(405, 'روش درخواست معتبر نیست.');
    $input = [];
    if ($method === 'POST') {
        if (strtolower(trim(explode(';', $_SERVER['CONTENT_TYPE'] ?? '')[0])) !== 'application/json') {
            fail(415, 'درخواست باید از خود برنامه ارسال شود.');
        }
        $body = file_get_contents('php://input', false, null, 0, 65537);
        if ($body === false || strlen($body) > 65536) fail(413, 'اندازهٔ درخواست از حد مجاز بیشتر است.');
        try { $input = json_decode($body, true, 64, JSON_THROW_ON_ERROR); }
        catch (JsonException $error) { fail(400, 'درخواست خوانده نشد.'); }
        if (!is_array($input)) fail(400, 'درخواست خوانده نشد.');
    }

    if ($action === 'login') {
        $password = $input['password'] ?? null;
        if (!is_string($password) || strlen($password) > 72) fail(401, 'گذرواژه صحیح نیست.');
        $ip = hash('sha256', $_SERVER['REMOTE_ADDR'] ?? '');
        locked($private . '/login.lock', function () use ($private, $ip, $password, $hash): void {
            $path = $private . '/attempts.json';
            $now = time();
            $attempts = array_filter(readJson($path, []), fn($entry) => $entry['until'] > $now);
            $entry = $attempts[$ip] ?? ['until' => $now + 900, 'count' => 0];
            if ($entry['count'] >= 8) fail(429, 'تعداد تلاش‌ها زیاد است. کمی بعد دوباره امتحان کنید.');
            if (!password_verify($password, $hash)) {
                $entry['count']++;
                $attempts[$ip] = $entry;
                writeJson($path, $attempts);
                fail(401, 'گذرواژه صحیح نیست.');
            }
            unset($attempts[$ip]);
            writeJson($path, $attempts);
        });
        session_regenerate_id(true);
        $_SESSION = ['csrf' => bin2hex(random_bytes(32)), 'at' => time(), 'key' => hash('sha256', $hash)];
        respond(200, ['ok' => true]);
    }

    if (!isset($_SESSION['csrf'], $_SESSION['at'], $_SESSION['key']) || $_SESSION['at'] < time() - 28800 || !hash_equals($_SESSION['key'], hash('sha256', $hash))) {
        fail(401, 'برای ادامه وارد میز نشر شوید.');
    }
    $_SESSION['at'] = time();
    $csrf = $_SESSION['csrf'];
    if ($method === 'POST' && !hash_equals($csrf, $_SERVER['HTTP_X_PUBLISHER_CSRF'] ?? '')) {
        fail(403, 'برای ادامه صفحه را تازه کنید.');
    }
    if ($action === 'logout') {
        $_SESSION = [];
        session_destroy();
        setcookie(session_name(), '', ['expires' => 1, 'path' => '/', 'secure' => $tls, 'httponly' => true, 'samesite' => 'Strict']);
        respond(200, ['ok' => true]);
    }
    session_write_close();

    $path = $private . '/books.json';
    if ($action === 'load') respond(200, readJson($path, ['revision' => 0, 'books' => []]) + ['csrf' => $csrf]);
    if ($action !== 'save') fail(404, 'مسیر درخواست پیدا نشد.');

    $data = locked($private . '/books.lock', function () use ($path, $input): array {
        $current = readJson($path, ['revision' => 0, 'books' => []]);
        if (($input['revision'] ?? null) !== $current['revision']) {
            respond(409, $current + ['error' => 'پرونده تازه شده است. دوباره آن را باز کنید.']);
        }

        $item = $input['book'] ?? null;
        if (!is_array($item)) fail(422, 'پروندهٔ کتاب معتبر نیست.');
        $book = [];
        foreach (['id'=>36,'title'=>140,'author'=>100,'owner'=>100,'due'=>10,'notes'=>2000,'stage'=>24] as $key => $limit) {
            $book[$key] = value($item, $key, $limit);
        }
        if (!$book['title'] || !$book['author'] || !preg_match('/^[a-f0-9-]{36}$/D', $book['id'])) {
            fail(422, 'عنوان، مؤلف یا شناسهٔ کتاب معتبر نیست.');
        }
        if ($book['due'] !== '') {
            $date = DateTimeImmutable::createFromFormat('!Y-m-d', $book['due']);
            if (!$date || $date->format('Y-m-d') !== $book['due']) fail(422, 'موعد پیگیری معتبر نیست.');
        }
        foreach (['art'=>5,'permit'=>3,'cover'=>3] as $key => $limit) {
            if (!is_int($item[$key] ?? null) || $item[$key] < 0 || $item[$key] > $limit) fail(422, 'وضعیت پرونده معتبر نیست.');
            $book[$key] = $item[$key];
        }
        $book['urgent'] = ($item['urgent'] ?? false) === true;

        $workflow = readJson(__DIR__ . '/workflow.json', []);
        $stages = $workflow['stages'];
        $old = null;
        $index = count($current['books']);
        foreach ($current['books'] as $position => $existing) {
            if ($existing['id'] !== $book['id']) continue;
            $index = $position;
            $old = $existing;
            break;
        }
        $destination = $book['stage'];
        $origin = $old['stage'] ?? 'received';
        if ($destination !== $origin && (!$old || !in_array($destination, array_slice($stages[$origin], 1), true))) {
            fail(422, 'تغییر به این مرحله مجاز نیست.');
        }
        if ($destination === 'sent' && ($book['permit'] !== 3 || $book['cover'] !== 3)) {
            fail(422, 'برای ارسال به چاپخانه، مجوز و تأیید جلد را تکمیل کنید.');
        }

        $events = [];
        if (!$old) $events[] = 'ثبت و دریافت کتاب';
        if ($origin !== $destination) $events[] = $stages[$origin][0] . ' ← ' . $stages[$destination][0];
        foreach (['permit'=>'مجوز','cover'=>'جلد'] as $key => $label) {
            if ($book[$key] === ($old[$key] ?? 0)) continue;
            if (!in_array($origin, $workflow['eligible'], true) || $origin === 'sent') {
                fail(422, 'پیگیری مجوز و جلد پس از تأیید ویرایش باز می‌شود.');
            }
            $events[] = $label . ' · ' . $workflow['parallel'][$key][$book[$key]];
        }
        $at = gmdate('Y-m-d\TH:i:s\Z');
        $book['history'] = array_slice(array_merge($old['history'] ?? [], array_map(fn($text) => ['text'=>$text,'at'=>$at], $events)), -100);
        $current['books'][$index] = $book;
        $current['revision']++;
        writeJson($path, $current);
        return $current;
    });
    respond(200, $data);
} catch (Throwable $error) {
    error_log('Chaprah API: ' . get_class($error));
    fail(500, 'ذخیره‌سازی یا ارتباط با میز نشر در دسترس نیست.');
}
