<?php
declare(strict_types=1);
require __DIR__ . '/inc/bootstrap.php';
$S = public_settings();
$C = public_colors();
$co = $S['company'];
$phoneHref = 'tel:+' . preg_replace('/\D/', '', $co['phone']);
$v = static fn($f) => $f . '?v=' . @filemtime(__DIR__ . '/' . $f);
$minPrice = min(array_map(fn($t) => $S['pricing']['use_promo'] ? $t['promo'] : $t['regular'], $S['pricing']['tiers']));
?><!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content">
<title><?= h(t('seo_title')) ?></title>
<meta name="description" content="<?= h(t('seo_text')) ?>">
<meta property="og:title" content="<?= h(t('seo_title')) ?>">
<meta property="og:image" content="<?= h(media('hero_1')) ?>">
<link rel="icon" href="assets/img/favicon.svg" type="image/svg+xml">
<meta name="theme-color" content="#f6f3ef">
<link rel="preload" href="assets/fonts/golos-cyrillic.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="assets/fonts/sofia-cyrillic.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="<?= $v('assets/css/ui.css') ?>">
<link rel="stylesheet" href="<?= $v('assets/css/style.css') ?>">
</head>
<body>

<?php $page = 'home'; include __DIR__ . '/inc/header.php'; ?>

<main>
<section class="hero">
  <div class="wrap hero__in">
    <div class="hero__text">
      <?php if (t('hero_kicker')): ?><p class="kicker"><?= h(t('hero_kicker')) ?></p><?php endif; ?>
      <h1><?= h($S['hero']['title']) ?></h1>
      <p class="lead"><?= h($S['hero']['text']) ?></p>
      <div class="hero__cta">
        <a class="btn" href="#try"><?= h(t('hero_btn1')) ?></a>
        <a class="btn btn--ghost" href="#calc" data-open-calc><?= h(t('hero_btn2')) ?></a>
      </div>
    </div>
    <div class="hero__media" data-viewer>
      <?php foreach (['hero_1', 'hero_2', 'hero_3'] as $i => $k): ?>
      <button class="ph" data-full="<?= h(media($k)) ?>" aria-label="Рассмотреть рельеф ближе"><img src="<?= h(media($k)) ?>" alt="Рельеф гибкого кирпича крупным планом" width="960" height="1280" <?= $i ? '' : 'fetchpriority="high"' ?>></button>
      <?php endforeach; ?>
    </div>
    <dl class="hero__facts">
      <div><dt>от <?= h(number_format((float)$minPrice, 0, ',', ' ')) ?> ₽</dt><dd><?= h(t('fact_price')) ?></dd></div>
      <div><dt><?= count($C) ?></dt><dd><?= h(t('fact_colors')) ?></dd></div>
      <div><dt><?= h(str_replace('.', ',', (string)$S['pricing']['min_m2'])) ?> м²</dt><dd><?= h(t('fact_min')) ?></dd></div>
    </dl>
  </div>
</section>

<?php banners('top'); ?>

<?php if ($S['promos'] && on('promos')): ?>
<section class="promos" aria-label="Акции">
  <div class="wrap">
    <div class="promos__track" id="promos">
      <?php foreach ($S['promos'] as $p): ?>
      <article class="promo<?= $p['image'] ? ' promo--img' : '' ?>">
        <?php if ($p['image']): ?><img class="promo__img" src="<?= h($p['image']) ?>" alt=""><?php endif; ?>
        <div class="promo__body">
          <span class="tag"><?= h($p['badge'] ?: 'Акция') ?></span>
          <h2 class="promo__title"><?= h($p['title']) ?></h2>
          <?php if ($p['text']): ?><p><?= nl2br(h($p['text'])) ?></p><?php endif; ?>
          <div class="promo__foot">
            <?php if ($p['button']): ?><a class="btn btn--light" href="<?= h($p['link'] ?: '#calc') ?>"><?= h($p['button']) ?></a><?php endif; ?>
            <?php if ($p['until']): ?><span class="promo__until">Действует до <?= h(date('d.m.Y', strtotime($p['until']))) ?></span><?php endif; ?>
          </div>
        </div>
      </article>
      <?php endforeach; ?>
    </div>
    <?php if (count($S['promos']) > 1): ?><div class="promos__dots" id="promoDots"></div><?php endif; ?>
  </div>
