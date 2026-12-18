<?php
/**
 * Sharif office API v2 (/sharif/t/03 and later). Same SQLite database as v1, plus:
 *  - workspace claim: with no admin password configured, the first owner creates the workspace in one
 *    click and receives a recovery key (only its hash is stored, in <data dir>/owner.json);
 *  - invite links (#join=CODE) so team members and the office head never type a password;
 *  - public `site.get` for the landing page; `chat` collection; long sessions (minimal-friction policy).
 * POST JSON {action, ...}. Bearer token for team actions. Data lives OUTSIDE the web root:
 *   SHARIF_DATA_DIR env, or <parent of DOCUMENT_ROOT>/.sharif-data/sharif.sqlite
 * Admin password: api/admin-config.php (written at deploy from the SHARIF_ADMIN_PASSWORD secret),
 * or SHARIF_ADMIN_HASH (password_hash) env, or legacy SHARIF_MANAGER_SHA256 (sha256 of the key).
 */
declare(strict_types=1);
ini_set('display_errors', '0');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: no-referrer');

const COLLECTIONS = ['programs', 'tasks', 'speakers', 'team', 'budget', 'agenda', 'decisions', 'contacts', 'forms', 'responses', 'inquiries', 'materials', 'log', 'settings', 'chat'];
const ROLES = ['admin', 'manager', 'director', 'team', 'viewer'];
const SESSION_DAYS = 365;
const MAX_BODY = 2_000_000;

