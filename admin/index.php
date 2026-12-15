<?php
declare(strict_types=1);
require __DIR__ . '/auth.php';
header('X-Frame-Options: DENY');
header('Cache-Control: no-store');

$error = null;
$needSetup = admin_hash() === '';
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    if (!hash_equals(csrf_token(), (string)($_POST['csrf'] ?? ''))) {
        $error = 'Сессия устарела, попробуйте ещё раз';
    } elseif ($needSetup) {
        if (($_POST['password'] ?? '') !== ($_POST['password2'] ?? '')) $error = 'Пароли не совпадают';
        else $error = set_password((string)($_POST['password'] ?? ''));
    } else {
        $error = do_login((string)($_POST['password'] ?? ''));
    }
    if (!$error) { header('Location: ./'); exit; }
}
$v = static fn($f) => $f . '?v=' . @filemtime(__DIR__ . '/' . $f);
?><!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Админ-панель — <?= h(settings()['company']['name'] ?? '') ?></title>
<link rel="icon" href="../assets/img/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="<?= $v('admin.css') ?>">
</head>
<body>
<?php if (!is_admin()): ?>
  <form class="login" method="post">
    <h1><?= $needSetup ? 'Создайте пароль администратора' : 'Вход в админ-панель' ?></h1>
    <?php if ($needSetup): ?><p class="muted">Первый запуск. Придумайте пароль (не короче 8 символов) — им вы будете входить в админку.</p><?php endif; ?>
    <input type="hidden" name="csrf" value="<?= h(csrf_token()) ?>">
    <label>Пароль<input type="password" name="password" required autocomplete="<?= $needSetup ? 'new-password' : 'current-password' ?>" autofocus></label>
    <?php if ($needSetup): ?><label>Повторите пароль<input type="password" name="password2" required autocomplete="new-password"></label><?php endif; ?>
    <?php if ($error): ?><p class="err"><?= h($error) ?></p><?php endif; ?>
    <button class="btn"><?= $needSetup ? 'Сохранить и войти' : 'Войти' ?></button>
    <a class="muted" href="../">← на сайт</a>
  </form>
<?php else: ?>
  <div class="app">
    <aside class="side">
      <a class="side__logo" href="../" target="_blank">↗ Открыть сайт</a>
      <nav id="tabs">
        <button data-tab="leads">Заявки <span class="badge" id="newCount"></span></button>
        <button data-tab="promos">Акции</button>
        <button data-tab="pricing">Цены</button>
        <button data-tab="colors">Цвета</button>
        <button data-tab="series">Серии и градиенты</button>
        <button data-tab="company">Контакты и тексты</button>
        <button data-tab="notify">Куда слать заявки</button>
        <button data-tab="account">Пароль</button>
      </nav>
      <button class="side__out" id="logout">Выйти</button>
    </aside>
    <main class="main" id="main"><p class="muted">Загрузка…</p></main>
  </div>
  <div class="toast" id="toast"></div>
  <script>window.CSRF = <?= json_encode(csrf_token()) ?>;</script>
  <script src="<?= $v('admin.js') ?>"></script>
<?php endif; ?>
</body>
</html>