</section>
<?php endif; ?>

<section class="section" id="relief"<?= sec('relief') ?>>
  <div class="wrap">
    <div class="section__head">
      <h2><?= h(t('relief_title')) ?></h2>
      <p><?= h(t('relief_text')) ?></p>
    </div>
    <div class="relief" data-viewer>
      <?php foreach ($S['relief'] ?? [] as $r): ?>
      <button class="ph relief__i" data-full="<?= h($r['image']) ?>"><img src="<?= h($r['image']) ?>" alt="<?= h($r['text']) ?>" loading="lazy" width="960" height="1280"><span><?= h($r['text']) ?></span></button>
      <?php endforeach; ?>
    </div>
  </div>
</section>

<section class="section section--dark" id="brick"<?= sec('brick') ?>>
  <div class="wrap brick">
    <div class="brick__stage" id="brick3d" aria-label="Гибкий кирпич в 3D"><div class="viz__loading" id="brickLoading">Загружаем кирпич…</div></div>
    <div class="brick__side">
      <h2><?= h(t('brick_title')) ?></h2>
      <p><?= h(t('brick_text')) ?></p>
      <div class="seg" id="brickMode"><button class="is-on" data-m="one">Один кирпич</button><button data-m="sheet">Лист на сетке</button></div>
      <label class="range"><span>Согнуть <b id="brickBendV">0%</b></span><input type="range" id="brickBend" min="0" max="100" value="0" autocomplete="off"></label>
      <div class="field"><span class="field__label">Цвет</span><button class="cpick" id="brickColor"></button></div>
      <button class="btn btn--light btn--block" id="brickTry">Показать этот цвет на доме</button>
    </div>
  </div>
</section>

