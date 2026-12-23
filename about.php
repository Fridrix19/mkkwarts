<?php
declare(strict_types=1);
require __DIR__ . '/inc/bootstrap.php';
$S = public_settings();
$co = $S['company'];
$A = settings()['about'] ?? [];
$phoneHref = 'tel:+' . preg_replace('/\D/', '', $co['phone']);
$v = static fn($f) => $f . '?v=' . @filemtime(__DIR__ . '/' . $f);
$paras = static fn(string $t): array => array_values(array_filter(array_map('trim', preg_split('/\R{2,}/', $t))));

// Факты: год основания выводится, только если он заполнен в админке.
$facts = $A['facts'] ?? [];
$founded = trim((string)($A['founded'] ?? ''));
if ($founded !== '') array_unshift($facts, ['title' => 'с ' . $founded, 'text' => 'года на рынке']);

// Пример листа для серии: своя картинка из админки или первый цвет серии.
$seriesImg = [];
foreach (public_colors() as $c) if (empty($seriesImg[$c['series']]) && !empty($c['sheet'])) $seriesImg[$c['series']] = $c['sheet'];
foreach ($S['series'] as $x) if (!empty($x['image'])) $seriesImg[$x['id']] = $x['image'];
$page = 'about';
?><!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content">
<title>О компании — <?= h($co['name']) ?>, гибкий кирпич в <?= h($co['city']) ?>е</title>
<meta name="description" content="<?= h($A['lead'] ?? $co['tagline']) ?>">
<meta property="og:title" content="О компании <?= h($co['name']) ?>">
<meta property="og:image" content="<?= h(media('about_hero')) ?>">
<link rel="icon" href="assets/img/favicon.svg" type="image/svg+xml">
<meta name="theme-color" content="#f6f3ef">
<link rel="preload" href="assets/fonts/golos-cyrillic.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="assets/fonts/sofia-cyrillic.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="<?= $v('assets/css/ui.css') ?>">
<link rel="stylesheet" href="<?= $v('assets/css/style.css') ?>">
</head>
<body>

<?php include __DIR__ . '/inc/header.php'; ?>

<main>
<section class="hero about-hero">
  <div class="wrap hero__in">
    <div class="hero__text">
      <p class="kicker"><?= h(t('about_kicker')) ?></p>
      <h1><?= h($A['title'] ?? $co['name']) ?></h1>
      <p class="lead"><?= h($A['lead'] ?? '') ?></p>
      <div class="hero__cta">
        <a class="btn" href="./#try"><?= h(t('hero_btn1')) ?></a>
        <button class="btn btn--ghost" data-open-lead="Обратный звонок (О компании)"><?= h(t('call_btn')) ?></button>
      </div>
    </div>
    <div class="hero__media hero__media--one">
      <img src="<?= h(media('about_hero')) ?>" alt="Офис МК Кварцклинкер в Екатеринбурге" width="960" height="1280" fetchpriority="high">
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
      <h2><?= h(t('about_who')) ?></h2>
      <?php foreach ($paras($A['story']) as $p): ?><p><?= h($p) ?></p><?php endforeach; ?>
    </div>
    <figure class="split__media">
      <img src="<?= h(media('about_story')) ?>" alt="Образцы гибкого кирпича в офисе" loading="lazy">
    </figure>
  </div>
</section>
<?php endif; ?>

<section class="section section--alt">
  <div class="wrap">
    <div class="split split--rev">
      <div class="split__text">
        <h2><?= h(t('about_what')) ?></h2>
        <?php foreach ($paras($A['product'] ?? '') as $p): ?><p><?= h($p) ?></p><?php endforeach; ?>
      </div>
      <figure class="split__media">
        <img src="<?= h(media('about_product')) ?>" alt="Лист гибкого кирпича на сетке гнётся" loading="lazy">
      </figure>
    </div>
    <?php if (!empty($A['benefits'])): ?>
    <div class="section__head section__head--sub"><h2><?= h(t('about_better')) ?></h2></div>
    <div class="adv">
      <?php foreach ($A['benefits'] as $a): ?>
      <div class="adv__item"><?= icon_svg(icon_for($a)) ?><h3><?= h($a['title']) ?></h3><p><?= h($a['text']) ?></p></div>
      <?php endforeach; ?>
    </div>
    <?php endif; ?>
  </div>
</section>

<section class="section">
  <div class="wrap">
    <div class="section__head">
      <h2><?= h(t('about_series')) ?></h2>
      <p><?= h(t('about_series_text')) ?></p>
    </div>
    <div class="formats">
      <?php foreach ($S['series'] as $sr): $im = $seriesImg[$sr['id']] ?? null; ?>
      <article class="format">
        <?php if ($im): ?><img src="<?= h($im) ?>" alt="Серия <?= h($sr['name']) ?>" loading="lazy"><?php endif; ?>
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
    <div class="section__head"><h2><?= h(t('about_work')) ?></h2></div>
    <ul class="work">
      <?php foreach ($A['work'] as $w): ?><li><?= icon_svg(icon_for($w)) ?><h3><?= h($w['title']) ?></h3><p><?= h($w['text']) ?></p></li><?php endforeach; ?>
    </ul>
  </div>
</section>
<?php endif; ?>

<?php include __DIR__ . '/inc/fire.php'; ?>
<?php include __DIR__ . '/inc/gallery.php'; ?>

<?php include __DIR__ . '/inc/contacts.php'; ?>
</main>

<?php include __DIR__ . '/inc/footer.php'; ?>
</body>
</html>