function out(array $a, int $status = 200): never { http_response_code($status); echo json_encode($a, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR); exit; }
function fail(int $status, string $msg): never { out(['error' => $msg], $status); }
set_exception_handler(function (Throwable $e) { error_log('sharif api: ' . $e->getMessage()); fail(500, 'خطای سرور. دوباره تلاش کنید.'); });

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') fail(405, 'فقط POST پذیرفته می‌شود.');
$local = PHP_SAPI === 'cli-server' && in_array($_SERVER['REMOTE_ADDR'] ?? '', ['127.0.0.1', '::1'], true);
if (!$local && (empty($_SERVER['HTTPS']) || $_SERVER['HTTPS'] === 'off') && ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') !== 'https') fail(403, 'اتصال HTTPS لازم است.');
$raw = file_get_contents('php://input', false, null, 0, MAX_BODY + 1);
if ($raw === false || strlen($raw) > MAX_BODY) fail(413, 'حجم درخواست زیاد است.');
$in = json_decode($raw, true);
if (!is_array($in) || !is_string($in['action'] ?? null)) fail(400, 'درخواست نامعتبر است.');
$action = $in['action'];

// ---------------------------------------------------------------- storage
function dataDir(): string {
    $dir = getenv('SHARIF_DATA_DIR') ?: dirname(rtrim((string)($_SERVER['DOCUMENT_ROOT'] ?? __DIR__ . '/../..'), '/')) . '/.sharif-data';
    if (!is_dir($dir) && !mkdir($dir, 0700, true) && !is_dir($dir)) throw new RuntimeException('data dir');
    return $dir;
}
function db(): PDO {
    static $pdo = null;
    if ($pdo) return $pdo;
    $pdo = new PDO('sqlite:' . dataDir() . '/sharif.sqlite', null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC]);
    $pdo->exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=4000; PRAGMA foreign_keys=ON;');
    $pdo->exec('CREATE TABLE IF NOT EXISTS records (collection TEXT NOT NULL, id TEXT NOT NULL, data TEXT NOT NULL, rev INTEGER NOT NULL DEFAULT 1, updated TEXT NOT NULL, PRIMARY KEY (collection, id))');
    $pdo->exec('CREATE TABLE IF NOT EXISTS users (name TEXT PRIMARY KEY, display TEXT, role TEXT NOT NULL, hash TEXT NOT NULL, created TEXT NOT NULL)');
    $pdo->exec('CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, name TEXT NOT NULL, role TEXT NOT NULL, display TEXT, expires INTEGER NOT NULL)');
    $pdo->exec('CREATE TABLE IF NOT EXISTS audit (id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, who TEXT, action TEXT, collection TEXT, rid TEXT)');
    $pdo->exec('CREATE TABLE IF NOT EXISTS invites (id TEXT PRIMARY KEY, hash TEXT NOT NULL UNIQUE, role TEXT NOT NULL, display TEXT, created TEXT NOT NULL, used INTEGER NOT NULL DEFAULT 0)');
    $pdo->exec('CREATE TABLE IF NOT EXISTS hits (k TEXT NOT NULL, bucket INTEGER NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (k, bucket))');
    return $pdo;
}
function nowIso(): string { return gmdate('Y-m-d\TH:i:s\Z'); }
function audit(string $who, string $act, string $col = '', string $rid = ''): void {
    db()->prepare('INSERT INTO audit (at, who, action, collection, rid) VALUES (?,?,?,?,?)')->execute([nowIso(), $who, $act, $col, $rid]);
}
function limit(string $kind, int $max, int $window): void {
    $ip = hash('sha256', ($_SERVER['REMOTE_ADDR'] ?? '') . '|' . $kind);
    $bucket = intdiv(time(), $window);
    $pdo = db();
    $pdo->prepare('INSERT INTO hits (k, bucket, n) VALUES (?,?,1) ON CONFLICT(k, bucket) DO UPDATE SET n = n + 1')->execute([$ip, $bucket]);
    $st = $pdo->prepare('SELECT n FROM hits WHERE k=? AND bucket=?'); $st->execute([$ip, $bucket]);
    if ((int)$st->fetchColumn() > $max) fail(429, 'تعداد درخواست‌ها زیاد است؛ کمی بعد تلاش کنید.');
    if (random_int(1, 50) === 1) $pdo->prepare('DELETE FROM hits WHERE bucket < ?')->execute([$bucket - 2]);
}
function getRecord(string $col, string $id): ?array {
    $st = db()->prepare('SELECT data, rev, updated FROM records WHERE collection=? AND id=?'); $st->execute([$col, $id]);
    $r = $st->fetch();
    return $r ? ['data' => json_decode($r['data'], true), 'rev' => (int)$r['rev'], 'updated' => $r['updated']] : null;
}
function listCollection(string $col): array {
    $st = db()->prepare('SELECT id, data FROM records WHERE collection=?'); $st->execute([$col]);
    $res = [];
    foreach ($st as $r) { $d = json_decode($r['data'], true); $d['id'] = $r['id']; $res[] = $d; }
    return $res;
}
function insertRecord(string $col, array $data, ?string $id = null): string {
    $id ??= substr($col, 0, 2) . '_' . bin2hex(random_bytes(6));
    $data['created'] ??= nowIso();
    $data['updated'] = nowIso();
    db()->prepare('INSERT INTO records (collection, id, data, rev, updated) VALUES (?,?,?,1,?)')->execute([$col, $id, json_encode($data, JSON_UNESCAPED_UNICODE), nowIso()]);
    return $id;
}