<section class="section" id="try"<?= sec('try') ?>>
  <div class="wrap">
    <div class="section__head">
      <h2><?= h(t('try_title')) ?></h2>
      <p><?= h(t('try_text')) ?></p>
    </div>
    <div class="viz" id="viz">
      <div class="full__bar"><b>Ваш дом</b><button class="full__x" data-full-close>Готово</button></div>
      <div class="viz__stage">
        <div class="viz__3d" id="house3d" aria-label="3D-модель дома в выбранном цвете">
          <div class="viz__loading" id="house3dLoading">Загружаем 3D-модель…</div>
        </div>
        <canvas id="vizCanvas" width="1200" height="760" aria-label="Визуализация кладки в выбранном цвете" hidden></canvas>
        <div class="viz__label" id="vizLabel"></div>
        <div class="viz__tools">
          <div class="seg" id="vizScene"><button class="is-on" data-scene="house">Дом</button><button data-scene="wall">Стена крупно</button></div>
          <div class="viz__views" id="vizViews">
            <button data-view="iso">Общий вид</button><button data-view="front">Фасад</button><button data-view="right">Справа</button><button data-view="back">Сзади</button><button data-view="left">Слева</button>
          </div>
          <div class="viz__zoom">
            <button class="ico" data-zoom="1.25" aria-label="Отдалить"><svg viewBox="0 0 20 20"><path d="M4 10h12"/></svg></button>
            <button class="ico" data-zoom="0.8" aria-label="Приблизить"><svg viewBox="0 0 20 20"><path d="M4 10h12M10 4v12"/></svg></button>
          </div>
          <button class="ico" id="vizMore" aria-label="Ещё" aria-haspopup="menu"><svg viewBox="0 0 20 20" class="dots"><circle cx="4" cy="10" r="1.7"/><circle cx="10" cy="10" r="1.7"/><circle cx="16" cy="10" r="1.7"/></svg></button>
        </div>
      </div>

      <div class="viz__quick">
        <button class="cpick" id="quickColor"></button>
        <button class="btn btn--ghost" id="quickHouse">Размеры, окна и двери</button>
        <div class="viz__price" id="quickPrice"></div>
        <button class="btn" data-to-calc><?= h(t('try_btn')) ?></button>
      </div>

      <aside class="viz__panel">
        <div class="seg seg--wide" id="vizPanes">
          <button class="is-on" data-pane="house">Размеры и окна</button>
          <button data-pane="color">Цвет кирпича</button>
        </div>

        <div class="viz__pane" data-pane="house">
          <div class="rows">
            <label class="rowf"><span>Длина, м</span><input type="number" min="3" max="40" step="0.5" data-dim="L"></label>
            <label class="rowf"><span>Ширина, м</span><input type="number" min="3" max="30" step="0.5" data-dim="W"></label>
            <label class="rowf"><span>Высота стен, м</span><input type="number" min="2" max="12" step="0.1" data-dim="H"></label>
            <label class="rowf"><span>Высота фронтона, м</span><input type="number" min="0" max="8" step="0.1" data-dim="roofH"></label>
            <label class="rowf sw-row"><span>Фронтоны тоже в кирпич</span><input type="checkbox" class="switch" data-dim="gables"></label>
          </div>
          <div class="field">
            <span class="field__label">Окна и двери <small id="opTotal"></small></span>
            <div class="seg seg--wide seg--4" id="opWalls"></div>
          </div>
          <div class="op-list" id="opList"></div>
          <button class="add-btn" id="opAdd" aria-haspopup="menu">Добавить окно или дверь</button>
        </div>

        <div class="viz__pane" data-pane="color" hidden>
          <div class="field">
            <span class="field__label">Серия</span>
            <div class="seg" id="vizSeries"></div>
          </div>
          <div class="field">
            <span class="field__label">Цвет <b id="vizColorName"></b></span>
            <div class="swatches" id="vizSwatches"></div>
            <button type="button" class="link-btn" id="vizFind">Найти по коду или оттенку</button>
          </div>
          <div class="field">
            <span class="field__label">Градиент / обжиг <small>+<?= h($S['pricing']['gradient_surcharge']) ?> ₽/м² за каждый цвет</small></span>
            <div class="chips chips--2" id="vizGrad"></div>
          </div>
          <div class="field">
            <span class="field__label">Цвет шва</span>
            <div class="chips chips--3" id="vizMortar"></div>
          </div>
          <button class="link-btn" id="vizDetails">Фото и характеристики цвета</button>
        </div>

        <div class="viz__foot">
          <div class="viz__price" id="vizPrice"></div>
          <button class="btn" data-to-calc><?= h(t('try_btn')) ?></button>
        </div>
      </aside>
    </div>
  </div>
</section>

