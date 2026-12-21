<?php
// API админ-панели. Все запросы — POST с JSON и заголовком X-CSRF.
declare(strict_types=1);
require __DIR__ . '/auth.php';
require __DIR__ . '/../inc/notify.php';
require __DIR__ . '/../inc/calc.php';

if (!is_admin()) json_out(['ok' => false, 'error' => 'Нужно войти заново'], 401);
if ($_SERVER['REQUEST_METHOD'] !== 'POST' || !hash_equals(csrf_token(), $_SERVER['HTTP_X_CSRF'] ?? '')) json_out(['ok' => false, 'error' => 'Сессия устарела — обновите страницу'], 403);

$action = $_GET['a'] ?? '';
$in = [];
if (($_SERVER['CONTENT_TYPE'] ?? '') !== '' && str_starts_with($_SERVER['CONTENT_TYPE'], 'application/json')) {
    $in = json_decode((string)file_get_contents('php://input'), true) ?: [];
}

const SECRET_MASK = '••••••';

function str_in($v, int $len = 2000): string
{
    return trim(mb_substr((string)($v ?? ''), 0, $len));
}
function num_in($v, float $min = 0, float $max = 1e7): float
{
    return max($min, min($max, (float)str_replace(',', '.', (string)$v)));
}
function img_path_in($v): string
{
    $v = str_in($v, 300);
    return preg_match('#^(assets|uploads)/[A-Za-z0-9_\-./]+\.(webp|jpe?g|png|gif|svg)$#i', $v) && !str_contains($v, '..') ? $v : '';
}
function link_in($v): string
{
    $v = str_in($v, 500);
    if ($v === '' || str_starts_with($v, '#')) return $v;
    return preg_match('#^(https?://|tel:|mailto:)#i', $v) ? $v : '';
}