// ---------------------------------------------------------------- auth
function ownerFile(): string { return dataDir() . '/owner.json'; }
function configuredHash(): string {
    $cfg = __DIR__ . '/admin-config.php';
    if (is_file($cfg)) { if (!defined('SHARIF_INTERNAL')) define('SHARIF_INTERNAL', true); $hash = require $cfg; if (is_string($hash) && $hash !== '') return $hash; }
    return (string)(getenv('SHARIF_ADMIN_HASH') ?: '');
}
function ownerHash(): string {
    if (!is_file(ownerFile())) return '';
    $j = json_decode((string)file_get_contents(ownerFile()), true);
    return is_array($j) && is_string($j['hash'] ?? null) ? $j['hash'] : '';
}
function claimed(): bool { return configuredHash() !== '' || ownerHash() !== '' || (bool)getenv('SHARIF_MANAGER_SHA256'); }
function newSession(array $user): string {
    $token = rtrim(strtr(base64_encode(random_bytes(32)), '+/', '-_'), '=');
    db()->prepare('INSERT INTO sessions (token, name, role, display, expires) VALUES (?,?,?,?,?)')->execute([hash('sha256', $token), $user['name'], $user['role'], $user['display'], time() + SESSION_DAYS * 86400]);
    db()->prepare('DELETE FROM sessions WHERE expires < ?')->execute([time()]);
    return $token;
}
function adminCheck(string $password): bool {
    $owner = ownerHash();
    if ($owner !== '' && password_verify($password, $owner)) return true;
    $configured = configuredHash();
    if ($configured !== '') return password_verify($password, $configured);
    $legacy = getenv('SHARIF_MANAGER_SHA256');
    if ($legacy && strlen($legacy) === 64) return hash_equals(strtolower($legacy), hash('sha256', $password));
    return false;
}
function bearer(): string {
    $h = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';
    if (!$h && function_exists('getallheaders')) { foreach (getallheaders() as $k => $v) if (strtolower($k) === 'authorization') $h = $v; }
    return preg_match('/^Bearer\s+([A-Za-z0-9_-]{20,100})$/', trim($h), $m) ? $m[1] : '';
}
function currentUser(bool $required = true): ?array {
    static $user = false;
    if ($user === false) {
        $user = null;
        $t = bearer();
        if ($t) {
            $st = db()->prepare('SELECT name, role, display, expires FROM sessions WHERE token=?'); $st->execute([hash('sha256', $t)]);
            $r = $st->fetch();
            if ($r && (int)$r['expires'] > time()) $user = $r;
        }
    }
    if ($required && !$user) fail(401, 'نشست منقضی شده است؛ دوباره وارد شوید.');
    return $user;
}
function canWrite(array $u, string $col): bool {
    return match ($u['role']) {
        'admin', 'manager' => true,
        'director', 'team' => $col !== 'settings',
        default => false,
    };
}
function str(mixed $v, int $max = 200): string { return is_string($v) ? mb_substr(trim($v), 0, $max) : ''; }

// ---------------------------------------------------------------- public helpers
function findBySlug(string $col, string $slug): ?array {
    foreach (listCollection($col) as $r) if (($r['slug'] ?? '') === $slug) return $r;
    return null;
}
function publicSettings(): array {
    $s = getRecord('settings', 'site')['data'] ?? [];
    return array_intersect_key($s, array_flip(['officeName', 'parent', 'directorName', 'directorTitle', 'tagline', 'phones', 'email', 'address', 'channels', 'services', 'intakePrefix']));
}
function cleanAnswers(array $form, mixed $answers): array {
    if (!is_array($answers)) fail(422, 'پاسخ نامعتبر است.');
    $ids = [];
    foreach ($form['questions'] ?? [] as $q) if (isset($q['id'])) $ids[$q['id']] = $q['type'] ?? 'text';
    $clean = [];
    foreach ($answers as $k => $v) {
        if (!isset($ids[$k])) continue;
        if (is_array($v)) { $clean[$k] = array_slice(array_map(fn($x) => str((string)(is_scalar($x) ? $x : ''), 300), array_values($v)), 0, 50); }
        elseif (is_int($v) || is_float($v)) { $clean[$k] = $v; }
        elseif (is_string($v)) { $clean[$k] = mb_substr($v, 0, 5000); }
        elseif (is_bool($v)) { $clean[$k] = $v; }
    }
    return $clean;
}