<section class="section section--alt" id="calc"<?= sec('calc') ?>>
  <div class="wrap">
    <div class="section__head">
      <h2><?= h(t('calc_title')) ?></h2>
      <p><?= h(t('calc_text')) ?></p>
    </div>
    <div class="calc-card" id="calcCard"></div>
    <div class="calc" id="calcBox" data-step="1">
      <div class="full__bar">
        <button class="ico" id="calcBack" aria-label="Назад"><svg viewBox="0 0 20 20"><path d="M12 4l-6 6 6 6"/></svg></button>
        <ol class="stepper" id="calcSteps"><li data-go="1">Дом</li><li data-go="2">Цвет</li><li data-go="3">Итог</li></ol>
        <button class="ico" data-full-close aria-label="Закрыть"><svg viewBox="0 0 20 20"><path d="M5 5l10 10M15 5L5 15"/></svg></button>
      </div>
      <div class="calc__form">
        <div class="calc__s1">
          <div class="seg seg--wide" id="calcMode">
            <button class="is-on" data-mode="house">По размерам дома</button>
            <button data-mode="area">Знаю площадь</button>
          </div>
          <div class="calc__house" id="calcHouse">
            <div class="rows rows--2">
              <label class="rowf"><span>Длина дома, м</span><input type="number" min="3" max="40" step="0.5" id="hL"></label>
              <label class="rowf"><span>Ширина дома, м</span><input type="number" min="3" max="30" step="0.5" id="hW"></label>
              <label class="rowf"><span>Высота стен, м</span><input type="number" min="2" max="12" step="0.1" id="hH"></label>
              <label class="rowf"><span>Высота фронтона, м</span><input type="number" min="0" max="8" step="0.1" id="hGH"></label>
              <label class="rowf sw-row"><span>Облицовывать фронтоны <small>треугольники под крышей</small></span><input type="checkbox" class="switch" id="hGables"></label>
            </div>
            <div class="calc__openings" id="calcOpenings"></div>
            <label class="range"><span>Запас на подрезку <b id="hWasteV"></b></span><input type="range" min="0" max="<?= (int)($S['calc']['waste_max'] ?? 15) ?>" step="1" id="hWaste" autocomplete="off"></label>
            <div class="calc__formula" id="calcFormula"></div>
          </div>
          <div class="calc__area" id="calcArea" hidden>
            <label class="rowf"><span>Площадь фасада, м²</span><input type="number" min="0" max="100000" step="1" id="hArea"></label>
          </div>
        </div>
        <div class="calc__s2">
          <h3 class="calc__sub">Цвета в заказе</h3>
          <div id="calcPositions" class="positions"></div>
          <button class="add-btn" id="addPosition">Добавить ещё цвет</button>
        </div>
      </div>
      <aside class="calc__result" id="calcResult" aria-live="polite"></aside>
      <div class="full__foot">
        <div class="full__sum" id="calcSum"></div>
        <button class="btn" id="calcNext">Дальше</button>
      </div>
    </div>
  </div>
</section>

<section class="section" id="catalog"<?= sec('catalog') ?>>
  <div class="wrap">
    <div class="section__head">
      <h2><?= h(t('cat_title')) ?></h2>
      <p><?= h(t('cat_text')) ?></p>
    </div>
    <div class="find">
      <label class="search"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="9" cy="9" r="5.5"/><path d="M13 13l4 4"/></svg><input id="catQ" type="text" inputmode="search" enterkeyhint="search" maxlength="40" placeholder="Код или цвет" aria-label="Поиск по каталогу"><button type="button" aria-label="Очистить поиск" hidden></button></label>
      <button type="button" class="sel" data-f="series" aria-haspopup="menu"></button>
      <button type="button" class="sel" data-f="mix" aria-haspopup="menu"></button>
      <button type="button" class="sel" data-f="sort" aria-haspopup="menu"></button>
      <button type="button" class="find__more" id="catMoreF" aria-haspopup="dialog"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 6h14M6 10h8M8.5 14h3"/></svg>Фильтры<b hidden></b></button>
    </div>
    <div class="tones" id="catTone" role="group" aria-label="Оттенок"></div>
    <div class="found"><span id="catCount" role="status"></span><button type="button" class="link-btn" id="catReset" hidden>Сбросить</button></div>
    <div class="cards" id="catGrid"></div>
    <button class="btn btn--ghost btn--center" id="catMore" hidden>Показать ещё</button>
  </div>
</section>

<?php banners('middle'); ?>

<section class="section section--dark" id="prices"<?= sec('prices') ?>>
  <div class="wrap">
    <div class="section__head">
      <h2><?= h(t('prices_title')) ?></h2>
      <p><?= h(t('prices_text')) ?></p>
    </div>
    <div class="prices" id="priceTable"></div>
    <p class="prices__note"><?= h(t('prices_note')) ?></p>
  </div>
