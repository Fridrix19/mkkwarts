<?php
/**
 * Общая шапка сайта: полоса акции + меню.
 * Ожидает: $S (публичные настройки), $co (компания), $phoneHref, $page ('home' | 'about').
 */
$isHome = ($page ?? 'home') === 'home';
// Якоря главной: на других страницах ведут на главную (./#calc), «Контакты» есть на каждой странице.
$L = static fn(string $a): string => ($isHome || $a === '#contacts' || $a === '' || $a[0] !== '#') ? $a : './' . $a;
?>
<?php if ($S['promos']): $p0 = $S['promos'][0]; ?>
<a class="promo-strip" href="<?= h($L($p0['link'] ?: '#calc')) ?>">
  <span class="promo-strip__badge"><?= h($p0['badge'] ?: 'Акция') ?></span>
  <span class="promo-strip__text"><?= h($p0['title']) ?></span>
  <?php if ($p0['until']): ?><span class="promo-strip__until">до <?= h(date('d.m', strtotime($p0['until']))) ?></span><?php endif; ?>
</a>
<?php endif; ?>

<header class="header" id="top">
  <div class="wrap header__in">
    <a class="logo" href="<?= $isHome ? '#top' : './' ?>" aria-label="<?= h($co['name']) ?>">
      <span class="logo__mark" aria-hidden="true"><i></i><i></i><i></i></span>
      <span class="logo__text"><b><?= h($co['name']) ?></b><small>гибкий кирпич · <?= h($co['city']) ?></small></span>
    </a>
    <nav class="nav" id="nav">
      <a href="<?= $L('#try') ?>">Примерка</a>
      <a href="<?= $L('#calc') ?>">Калькулятор</a>
      <a href="<?= $L('#catalog') ?>">Каталог</a>
      <a href="<?= $L('#prices') ?>">Цены</a>
      <a href="about.php"<?= $isHome ? '' : ' class="is-on" aria-current="page"' ?>>О компании</a>
      <a href="#contacts">Контакты</a>
    </nav>
    <a class="header__phone" href="<?= h($phoneHref) ?>"><?= h($co['phone']) ?></a>
    <button class="btn btn--sm" data-open-lead="Обратный звонок (шапка)">Перезвоните мне</button>
    <button class="burger" aria-label="Меню" aria-controls="nav"><span></span></button>
  </div>
</header>
