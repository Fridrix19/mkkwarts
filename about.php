<?php
declare(strict_types=1);
require __DIR__ . '/inc/bootstrap.php';
$S = public_settings();
$co = $S['company'];
$A = $S['about'] ?? [];
$phoneHref = 'tel:+' . preg_replace('/\D/', '', $co['phone']);
$v = static fn($f) => $f . '?v=' . @filemtime(__DIR__ . '/' . $f);
$colorsCount = count(public_colors());
$paras = static fn(string $t): array => array_values(array_filter(array_map('trim', preg_split('/\R{2,}/', $t))));

// Факты: год основания выводится, только если он заполнен в админке.
$facts = $A['facts'] ?? [];
$founded = trim((string)($A['founded'] ?? ''));
if ($founded !== '') array_unshift($facts, ['title' => 'с ' . $founded, 'text' => 'года на рынке']);

$seriesImg = ['klinker' => 'gc01', 'rigel' => 'gr01', 'blok' => 'gb01'];
$page = 'about';
?><!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>О компании — <?= h($co['name']) ?>, гибкий кирпич в <?= h($co['city']) ?>е</title>
<meta name="description" content="<?= h($A['lead'] ?? $co['tagline']) ?>">
<meta property="og:title" content="О компании <?= h($co['name']) ?>">
<meta property="og:image" content="assets/img/showroom.webp">
<link rel="icon" href="assets/img/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="<?= $v('assets/css/style.css') ?>">
</head>
<body>

<?php include __DIR__ . '/inc/header.php'; ?>

<main>
<section class="hero about-hero">
  <div class="wrap hero__in">
    <div class="hero__text">
      <p class="kicker">О компании</p>
      <h1><?= h($A['title'] ?? $co['name']) ?></h1>
      <p class="lead"><?= h($A['lead'] ?? '') ?></p>
      <div class="hero__cta">
        <a class="btn" href="./#try">Подобрать цвет на доме</a>
        <button class="btn btn--ghost" data-open-lead="Обратный звонок (О компании)">Перезвоните мне</button>
      </div>
    </div>
    <div class="hero__media">
      <img src="assets/img/showroom.webp" alt="Образцы цветов гибкого кирпича в шоуруме" width="1080" height="730" fetchpriority="high">
    </div>
  </div>
  <?php if ($facts): ?>
  <div class="wrap">
    <dl class="facts">
      <?php foreach ($facts as $f): ?><div><dt><?= h($f['title']) ?></dt><dd><?= h($f['text']) ?></dd></div><?php endforeach; ?>
    </dl>
  </div>
  <?php endif; ?>
</section>

<?php if (!empty($A['story'])): ?>
<section class="section">
  <div class="wrap split">
    <div class="split__text">
      <h2>Кто мы</h2>
      <?php foreach ($paras($A['story']) as $p): ?><p><?= h($p) ?></p><?php endforeach; ?>
    </div>
    <figure class="split__media">
      <img src="assets/img/panel-closeup.webp" alt="Фактура гибкого кирпича крупным планом" loading="lazy">
    </figure>
  </div>
</section>
<?php endif; ?>

<section class="section section--alt">
  <div class="wrap">
    <div class="split split--rev">
      <div class="split__text">
        <h2>Что такое гибкий кирпич</h2>
        <?php foreach ($paras($A['product'] ?? '') as $p): ?><p><?= h($p) ?></p><?php endforeach; ?>
      </div>
      <figure class="split__media">
        <img src="assets/img/house-real.webp" alt="Дом, облицованный гибким кирпичом" loading="lazy">
      </figure>
    </div>
    <?php if (!empty($A['benefits'])): ?>
    <div class="section__head section__head--sub"><h2>Чем он лучше</h2></div>
    <div class="adv">
      <?php foreach ($A['benefits'] as $i => $a): ?>
      <div class="adv__item"><span class="adv__n"><?= sprintf('%02d', $i + 1) ?></span><h3><?= h($a['title']) ?></h3><p><?= h($a['text']) ?></p></div>
      <?php endforeach; ?>
    </div>
    <?php endif; ?>
  </div>
</section>

<section class="section">
  <div class="wrap">
    <div class="section__head">
      <h2>Три серии — <?= $colorsCount ?> цветов</h2>
      <p>Все серии выпускаются листами: кирпичи уже разложены в кладку. Цена за м² одна для всех серий и зависит только от объёма заказа.</p>
    </div>
    <div class="formats">
      <?php foreach ($S['series'] as $sr): $im = $seriesImg[$sr['id']] ?? null; ?>
      <article class="format">
        <?php if ($im && is_file(__DIR__ . "/assets/catalog/{$im}_panel.webp")): ?><img src="assets/catalog/<?= $im ?>_panel.webp" alt="Серия <?= h($sr['name']) ?>" loading="lazy"><?php endif; ?>
        <div class="format__body">
          <h3><?= h($sr['name']) ?></h3>
          <p><?= h($sr['text']) ?></p>
          <dl>
            <div><dt>Лист</dt><dd><?= h($sr['sheet']) ?></dd></div>
            <div><dt>Площадь листа</dt><dd><?= h(str_replace('.', ',', (string)$sr['sheet_area'])) ?> м²</dd></div>
            <div><dt>Кирпич</dt><dd><?= h($sr['brick']) ?></dd></div>
          </dl>
        </div>
      </article>
      <?php endforeach; ?>
    </div>
    <a class="btn btn--ghost btn--center" href="./#catalog">Смотреть все цвета</a>
  </div>
</section>

<?php if (!empty($A['work'])): ?>
<section class="section section--dark">
  <div class="wrap">
    <div class="section__head"><h2>Как мы работаем</h2></div>
    <ul class="work">
      <?php foreach ($A['work'] as $w): ?><li><h3><?= h($w['title']) ?></h3><p><?= h($w['text']) ?></p></li><?php endforeach; ?>
    </ul>
  </div>
</section>
<?php endif; ?>

<section class="section section--alt">
  <div class="wrap">
    <div class="section__head"><h2>Наши работы и шоурум</h2></div>
    <div class="gallery">
      <img src="assets/img/house-real.webp" alt="Дом в гибком кирпиче" loading="lazy">
      <img src="assets/img/showroom.webp" alt="Образцы цветов в шоуруме" loading="lazy">
      <img src="assets/img/panel-closeup.webp" alt="Фактура панели крупным планом" loading="lazy">
    </div>
  </div>
</section>

<?php include __DIR__ . '/inc/contacts.php'; ?>
</main>

<?php include __DIR__ . '/inc/footer.php'; ?>
</body>
</html>