</section>

<?php include __DIR__ . '/inc/fire.php'; ?>

<section class="section section--alt" id="adv"<?= sec('adv') ?>>
  <div class="wrap">
    <div class="section__head"><h2><?= h(t('adv_title')) ?></h2></div>
    <div class="adv">
      <?php foreach ($S['advantages'] as $a): ?>
      <div class="adv__item"><?= icon_svg(icon_for($a)) ?><h3><?= h($a['title']) ?></h3><p><?= h($a['text']) ?></p></div>
      <?php endforeach; ?>
    </div>
    <div class="series" id="seriesCards"></div>
  </div>
</section>

<?php include __DIR__ . '/inc/gallery.php'; ?>

<section class="section section--alt" id="steps"<?= sec('steps') ?>>
  <div class="wrap">
    <div class="section__head"><h2><?= h(t('steps_title')) ?></h2></div>
    <ol class="steps">
      <?php foreach ($S['steps'] as $st): $ic = icon_for($st); $go = ['fan' => ['try', '#try', 'Примерить на доме'], 'calc' => ['calc', '#calc', 'Рассчитать стоимость']][$ic] ?? null; ?>
      <li><?= icon_svg($ic) ?><div><h3><?= h($st['title']) ?></h3><p><?= h($st['text']) ?></p><?php if ($go && on($go[0])): ?><a class="link-btn" href="<?= $go[1] ?>"><?= $go[2] ?></a><?php endif; ?></div></li>
      <?php endforeach; ?>
    </ol>
  </div>
</section>

<?php banners('bottom'); ?>

<?php include __DIR__ . '/inc/contacts.php'; ?>
</main>

<div class="mbar" id="mbar" hidden>
  <a class="mbar__tel" href="<?= h($phoneHref) ?>" aria-label="Позвонить"><svg viewBox="0 0 24 24"><path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.46.57 3.6a1 1 0 0 1-.25 1z"/></svg></a>
  <button class="btn" id="mbarCalc" data-open-calc>Рассчитать стоимость</button>
</div>

<!-- Модальные окна -->
<dialog class="modal modal--sheet" id="pickModal">
  <button class="modal__close" data-close aria-label="Закрыть"></button>
  <div class="pick">
    <h3>Выберите цвет</h3>
    <label class="search"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="9" cy="9" r="5.5"/><path d="M13 13l4 4"/></svg><input id="pickQ" type="text" inputmode="search" enterkeyhint="search" maxlength="40" placeholder="Код или цвет" aria-label="Поиск цвета"><button type="button" aria-label="Очистить поиск" hidden></button></label>
    <div class="seg" id="pickSeries"></div>
    <div class="tones" id="pickTone" role="group" aria-label="Оттенок"></div>
    <div class="pick__grid" id="pickGrid"></div>
  </div>
</dialog>
<dialog class="modal modal--sm modal--sheet" id="catFilters">
  <button class="modal__close" data-close aria-label="Закрыть"></button>
  <div class="form">
    <h3>Фильтры</h3>
    <div id="catFBody"></div>
    <button type="button" class="btn btn--block" id="catFOk" data-close></button>
  </div>
</dialog>
<dialog class="modal" id="colorModal">
  <button class="modal__close" data-close aria-label="Закрыть"></button>
  <div class="modal__body" id="colorModalBody"></div>
</dialog>

<?php include __DIR__ . '/inc/footer.php'; ?>
<script>window.HOUSE3D_SRC = <?= json_encode($v('assets/js/house3d.min.js')) ?>; window.RELIEF_SRC = 'assets/img/brick-relief.webp';</script>
<script src="<?= $v('assets/js/bricks.js') ?>"></script>
<script src="<?= $v('assets/js/house-model.js') ?>"></script>
<script src="<?= $v('assets/js/app.js') ?>"></script>
</body>
</html>
