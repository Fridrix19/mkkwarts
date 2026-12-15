<?php
// Вход в админку: сессия + защита от подбора пароля + CSRF-токен.
declare(strict_types=1);
require __DIR__ . '/../inc/bootstrap.php';

session_name('kadm');
session_set_cookie_params(['httponly' => true, 'samesite' => 'Strict', 'secure' => !empty($_SERVER['HTTPS']), 'path' => '/']);
session_start();

function admin_hash(): string
{
    return (string)(read_json('settings')['admin']['password_hash'] ?? '');
}

function is_admin(): bool
{
    return !empty($_SESSION['admin']) && ($_SESSION['hash_sig'] ?? '') === substr(admin_hash(), -16);
}

function csrf_token(): string
{
    if (empty($_SESSION['csrf'])) $_SESSION['csrf'] = bin2hex(random_bytes(16));
    return $_SESSION['csrf'];
}

function login_throttled(bool $fail = false): bool
{
    $key = 'login:' . hash('sha256', client_ip());
    return update_json('ratelimit', function (&$rl) use ($key, $fail) {
        $now = time();
        $rl[$key] = array_values(array_filter($rl[$key] ?? [], fn($t) => $t > $now - 900));
        if ($fail) $rl[$key][] = $now;
        if (!$rl[$key]) unset($rl[$key]);
        return count($rl[$key] ?? []) >= 8;
    });
}

function do_login(string $password): ?string
{
    if (login_throttled()) return 'Слишком много попыток. Подождите 15 минут.';
    $hash = admin_hash();
    if ($hash === '' || !password_verify($password, $hash)) {
        login_throttled(true);
        return 'Неверный пароль';
    }
    session_regenerate_id(true);
    $_SESSION['admin'] = true;
    $_SESSION['hash_sig'] = substr($hash, -16);
    return null;
}

function set_password(string $password): ?string
{
    if (mb_strlen($password) < 8) return 'Пароль — не короче 8 символов';
    $hash = password_hash($password, PASSWORD_DEFAULT);
    update_json('settings', function (&$s) use ($hash) { $s['admin']['password_hash'] = $hash; });
    session_regenerate_id(true);
    $_SESSION['admin'] = true;
    $_SESSION['hash_sig'] = substr($hash, -16);
    return null;
}
