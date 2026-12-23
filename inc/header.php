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
      <?php if (media('logo')): ?><img class="logo__img" src="<?= h(media('logo')) ?>" alt=""><?php else: ?><span class="logo__mark" aria-hidden="true"><i></i><i></i><i></i></span><?php endif; ?>
      <span class="logo__text"><b><?= h($co['name']) ?></b><small>гибкий кирпич · <?= h($co['city']) ?></small></span>
    </a>
    <nav class="nav" id="nav">
      <?php foreach (['try' => 'Примерка', 'calc' => 'Калькулятор', 'catalog' => 'Каталог', 'prices' => 'Цены'] as $k => $n): if (on($k)): ?>
      <a href="<?= $L('#' . $k) ?>"><?= $n ?></a>
      <?php endif; endforeach; ?>
      <a href="about.php"<?= $isHome ? '' : ' class="is-on" aria-current="page"' ?>>О компании</a>
      <a href="#contacts">Контакты</a>
      <div class="nav__foot">
        <a class="btn" href="<?= h($phoneHref) ?>"><?= h($co['phone']) ?></a>
        <?php if ($co['address']): ?><a class="nav__addr" href="<?= h(map_links($co)['point']) ?>" target="_blank" rel="noopener"><?= h($co['address']) ?></a><?php endif; ?>
      </div>
    </nav>
    <a class="header__phone" href="<?= h($phoneHref) ?>"><?= h($co['phone']) ?></a>
    <button class="btn btn--sm header__cta" data-open-lead="Обратный звонок (шапка)"><?= h(t('call_btn')) ?></button>
    <button class="burger" aria-label="Меню" aria-controls="nav" aria-expanded="false"><span></span></button>
  </div>
</header>