switch ($action) {
    case 'state':
        $s = read_json('settings');
        $n = $s['notify'];
        foreach (['smtp_pass', 'max_token', 'tg_token'] as $k) $n[$k] = $n[$k] !== '' ? SECRET_MASK : '';
        $s['notify'] = $n;
        unset($s['admin']);
        $leads = read_json('leads');
        json_out(['ok' => true, 'settings' => $s, 'colors' => read_json('colors'), 'leads' => $leads]);

    case 'save_settings':
        // Сохраняем по разделам, каждый поле проверяем.
        $section = $in['section'] ?? '';
        $d = $in['data'] ?? [];
        update_json('settings', function (&$s) use ($section, $d) {
            switch ($section) {
                case 'company':
                    foreach (['name', 'tagline', 'city', 'phone', 'email', 'address', 'hours'] as $k) $s['company'][$k] = str_in($d[$k] ?? '', 300);
                    foreach (['max_url', 'avito_url', 'whatsapp', 'telegram'] as $k) $s['company'][$k] = link_in($d[$k] ?? '');
                    $s['hero']['title'] = str_in($d['hero_title'] ?? '', 200);
                    $s['hero']['text'] = str_in($d['hero_text'] ?? '', 600);
                    $s['hero']['image'] = img_path_in($d['hero_image'] ?? '') ?: $s['hero']['image'];
                    break;
                case 'pricing':
                    $s['pricing']['use_promo'] = !empty($d['use_promo']);
                    $s['pricing']['min_m2'] = num_in($d['min_m2'] ?? 3.5, 0, 1000);
                    $s['pricing']['waste_percent'] = (int)num_in($d['waste_percent'] ?? 5, 0, 30);
                    $s['pricing']['gradient_surcharge'] = num_in($d['gradient_surcharge'] ?? 50, 0, 100000);
                    $s['pricing']['tier_by'] = ($d['tier_by'] ?? 'total') === 'each' ? 'each' : 'total';
                    $tiers = [];
                    foreach ((array)($d['tiers'] ?? []) as $t) {
                        $tiers[] = ['from' => num_in($t['from'] ?? 0, 0, 1e6), 'promo' => num_in($t['promo'] ?? 0), 'regular' => num_in($t['regular'] ?? 0)];
                    }
                    usort($tiers, fn($a, $b) => $a['from'] <=> $b['from']);
                    if ($tiers) $s['pricing']['tiers'] = $tiers;
                    break;
                case 'series':
                    $out = [];
                    foreach ((array)$d as $x) {
                        $id = preg_replace('/[^a-z0-9_-]/', '', strtolower((string)($x['id'] ?? '')));
                        if ($id === '') continue;
                        $out[] = [
                            'id' => $id, 'name' => str_in($x['name'] ?? '', 60), 'sheet' => str_in($x['sheet'] ?? '', 60),
                            'sheet_area' => num_in($x['sheet_area'] ?? 0, 0, 100), 'brick' => str_in($x['brick'] ?? '', 60),
                            'brick_w' => num_in($x['brick_w'] ?? 250, 10, 3000), 'brick_h' => num_in($x['brick_h'] ?? 65, 5, 3000),
                            'text' => str_in($x['text'] ?? '', 600),
                        ];
                    }
                    if ($out) $s['series'] = $out;
                    break;
                case 'gradients':
                    $out = [];
                    foreach ((array)$d as $x) {
                        $c = preg_match('/^#[0-9a-f]{6}$/i', (string)($x['color'] ?? '')) ? $x['color'] : '#000000';
                        $id = preg_replace('/[^a-z0-9_-]/', '', strtolower((string)($x['id'] ?? ''))) ?: 'g' . bin2hex(random_bytes(3));
                        $out[] = ['id' => $id, 'name' => str_in($x['name'] ?? '', 40), 'color' => $c];
                    }
                    $s['gradients'] = $out;
                    break;
                case 'texts':
                    foreach (['advantages', 'steps'] as $k) {
                        $s[$k] = array_values(array_filter(array_map(fn($x) => ['title' => str_in($x['title'] ?? '', 120), 'text' => str_in($x['text'] ?? '', 400)], (array)($d[$k] ?? [])), fn($x) => $x['title'] !== ''));
                    }
                    break;
                case 'about':
                    $list = fn($k) => array_values(array_filter(array_map(fn($x) => ['title' => str_in($x['title'] ?? '', 120), 'text' => str_in($x['text'] ?? '', 400)], (array)($d[$k] ?? [])), fn($x) => $x['title'] !== ''));
                    $s['about'] = [
                        'founded' => preg_replace('/[^0-9]/', '', str_in($d['founded'] ?? '', 4)),
                        'title' => str_in($d['title'] ?? '', 200), 'lead' => str_in($d['lead'] ?? '', 800),
                        'story' => str_in($d['story'] ?? '', 6000), 'product' => str_in($d['product'] ?? '', 4000),
                        'facts' => $list('facts'), 'benefits' => $list('benefits'), 'work' => $list('work'),
                    ];
                    break;
                case 'promos':
                    $out = [];
                    foreach ((array)$d as $p) {
                        $until = preg_match('/^\d{4}-\d{2}-\d{2}$/', (string)($p['until'] ?? '')) ? $p['until'] : '';
                        $out[] = [
                            'id' => preg_replace('/[^a-z0-9]/', '', (string)($p['id'] ?? '')) ?: 'p' . bin2hex(random_bytes(3)),
                            'active' => !empty($p['active']), 'badge' => str_in($p['badge'] ?? '', 30), 'title' => str_in($p['title'] ?? '', 200),
                            'text' => str_in($p['text'] ?? '', 800), 'until' => $until, 'button' => str_in($p['button'] ?? '', 60),
                            'link' => link_in($p['link'] ?? ''), 'image' => img_path_in($p['image'] ?? ''),
                        ];
                    }
                    $s['promos'] = $out;
                    break;
                case 'notify':
                    foreach (['email_to', 'smtp_host', 'smtp_user', 'max_chat_id', 'max_user_id', 'tg_chat_id'] as $k) $s['notify'][$k] = str_in($d[$k] ?? '', 300);
                    $s['notify']['smtp_port'] = (int)num_in($d['smtp_port'] ?? 465, 1, 65535);
                    foreach (['smtp_pass', 'max_token', 'tg_token'] as $k) {
                        $v = (string)($d[$k] ?? '');
                        if ($v !== SECRET_MASK) $s['notify'][$k] = str_in($v, 500);
                    }
                    break;
            }
        });
        json_out(['ok' => true]);

    case 'save_colors':
        $series = array_column(read_json('settings')['series'], 'id');
        $out = []; $seen = [];
        foreach ((array)($in['colors'] ?? []) as $i => $c) {
            $code = str_in($c['code'] ?? '', 30);
            if ($code === '') continue;
            $id = preg_replace('/[^a-z0-9_-]/', '', strtolower((string)($c['id'] ?? ''))) ?: preg_replace('/[^a-z0-9]/', '', strtolower($code)) ?: 'c' . bin2hex(random_bytes(3));
            while (isset($seen[$id])) $id .= 'x';
            $seen[$id] = 1;
            $pal = [];
            foreach (array_slice((array)($c['palette'] ?? []), 0, 8) as $p) {
                if (preg_match('/^#[0-9a-f]{6}$/i', (string)($p['c'] ?? ''))) $pal[] = ['c' => strtolower($p['c']), 'w' => num_in($p['w'] ?? 1, 0.001, 100)];
            }
            $out[] = [
                'id' => $id, 'code' => $code, 'series' => in_array($c['series'] ?? '', $series, true) ? $c['series'] : $series[0],
                'name' => str_in($c['name'] ?? '', 80), 'tone' => str_in($c['tone'] ?? '', 40), 'badge' => str_in($c['badge'] ?? '', 30),
                'description' => str_in($c['description'] ?? '', 1000),
                'hidden' => !empty($c['hidden']), 'sort' => $i, 'palette' => $pal,
                'sheet' => img_path_in($c['sheet'] ?? ''), 'panel' => img_path_in($c['panel'] ?? ''),
                'photos' => array_values(array_filter(array_map('img_path_in', (array)($c['photos'] ?? [])))),
            ];
        }
        update_json('colors', function (&$all) use ($out) { $all = $out; });
        json_out(['ok' => true, 'count' => count($out)]);

    case 'lead_update':
        $id = (string)($in['id'] ?? '');
        update_json('leads', function (&$leads) use ($id, $in) {
            foreach ($leads as &$l) if ($l['id'] === $id) {
                if (isset($in['status']) && in_array($in['status'], ['new', 'work', 'done', 'spam'], true)) $l['status'] = $in['status'];
                if (isset($in['note'])) $l['note'] = str_in($in['note'], 2000);
            }
        });
        json_out(['ok' => true]);

    case 'lead_delete':
        $id = (string)($in['id'] ?? '');
        update_json('leads', function (&$leads) use ($id) { $leads = array_values(array_filter($leads, fn($l) => $l['id'] !== $id)); });
        json_out(['ok' => true]);

    case 'upload':
        $f = $_FILES['file'] ?? null;
        if (!$f || $f['error'] !== UPLOAD_ERR_OK) json_out(['ok' => false, 'error' => 'Файл не загрузился'], 400);
        if ($f['size'] > 8 * 1024 * 1024) json_out(['ok' => false, 'error' => 'Файл больше 8 МБ'], 400);
        $info = @getimagesize($f['tmp_name']);
        $ext = [IMAGETYPE_JPEG => 'jpg', IMAGETYPE_PNG => 'png', IMAGETYPE_WEBP => 'webp', IMAGETYPE_GIF => 'gif'][$info[2] ?? 0] ?? null;
        if (!$ext) json_out(['ok' => false, 'error' => 'Нужна картинка JPG, PNG или WEBP'], 400);
        $dir = ROOT . '/uploads/' . date('Y-m');
        if (!is_dir($dir)) mkdir($dir, 0755, true);
        $name = date('d') . '-' . bin2hex(random_bytes(5)) . '.' . $ext;
        if (!move_uploaded_file($f['tmp_name'], $dir . '/' . $name)) json_out(['ok' => false, 'error' => 'Не удалось сохранить файл'], 500);
        json_out(['ok' => true, 'path' => 'uploads/' . date('Y-m') . '/' . $name]);

    case 'test_notify':
        $text = "✅ Проверка уведомлений с сайта\nЕсли вы видите это сообщение — заявки будут приходить сюда.\n" . date('d.m.Y H:i');
        json_out(['ok' => true, 'result' => notify_all('Проверка уведомлений с сайта', $text)]);

    case 'max_updates':
        $t = (string)($in['token'] ?? '');
        if ($t === '' || $t === SECRET_MASK) $t = read_json('settings')['notify']['max_token'] ?? '';
        if ($t === '') json_out(['ok' => false, 'error' => 'Сначала вставьте токен бота Max']);
        json_out(['ok' => true] + max_updates($t));

    case 'tg_updates':
        $t = (string)($in['token'] ?? '');
        if ($t === '' || $t === SECRET_MASK) $t = read_json('settings')['notify']['tg_token'] ?? '';
        if ($t === '') json_out(['ok' => false, 'error' => 'Сначала вставьте токен бота Telegram']);
        $r = http_json('GET', 'https://api.telegram.org/bot' . $t . '/getUpdates');
        $items = [];
        foreach (($r['json']['result'] ?? []) as $u) {
            $m = $u['message'] ?? $u['channel_post'] ?? null;
            if ($m) $items[] = ['chat_id' => $m['chat']['id'], 'name' => $m['chat']['title'] ?? trim(($m['chat']['first_name'] ?? '') . ' ' . ($m['chat']['last_name'] ?? '')), 'text' => $m['text'] ?? ''];
        }
        json_out(['ok' => true, 'code' => $r['code'], 'items' => $items]);

    case 'password':
        if (!password_verify((string)($in['old'] ?? ''), admin_hash())) json_out(['ok' => false, 'error' => 'Текущий пароль неверный']);
        $err = set_password((string)($in['new'] ?? ''));
        json_out($err ? ['ok' => false, 'error' => $err] : ['ok' => true]);

    case 'logout':
        $_SESSION = [];
        session_destroy();
        json_out(['ok' => true]);
}
json_out(['ok' => false, 'error' => 'Неизвестное действие'], 400);