// ---------------------------------------------------------------- actions
switch ($action) {
    // ------------------------------------------------ workspace (minimal-friction access)
    case 'hello': {
        limit('read', 240, 60);
        $u = currentUser(false);
        out(['claimed' => claimed(), 'user' => $u ? ['name' => $u['name'], 'role' => $u['role'], 'display' => $u['display']] : null, 'api' => 2]);
    }
    case 'claim': {
        limit('login', 10, 900);
        if (claimed()) fail(409, 'این فضای کار قبلاً ساخته شده است. با پیوند دعوت یا کلید بازیابی وارد شوید.');
        $key = implode('-', str_split(strtoupper(bin2hex(random_bytes(10))), 5));
        $fh = fopen(ownerFile(), 'x');
        if (!$fh) fail(409, 'این فضای کار قبلاً ساخته شده است.');
        fwrite($fh, json_encode(['hash' => password_hash($key, PASSWORD_DEFAULT), 'created' => nowIso()]));
        fclose($fh); @chmod(ownerFile(), 0600);
        $user = ['name' => 'admin', 'role' => 'admin', 'display' => str($in['display'] ?? '', 60) ?: 'مدیر سامانه'];
        $token = newSession($user);
        audit('admin', 'claim');
        out(['token' => $token, 'key' => $key, 'user' => $user]);
    }
    case 'recover': {
        limit('login', 10, 900);
        $key = strtoupper(trim((string)($in['key'] ?? '')));
        if ($key === '' || strlen($key) > 80 || !adminCheck($key)) { usleep(400000); fail(401, 'کلید درست نیست.'); }
        $user = ['name' => 'admin', 'role' => 'admin', 'display' => str($in['display'] ?? '', 60) ?: 'مدیر سامانه'];
        $token = newSession($user);
        audit('admin', 'recover');
        out(['token' => $token, 'user' => $user]);
    }
    case 'invite.create': {
        $u = currentUser(); if (!in_array($u['role'], ['admin', 'manager'], true)) fail(403, 'فقط مدیر می‌تواند دعوت بسازد.');
        $role = str($in['role'] ?? '', 20); $display = str($in['display'] ?? '', 60);
        if (!in_array($role, ROLES, true) || $role === 'admin') fail(422, 'نقش نامعتبر است.');
        if ($display === '') fail(422, 'نام نمایشی لازم است.');
        $code = rtrim(strtr(base64_encode(random_bytes(18)), '+/', '-_'), '=');
        $id = 'iv_' . bin2hex(random_bytes(5));
        db()->prepare('INSERT INTO invites (id, hash, role, display, created) VALUES (?,?,?,?,?)')->execute([$id, hash('sha256', $code), $role, $display, nowIso()]);
        audit($u['name'], 'invite.create', 'invites', $id);
        out(['id' => $id, 'code' => $code]);
    }
    case 'invite.list': {
        $u = currentUser(); if (!in_array($u['role'], ['admin', 'manager'], true)) fail(403, 'فقط مدیر.');
        out(['invites' => db()->query('SELECT id, role, display, created, used FROM invites ORDER BY created')->fetchAll()]);
    }
    case 'invite.revoke': {
        $u = currentUser(); if (!in_array($u['role'], ['admin', 'manager'], true)) fail(403, 'فقط مدیر.');
        $id = str($in['id'] ?? '', 40);
        db()->prepare('DELETE FROM invites WHERE id=?')->execute([$id]);
        db()->prepare('DELETE FROM sessions WHERE name=?')->execute([$id]);
        audit($u['name'], 'invite.revoke', 'invites', $id);
        out(['ok' => true]);
    }
    case 'join': {
        limit('login', 20, 900);
        $code = (string)($in['code'] ?? '');
        if (!preg_match('/^[A-Za-z0-9_-]{16,64}$/', $code)) fail(400, 'پیوند دعوت نامعتبر است.');
        $st = db()->prepare('SELECT id, role, display FROM invites WHERE hash=?'); $st->execute([hash('sha256', $code)]);
        $iv = $st->fetch();
        if (!$iv) { usleep(300000); fail(401, 'این پیوند دعوت باطل شده یا درست نیست.'); }
        db()->prepare('UPDATE invites SET used = used + 1 WHERE id=?')->execute([$iv['id']]);
        $user = ['name' => $iv['id'], 'role' => $iv['role'], 'display' => $iv['display']];
        $token = newSession($user);
        audit($iv['id'], 'join');
        out(['token' => $token, 'user' => $user]);
    }
    case 'site.get': {
        limit('read', 240, 60);
        $s = getRecord('settings', 'site')['data'] ?? [];
        $site = array_intersect_key($s, array_flip(['officeName', 'officeShort', 'parent', 'tagline', 'intro', 'mission', 'email', 'phones', 'address', 'channels', 'sitePeople', 'siteStats']));
        $stages = [['discover', 1, 'ارتباط و نیازسنجی', '#6e4ee0'], ['design', 2, 'طراحی و پرسش‌های مهم', '#1f78d1'], ['deal', 3, 'پیشنهاد و قرارداد', '#0b93a6'], ['faculty', 4, 'اساتید و آنبوردینگ', '#0e9a6c'], ['content', 5, 'محتوا و کیفیت', '#5f9d16'], ['promo', 6, 'اطلاع‌رسانی و ثبت‌نام', '#cf9a00'], ['ready', 7, 'آماده‌سازی اجرا', '#e8670e'], ['live', 8, 'روز اجرا', '#dc1f33'], ['after', 9, 'پسانشست و تسویه', '#b02f9b']];
        $formats = ['workshop' => 'کارگاه', 'seminar' => 'سمینار', 'conference' => 'همایش', 'course' => 'دوره', 'class' => 'کلاس', 'webinar' => 'وبینار', 'roundtable' => 'نشست تخصصی / میزگرد', 'bootcamp' => 'بوت‌کمپ', 'school' => 'مدرسه‌ی فصلی', 'mentoring' => 'منتورینگ / کلینیک'];
        $tasks = listCollection('tasks'); $speakers = listCollection('speakers');
        $programs = [];
        foreach (listCollection('programs') as $p) {
            $mode = $p['siteMode'] ?? '';
            if (!in_array($mode, ['teaser', 'full'], true) || ($p['status'] ?? '') === 'archived') continue;
            $mine = array_values(array_filter($tasks, fn($t) => ($t['pid'] ?? '') === $p['id'] && (($t['opt'] ?? '') !== 'filming' || ($p['filming'] ?? '') === 'yes')));
            $ess = array_values(array_filter($mine, fn($t) => !empty($t['ess'])));
            $base = $ess ?: $mine;
            $progress = $base ? (int)round(100 * count(array_filter($base, fn($t) => ($t['status'] ?? '') === 'done')) / count($base)) : 0;
            $stage = $stages[8];
            foreach ($stages as $s) {
                $hasEss = (bool)array_filter($mine, fn($t) => ($t['stage'] ?? '') === $s[0] && !empty($t['ess']));
                $open = array_filter($mine, fn($t) => ($t['stage'] ?? '') === $s[0] && (!$hasEss || !empty($t['ess'])) && ($t['status'] ?? '') !== 'done');
                if ($open) { $stage = $s; break; }
            }
            $card = ['slug' => $p['slug'] ?? '', 'title' => $p['title'] ?? '', 'subtitle' => $p['subtitle'] ?? '', 'format' => $p['format'] ?? '', 'formatTitle' => $formats[$p['format'] ?? ''] ?? '',
                'date' => $p['date'] ?? '', 'time' => $p['time'] ?? '', 'mode' => $mode, 'progress' => $progress,
                'stage' => ['key' => $stage[0], 'n' => $stage[1], 'title' => $stage[2], 'color' => $stage[3]], 'valueLine' => $p['valueLine'] ?? ''];
            if ($mode === 'full') {
                $card += ['org' => $p['org'] ?? '', 'audience' => $p['audience'] ?? '', 'outcomes' => $p['outcomes'] ?? [], 'venue' => $p['venue']['name'] ?? '',
                    'speakers' => array_values(array_map(fn($x) => ['name' => $x['name'] ?? '', 'affiliation' => $x['affiliation'] ?? '', 'topic' => $x['topic'] ?? ($x['sessionTitle'] ?? ''), 'photo' => $x['photo'] ?? ''],
                        array_filter($speakers, fn($x) => ($x['pid'] ?? '') === $p['id'] && empty($x['declined']) && ($x['public'] ?? true) !== false)))];
            }
            $programs[] = $card;
        }
        usort($programs, fn($a, $b) => strcmp($a['date'], $b['date']));
        out(['site' => $site ?: new stdClass(), 'programs' => $programs]);
    }
    case 'login': {
        limit('login', 10, 900);
        $name = strtolower(str($in['user'] ?? '', 60)); $pass = (string)($in['password'] ?? '');
        if ($name === '' || $pass === '' || strlen($pass) > 200) fail(400, 'نام کاربری و گذرواژه لازم است.');
        $user = null;
        if ($name === 'admin') { if (adminCheck($pass)) $user = ['name' => 'admin', 'role' => 'admin', 'display' => 'مدیر سامانه']; }
        else {
            $st = db()->prepare('SELECT name, role, display, hash FROM users WHERE name=?'); $st->execute([$name]);
            $r = $st->fetch();
            if ($r && password_verify($pass, $r['hash'])) $user = ['name' => $r['name'], 'role' => $r['role'], 'display' => $r['display']];
        }
        if (!$user) { usleep(400000); fail(401, 'نام کاربری یا گذرواژه درست نیست.'); }
        $token = newSession($user);
        audit($user['name'], 'login');
        out(['token' => $token, 'user' => $user]);
    }
    case 'logout': {
        $t = bearer(); if ($t) db()->prepare('DELETE FROM sessions WHERE token=?')->execute([hash('sha256', $t)]);
        out(['ok' => true]);
    }
    case 'pull': {
        $u = currentUser();
        $rows = db()->query('SELECT collection, id, data, rev, updated FROM records')->fetchAll();
        $records = array_map(fn($r) => ['collection' => $r['collection'], 'id' => $r['id'], 'data' => json_decode($r['data'], true), 'rev' => (int)$r['rev'], 'updated' => $r['updated']], $rows);
        out(['user' => ['name' => $u['name'], 'role' => $u['role'], 'display' => $u['display']], 'records' => $records]);
    }
    case 'put': {
        $u = currentUser();
        $col = str($in['collection'] ?? '', 30); $id = str($in['id'] ?? '', 64); $data = $in['data'] ?? null; $base = (int)($in['base'] ?? 0);
        if (!in_array($col, COLLECTIONS, true) || !preg_match('/^[A-Za-z0-9_:.-]{1,64}$/', $id) || !is_array($data)) fail(422, 'داده نامعتبر است.');
        if (!canWrite($u, $col)) fail(403, 'نقش شما اجازه‌ی این تغییر را ندارد.');
        $json = json_encode($data, JSON_UNESCAPED_UNICODE);
        if (strlen($json) > 400_000) fail(413, 'این مورد بیش از حد بزرگ است.');
        $pdo = db(); $pdo->beginTransaction();
        $cur = getRecord($col, $id);
        if ($cur && $base && $cur['rev'] !== $base) { $pdo->rollBack(); fail(409, 'نسخه‌ی جدیدتری روی سرور هست.'); }
        $rev = ($cur['rev'] ?? 0) + 1; $at = nowIso();
        $pdo->prepare('INSERT INTO records (collection, id, data, rev, updated) VALUES (?,?,?,?,?) ON CONFLICT(collection, id) DO UPDATE SET data=excluded.data, rev=excluded.rev, updated=excluded.updated')->execute([$col, $id, $json, $rev, $at]);
        $pdo->commit();
        if ($col !== 'log') audit($u['name'], 'put', $col, $id);
        out(['ok' => true, 'rev' => $rev, 'updated' => $at]);
    }
    case 'del': {
        $u = currentUser();
        $col = str($in['collection'] ?? '', 30); $id = str($in['id'] ?? '', 64);
        if (!in_array($col, COLLECTIONS, true) || !canWrite($u, $col)) fail(403, 'اجازه‌ی حذف ندارید.');
        db()->prepare('DELETE FROM records WHERE collection=? AND id=?')->execute([$col, $id]);
        audit($u['name'], 'del', $col, $id);
        out(['ok' => true]);
    }

    // ------------------------------------------------ public: forms
    case 'form.get': {
        limit('read', 240, 60);
        $f = findBySlug('forms', str($in['slug'] ?? '', 80));
        $u = currentUser(false);
        if (!$f || (!$u && ($f['status'] ?? '') !== 'open')) fail(404, 'این فرم پیدا نشد یا هنوز باز نیست.');
        out(['form' => $f, 'site' => publicSettings()]);
    }
    case 'form.submit': {
        limit('submit', 40, 600);
        $f = findBySlug('forms', str($in['slug'] ?? '', 80));
        if (!$f || ($f['status'] ?? '') !== 'open') fail(404, 'این فرم بسته است.');
        $answers = cleanAnswers($f, $in['answers'] ?? []);
        if (!$answers) fail(422, 'پاسخی ثبت نشد.');
        $meta = is_array($in['meta'] ?? null) ? array_intersect_key($in['meta'], array_flip(['round', 'score', 'max', 'durationSec'])) : [];
        $meta = array_map(fn($v) => is_numeric($v) ? 0 + $v : null, $meta);
        $pdo = db(); $pdo->beginTransaction();
        $code = null;
        $num = $f['settings']['numbering'] ?? null;
        if (is_array($num)) {
            $st = $pdo->prepare("SELECT COUNT(*) FROM records WHERE collection='responses' AND json_extract(data, '$.formId') = ?");
            $st->execute([$f['id']]);
            $code = str($num['prefix'] ?? '', 12) . ((int)($num['start'] ?? 1) + (int)$st->fetchColumn());
            $meta['code'] = $code;
        }
        insertRecord('responses', ['formId' => $f['id'], 'pid' => $f['pid'] ?? null, 'answers' => $answers, 'meta' => $meta]);
        if (($f['kind'] ?? '') === 'intake') {
            $pick = function (array $keys) use ($answers) { foreach ($keys as $k) if (isset($answers[$k])) return is_array($answers[$k]) ? implode('، ', $answers[$k]) : (string)$answers[$k]; return ''; };
            insertRecord('inquiries', ['code' => $code, 'status' => 'new', 'service' => $pick(['service']), 'name' => $pick(['name']), 'org' => $pick(['org']), 'phone' => $pick(['phone']), 'email' => $pick(['email']),
                'message' => $pick(['message', 'notes', 'details', 'description', 'tr_topic', 'fs_topic']), 'answers' => $answers, 'source' => 'form:' . $f['slug']]);
        }
        $pdo->commit();
        out(['ok' => true, 'code' => $code]);
    }
    case 'form.results': {
        limit('read', 240, 60);
        $f = findBySlug('forms', str($in['slug'] ?? '', 80));
        $u = currentUser(false);
        if (!$f || (!$u && empty($f['settings']['publicResults']) && empty($f['settings']['liveResults']))) fail(404, 'نتایج این فرم عمومی نیست.');
        $st = db()->prepare("SELECT id, data FROM records WHERE collection='responses' AND json_extract(data, '$.formId') = ?");
        $st->execute([$f['id']]);
        $responses = [];
        foreach ($st as $r) { $d = json_decode($r['data'], true); $d['id'] = $r['id']; $responses[] = $d; }
        out(['form' => $f, 'responses' => $responses]);
    }

    // ------------------------------------------------ public: participant page
    case 'page.get': {
        limit('read', 240, 60);
        $p = findBySlug('programs', str($in['slug'] ?? '', 80));
        $u = currentUser(false);
        if (!$p || (!$u && empty($p['published']))) fail(404, 'این صفحه پیدا نشد.');
        $pid = $p['id'];
        $keep = fn(array $rows, string $fields) => array_values(array_map(fn($r) => array_intersect_key($r, array_flip(explode(' ', $fields))), $rows));
        $speakers = array_filter(listCollection('speakers'), fn($s) => ($s['pid'] ?? '') === $pid && empty($s['declined']));
        $agenda = array_filter(listCollection('agenda'), fn($s) => ($s['pid'] ?? '') === $pid);
        $materials = array_filter(listCollection('materials'), fn($s) => ($s['pid'] ?? '') === $pid && !empty($s['public']));
        $forms = array_filter(listCollection('forms'), fn($f) => ($f['pid'] ?? '') === $pid && ($f['status'] ?? '') === 'open');
        out([
            'program' => array_intersect_key($p, array_flip(explode(' ', 'id title subtitle format date time org audience problems outcomes valueLine whyAttend bring faq venue pricing cert hue slug communityUrl'))),
            'speakers' => $keep($speakers, 'id name affiliation topic sessionTitle bio photo'),
            'agenda' => $keep($agenda, 'id day start dur kind title speakerId'),
            'materials' => $keep($materials, 'title url'),
            'forms' => $keep($forms, 'slug title kind'),
            'site' => publicSettings(),
        ]);
    }

    // ------------------------------------------------ admin
    case 'users.list': {
        $u = currentUser(); if ($u['role'] !== 'admin') fail(403, 'فقط مدیر سامانه.');
        $rows = db()->query('SELECT name, display, role, created FROM users ORDER BY created')->fetchAll();
        array_unshift($rows, ['name' => 'admin', 'display' => 'مدیر سامانه', 'role' => 'admin']);
        out(['users' => $rows]);
    }
    case 'users.save': {
        $u = currentUser(); if ($u['role'] !== 'admin') fail(403, 'فقط مدیر سامانه.');
        $name = strtolower(str($in['name'] ?? '', 40)); $role = str($in['role'] ?? '', 20); $pass = (string)($in['password'] ?? '');
        if (!preg_match('/^[a-z][a-z0-9._-]{2,39}$/', $name) || $name === 'admin') fail(422, 'نام کاربری لاتین، ۳ تا ۴۰ نویسه و غیر از admin باشد.');
        if (!in_array($role, ROLES, true) || $role === 'admin') fail(422, 'نقش نامعتبر است.');
        if (strlen($pass) < 6 || strlen($pass) > 72) fail(422, 'گذرواژه ۶ تا ۷۲ نویسه باشد.');
        db()->prepare('INSERT INTO users (name, display, role, hash, created) VALUES (?,?,?,?,?) ON CONFLICT(name) DO UPDATE SET display=excluded.display, role=excluded.role, hash=excluded.hash')
            ->execute([$name, str($in['display'] ?? '', 80) ?: $name, $role, password_hash($pass, PASSWORD_DEFAULT), nowIso()]);
        db()->prepare('DELETE FROM sessions WHERE name=?')->execute([$name]);
        audit('admin', 'users.save', 'users', $name);
        out(['ok' => true]);
    }
    case 'users.delete': {
        $u = currentUser(); if ($u['role'] !== 'admin') fail(403, 'فقط مدیر سامانه.');
        $name = strtolower(str($in['name'] ?? '', 40));
        db()->prepare('DELETE FROM users WHERE name=?')->execute([$name]);
        db()->prepare('DELETE FROM sessions WHERE name=?')->execute([$name]);
        audit('admin', 'users.delete', 'users', $name);
        out(['ok' => true]);
    }
    case 'backup': {
        $u = currentUser(); if ($u['role'] !== 'admin') fail(403, 'فقط مدیر سامانه.');
        $tmp = dataDir() . '/backup-' . bin2hex(random_bytes(4)) . '.sqlite';
        db()->exec('VACUUM INTO ' . db()->quote($tmp));
        $bin = file_get_contents($tmp); @unlink($tmp);
        audit('admin', 'backup');
        out(['sqlite' => base64_encode((string)$bin)]);
    }
    default:
        fail(404, 'عملیات ناشناخته است.');
}
