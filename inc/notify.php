<?php
// Отправка уведомлений о заявках: почта (SMTP или mail()), бот в Max, бот в Telegram.
declare(strict_types=1);

function http_json(string $method, string $url, ?array $body = null, array $headers = []): array
{
    $h = array_merge(['Content-Type: application/json'], $headers);
    $ctx = stream_context_create(['http' => [
        'method' => $method,
        'header' => implode("\r\n", $h),
        'content' => $body === null ? '' : json_encode($body, JSON_UNESCAPED_UNICODE),
        'timeout' => 10,
        'ignore_errors' => true,
    ]]);
    $res = @file_get_contents($url, false, $ctx);
    $code = 0;
    foreach ($http_response_header ?? [] as $line) {
        if (preg_match('#^HTTP/\S+\s+(\d+)#', $line, $m)) $code = (int)$m[1];
    }
    return ['code' => $code, 'body' => $res === false ? '' : $res, 'json' => json_decode((string)$res, true)];
}

/** Бот Max (platform-api.max.ru). Нужны токен бота и chat_id или user_id получателя. */
function send_max(array $n, string $text): array
{
    if (empty($n['max_token']) || (empty($n['max_chat_id']) && empty($n['max_user_id']))) return ['skip' => true];
    $q = !empty($n['max_chat_id']) ? 'chat_id=' . rawurlencode((string)$n['max_chat_id']) : 'user_id=' . rawurlencode((string)$n['max_user_id']);
    $r = http_json('POST', 'https://platform-api.max.ru/messages?' . $q, ['text' => $text], ['Authorization: ' . $n['max_token']]);
    if ($r['code'] === 401) { // старый способ авторизации через параметр
        $r = http_json('POST', 'https://platform-api.max.ru/messages?' . $q . '&access_token=' . rawurlencode($n['max_token']), ['text' => $text]);
    }
    return ['ok' => $r['code'] >= 200 && $r['code'] < 300, 'code' => $r['code'], 'body' => mb_substr($r['body'], 0, 300)];
}

/** Последние входящие боту Max — чтобы узнать chat_id / user_id. */
function max_updates(string $token): array
{
    $r = http_json('GET', 'https://platform-api.max.ru/updates?limit=50&timeout=0', null, ['Authorization: ' . $token]);
    if ($r['code'] === 401) $r = http_json('GET', 'https://platform-api.max.ru/updates?limit=50&timeout=0&access_token=' . rawurlencode($token));
    $out = [];
    foreach (($r['json']['updates'] ?? []) as $u) {
        $m = $u['message'] ?? null;
        if (!$m) continue;
        $out[] = [
            'chat_id' => $m['recipient']['chat_id'] ?? null,
            'user_id' => $m['sender']['user_id'] ?? null,
            'name' => $m['sender']['name'] ?? '',
            'text' => $m['body']['text'] ?? '',
        ];
    }
    return ['code' => $r['code'], 'items' => $out, 'raw' => $r['json'] === null ? mb_substr($r['body'], 0, 300) : null];
}

function send_telegram(array $n, string $text): array
{
    if (empty($n['tg_token']) || empty($n['tg_chat_id'])) return ['skip' => true];
    $r = http_json('POST', 'https://api.telegram.org/bot' . $n['tg_token'] . '/sendMessage', ['chat_id' => $n['tg_chat_id'], 'text' => $text]);
    return ['ok' => $r['code'] === 200, 'code' => $r['code'], 'body' => mb_substr($r['body'], 0, 300)];
}

function send_email(array $n, string $subject, string $text, string $fromName): array
{
    if (empty($n['email_to'])) return ['skip' => true];
    if (!empty($n['smtp_host']) && !empty($n['smtp_user'])) {
        try {
            smtp_send($n, $n['email_to'], $subject, $text, $fromName);
            return ['ok' => true];
        } catch (Throwable $e) {
            return ['ok' => false, 'error' => $e->getMessage()];
        }
    }
    $headers = "MIME-Version: 1.0\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: 8bit";
    $ok = @mail($n['email_to'], '=?UTF-8?B?' . base64_encode($subject) . '?=', $text, $headers);
    return ['ok' => $ok, 'via' => 'mail()'];
}

/** Минимальный SMTP-клиент: порт 465 (SSL) или 587 (STARTTLS), AUTH LOGIN. Подходит для Яндекс/Mail.ru почты. */
function smtp_send(array $n, string $to, string $subject, string $text, string $fromName): void
{
    $port = (int)($n['smtp_port'] ?: 465);
    $host = $n['smtp_host'];
    $remote = ($port === 465 ? 'ssl://' : 'tcp://') . $host . ':' . $port;
    $fp = @stream_socket_client($remote, $errno, $errstr, 15);
    if (!$fp) throw new RuntimeException("SMTP: не удалось подключиться ($errstr)");
    stream_set_timeout($fp, 15);
    $read = function () use ($fp) {
        $data = '';
        while (($line = fgets($fp, 515)) !== false) {
            $data .= $line;
            if (isset($line[3]) && $line[3] === ' ') break;
        }
        return $data;
    };
    $cmd = function (string $c, array $ok) use ($fp, $read) {
        fwrite($fp, $c . "\r\n");
        $r = $read();
        if (!in_array((int)substr($r, 0, 3), $ok, true)) throw new RuntimeException('SMTP: ' . trim($r));
        return $r;
    };
    $read();
    $cmd('EHLO ' . ($_SERVER['SERVER_NAME'] ?? 'localhost'), [250]);
    if ($port !== 465) {
        $cmd('STARTTLS', [220]);
        stream_socket_enable_crypto($fp, true, STREAM_CRYPTO_METHOD_TLS_CLIENT);
        $cmd('EHLO ' . ($_SERVER['SERVER_NAME'] ?? 'localhost'), [250]);
    }
    $cmd('AUTH LOGIN', [334]);
    $cmd(base64_encode($n['smtp_user']), [334]);
    $cmd(base64_encode($n['smtp_pass']), [235]);
    $cmd('MAIL FROM:<' . $n['smtp_user'] . '>', [250]);
    foreach (preg_split('/[,;\s]+/', $to, -1, PREG_SPLIT_NO_EMPTY) as $rcpt) $cmd('RCPT TO:<' . $rcpt . '>', [250, 251]);
    $cmd('DATA', [354]);
    $msg = 'From: =?UTF-8?B?' . base64_encode($fromName) . '?= <' . $n['smtp_user'] . ">\r\n"
        . 'To: ' . $to . "\r\n"
        . 'Subject: =?UTF-8?B?' . base64_encode($subject) . "?=\r\n"
        . 'Date: ' . date('r') . "\r\n"
        . "MIME-Version: 1.0\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n"
        . chunk_split(base64_encode($text));
    $cmd($msg . "\r\n.", [250]);
    $cmd('QUIT', [221]);
    fclose($fp);
}

function notify_all(string $subject, string $text): array
{
    $s = settings();
    $n = $s['notify'] ?? [];
    return [
        'email' => send_email($n, $subject, $text, $s['company']['name'] ?? 'Сайт'),
        'max' => send_max($n, $text),
        'telegram' => send_telegram($n, $text),
    ];
}
