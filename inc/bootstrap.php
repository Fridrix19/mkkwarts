<?php
// Общие функции: чтение/запись JSON-данных с блокировкой файла.
declare(strict_types=1);

define('ROOT', dirname(__DIR__));
define('DATA', ROOT . '/data');

mb_internal_encoding('UTF-8');
date_default_timezone_set('Asia/Yekaterinburg');

function read_json(string $name, $default = [])
{
    $f = DATA . '/' . $name . '.json';
    if (!is_file($f)) return $default;
    $fp = fopen($f, 'r');
    if (!$fp) return $default;
    flock($fp, LOCK_SH);
    $raw = stream_get_contents($fp);
    flock($fp, LOCK_UN);
    fclose($fp);
    $data = json_decode((string)$raw, true);
    return is_array($data) ? $data : $default;
}

function write_json(string $name, $data): void
{
    $f = DATA . '/' . $name . '.json';
    $tmp = $f . '.' . bin2hex(random_bytes(4)) . '.tmp';
    file_put_contents($tmp, json_encode($data, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES));
    rename($tmp, $f);
}

/** Изменить JSON-файл атомарно под эксклюзивной блокировкой. */
function update_json(string $name, callable $fn, $default = [])
{
    $lock = fopen(DATA . '/.' . $name . '.lock', 'c');
    flock($lock, LOCK_EX);
    try {
        $data = read_json($name, $default);
        $result = $fn($data);
        write_json($name, $data);
        return $result;
    } finally {
        flock($lock, LOCK_UN);
        fclose($lock);
    }
}

function settings(): array
{
    static $s = null;
    if ($s === null) $s = read_json('settings');
    return $s;
}

require_once __DIR__ . '/content.php';
require_once __DIR__ . '/icons.php';

/** Публичная часть настроек (без секретов) — уходит в браузер. */
function public_settings(): array
{
    $s = settings();
    unset($s['notify'], $s['admin'], $s['banners'], $s['about'], $s['media'], $s['sections'], $s['requisites']);
    $s['texts'] = ['calc_send' => t('calc_send'), 'calc_note' => t('calc_note')];
    $s['promos'] = array_values(array_filter($s['promos'] ?? [], fn($p) => !empty($p['active']) && (empty($p['until']) || $p['until'] >= date('Y-m-d'))));
    return $s;
}

function public_colors(): array
{
    $c = array_values(array_filter(read_json('colors'), fn($x) => empty($x['hidden'])));
    usort($c, fn($a, $b) => ($a['sort'] ?? 0) <=> ($b['sort'] ?? 0));
    return $c;
}

function json_out($data, int $code = 200): void
{
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function h($s): string
{
    return htmlspecialchars((string)$s, ENT_QUOTES, 'UTF-8');
}

function client_ip(): string
{
    return $_SERVER['REMOTE_ADDR'] ?? '0.0.0.0';
}

/** Цена за м² для объёма (по таблице ступеней). */
function tier_price(float $m2, bool $promo): ?array
{
    $p = settings()['pricing'];
    $tiers = $p['tiers'];
    usort($tiers, fn($a, $b) => $a['from'] <=> $b['from']);
    $found = null;
    foreach ($tiers as $t) if ($m2 >= $t['from']) $found = $t;
    if (!$found) return null;
    return ['price' => (float)($promo ? $found['promo'] : $found['regular']), 'regular' => (float)$found['regular'], 'from' => $found['from']];
}
