<?php
// Приём заявки: проверка, сохранение в data/leads.json, уведомления.
declare(strict_types=1);
require __DIR__ . '/../inc/bootstrap.php';
require __DIR__ . '/../inc/calc.php';
require __DIR__ . '/../inc/notify.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') json_out(['ok' => false, 'error' => 'Метод не поддерживается'], 405);

$in = json_decode((string)file_get_contents('php://input'), true);
if (!is_array($in)) json_out(['ok' => false, 'error' => 'Пустая заявка'], 400);

// Ловушка для ботов: скрытое поле должно быть пустым.
if (!empty($in['mk_extra'])) json_out(['ok' => true]);

$clean = fn($v, $len) => trim(mb_substr(preg_replace('/[\x00-\x1F\x7F]/u', ' ', (string)($v ?? '')), 0, $len));
$name = $clean($in['name'] ?? '', 80);
$phone = $clean($in['phone'] ?? '', 40);
$email = $clean($in['email'] ?? '', 120);
$comment = $clean($in['comment'] ?? '', 1000);
$contact = $clean($in['contact'] ?? '', 40);
$source = $clean($in['source'] ?? 'Сайт', 60);

$digits = preg_replace('/\D/', '', $phone);
if (strlen($digits) < 10 || strlen($digits) > 15) json_out(['ok' => false, 'error' => 'Проверьте номер телефона'], 422);
if ($email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL)) json_out(['ok' => false, 'error' => 'Проверьте адрес почты'], 422);

// Не больше 5 заявок за 10 минут с одного адреса.
$ip = client_ip();
$limited = update_json('ratelimit', function (&$rl) use ($ip) {
    $now = time();
    foreach ($rl as $k => $ts) {
        $rl[$k] = array_values(array_filter($ts, fn($t) => $t > $now - 600));
        if (!$rl[$k]) unset($rl[$k]);
    }
    $key = hash('sha256', $ip);
    if (count($rl[$key] ?? []) >= 5) return true;
    $rl[$key][] = $now;
    return false;
});
if ($limited) json_out(['ok' => false, 'error' => 'Слишком много заявок. Позвоните нам, пожалуйста.'], 429);

$house = null;
if (!empty($in['house']) && is_array($in['house'])) {
    $hh = $in['house'];
    $house = [];
    foreach (['length', 'width', 'height', 'gable_h'] as $k) $house[$k] = round(max(0, min(1000, (float)($hh[$k] ?? 0))), 2);
    foreach (['windows', 'doors', 'waste'] as $k) $house[$k] = max(0, min(500, (int)($hh[$k] ?? 0)));
    $house['gables'] = !empty($hh['gables']);
    // раскладка окон и дверей с 3D-конструктора
    $house['openings'] = [];
    if (!empty($hh['openings']) && is_array($hh['openings'])) {
        foreach (array_slice($hh['openings'], 0, 80) as $op) {
            if (!is_array($op)) continue;
            $wall = in_array($op['wall'] ?? '', ['front', 'right', 'back', 'left'], true) ? $op['wall'] : null;
            $type = in_array($op['type'] ?? '', ['window', 'door', 'panoramic', 'gate'], true) ? $op['type'] : null;
            if (!$wall || !$type) continue;
            $house['openings'][] = ['wall' => $wall, 'type' => $type,
                'w' => round(max(0, min(50, (float)($op['w'] ?? 0))), 2), 'h' => round(max(0, min(50, (float)($op['h'] ?? 0))), 2)];
        }
    }
    if ($house['length'] <= 0) $house = null;
}

$calc = calc_order(['positions' => $in['positions'] ?? []]);

$lead = update_json('leads', function (&$leads) use ($name, $phone, $email, $comment, $contact, $source, $house, $calc) {
    $num = 1;
    foreach ($leads as $l) $num = max($num, (int)$l['num'] + 1);
    $lead = [
        'id' => bin2hex(random_bytes(6)),
        'num' => $num,
        'created' => date('c'),
        'status' => 'new',
        'name' => $name, 'phone' => $phone, 'email' => $email, 'comment' => $comment,
        'contact' => $contact, 'source' => $source, 'house' => $house, 'calc' => $calc,
        'note' => '',
    ];
    array_unshift($leads, $lead);
    return $lead;
});

$text = lead_text($lead);
$res = notify_all('Заявка с сайта №' . $lead['num'] . ' — ' . ($name ?: $phone), $text);
update_json('leads', function (&$leads) use ($lead, $res) {
    foreach ($leads as &$l) if ($l['id'] === $lead['id']) $l['delivery'] = $res;
});

json_out(['ok' => true, 'num' => $lead['num']]);
