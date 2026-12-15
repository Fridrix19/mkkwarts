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
<meta name="viewport" content="width=device-width, initial-scale=1">
<title><?= h($co['name']) ?> — гибкий кирпич в <?= h($co['city']) ?>е от производителя</title>
<meta name="description" content="<?= h($co['tagline']) ?>. <?= count($C) ?> цветов, примерка цвета на доме, калькулятор фасада. Цена от <?= h($minPrice) ?> ₽/м².">
<meta property="og:title" content="<?= h($co['name']) ?> — гибкий кирпич от производителя">
<meta property="og:image" content="<?= h($S['hero']['image']) ?>">
<link rel="icon" href="assets/img/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="<?= $v('assets/css/style.css') ?>">
</head>
<body>

<?php if ($S['promos']): $p0 = $S['promos'][0]; ?>
<a class="promo-strip" href="<?= h($p0['link'] ?: '#calc') ?>">
  <span class="promo-strip__badge"><?= h($p0['badge'] ?: 'Акция') ?></span>
  <span class="promo-strip__text"><?= h($p0['title']) ?></span>
  <?php if ($p0['until']): ?><span class="promo-strip__until">до <?= h(date('d.m', strtotime($p0['until']))) ?></span><?php endif; ?>
</a>
<?php endif; ?>

<header class="header" id="top">
  <div class="wrap header__in">
    <a class="logo" href="#top" aria-label="<?= h($co['name']) ?>">
      <span class="logo__mark" aria-hidden="true"><i></i><i></i><i></i></span>
      <span class="logo__text"><b><?= h($co['name']) ?></b><small>гибкий кирпич · <?= h($co['city']) ?></small></span>
    </a>
    <nav class="nav" id="nav">
      <a href="#try">Примерка</a>
      <a href="#calc">Калькулятор</a>
      <a href="#catalog">Каталог</a>
      <a href="#prices">Цены</a>
      <a href="#contacts">Контакты</a>
    </nav>
    <a class="header__phone" href="<?= h($phoneHref) ?>"><?= h($co['phone']) ?></a>
    <button class="btn btn--sm" data-open-lead="Обратный звонок (шапка)">Перезвоните мне</button>
    <button class="burger" aria-label="Меню" aria-controls="nav"><span></span></button>
  </div>
</header>

<main>
<section class="hero">
  <div class="wrap hero__in">
    <div class="hero__text">
      <h1><?= h($S['hero']['title']) ?></h1>
      <p class="lead"><?= h($S['hero']['text']) ?></p>
      <div class="hero__cta">
        <a class="btn" href="#try">Подобрать цвет на доме</a>
        <a class="btn btn--ghost" href="#calc">Рассчитать стоимость</a>
      </div>
      <dl class="hero__facts">
        <div><dt>от <?= h(number_format((float)$minPrice, 0, ',', ' ')) ?> ₽</dt><dd>за м² при большом объёме</dd></div>
        <div><dt><?= count($C) ?></dt><dd>цветов в трёх сериях</dd></div>
        <div><dt><?= h(str_replace('.', ',', (string)$S['pricing']['min_m2'])) ?> м²</dt><dd>минимальный заказ одного цвета</dd></div>
      </dl>
    </div>
    <div class="hero__media">
      <img src="<?= h($S['hero']['image']) ?>" alt="Дом, облицованный гибким кирпичом" width="1080" height="730" fetchpriority="high">
    </div>
  </div>
</section>

<?php if ($S['promos']): ?>
<section class="promos" aria-label="Акции">
  <div class="wrap">
    <div class="promos__track" id="promos">
      <?php foreach ($S['promos'] as $p): ?>
      <article class="promo<?= $p['image'] ? ' promo--img' : '' ?>">
        <?php if ($p['image']): ?><img class="promo__img" src="<?= h($p['image']) ?>" alt=""><?php endif; ?>
        <div class="promo__body">
          <span class="promo__badge"><?= h($p['badge'] ?: 'Акция') ?></span>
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

<section class="section" id="try">
  <div class="wrap">
    <div class="section__head">
      <h2>Соберите свой дом в 3D</h2>
      <p>Задайте размеры, расставьте окна и двери, выберите цвет — и покрутите дом со всех сторон. Площадь и стоимость посчитаются сами.</p>
    </div>
    <div class="viz">
      <div class="viz__stage">
        <div class="viz__tabs" role="tablist">
          <button class="chip is-on" data-scene="house" role="tab">3D-дом</button>
          <button class="chip" data-scene="wall" role="tab">Стена крупно</button>
        </div>
        <div class="viz__3d" id="house3d" aria-label="3D-модель дома в выбранном цвете">
          <div class="viz__loading" id="house3dLoading">Загружаем 3D-модель…</div>
        </div>
        <canvas id="vizCanvas" width="1200" height="760" aria-label="Визуализация кладки в выбранном цвете" hidden></canvas>
        <div class="viz__views" id="vizViews">
          <button data-view="iso">3/4</button><button data-view="front">Фасад</button><button data-view="right">Справа</button><button data-view="back">Сзади</button><button data-view="left">Слева</button>
        </div>
        <div class="viz__opbar" id="opBar" hidden></div>
        <div class="viz__hint" id="vizHint">Крутите дом мышкой или пальцем · окна и двери можно перетаскивать</div>
        <div class="viz__label" id="vizLabel"></div>
      </div>
      <aside class="viz__panel">
        <div class="seg seg--wide" id="vizPanes">
          <button class="is-on" data-pane="house">Размеры и окна</button>
          <button data-pane="color">Цвет кирпича</button>
        </div>

        <div class="viz__pane" data-pane="house">
          <div class="grid3">
            <label class="input"><span>Длина, м</span><input type="number" inputmode="decimal" min="3" max="40" step="0.1" data-dim="L"></label>
            <label class="input"><span>Ширина, м</span><input type="number" inputmode="decimal" min="3" max="30" step="0.1" data-dim="W"></label>
            <label class="input"><span>Высота стен, м</span><input type="number" inputmode="decimal" min="2" max="12" step="0.1" data-dim="H"></label>
          </div>
          <div class="grid2">
            <label class="input"><span>Высота фронтона, м</span><input type="number" inputmode="decimal" min="0" max="8" step="0.1" data-dim="roofH"></label>
            <label class="check check--box"><input type="checkbox" data-dim="gables"> <span>Фронтоны тоже в кирпич</span></label>
          </div>
          <div class="field">
            <span class="field__label">Окна и двери <small id="opTotal"></small></span>
            <div class="seg seg--wide seg--4" id="opWalls"></div>
          </div>
          <div class="op-add" id="opAdd"></div>
          <div class="op-list" id="opList"></div>
        </div>

        <div class="viz__pane" data-pane="color" hidden>
          <div class="field">
            <span class="field__label">Серия</span>
            <div class="seg" id="vizSeries"></div>
          </div>
          <div class="field">
            <span class="field__label">Цвет <b id="vizColorName"></b></span>
            <div class="swatches" id="vizSwatches"></div>
          </div>
          <div class="field">
            <span class="field__label">Градиент / обжиг <small>+<?= h($S['pricing']['gradient_surcharge']) ?> ₽/м² за каждый цвет</small></span>
            <div class="chips" id="vizGrad"></div>
          </div>
          <div class="field">
            <span class="field__label">Цвет шва</span>
            <div class="chips" id="vizMortar">
              <button class="chip is-on" data-mortar="#d9d4cc">Светлый</button>
              <button class="chip" data-mortar="#8d8984">Серый</button>
              <button class="chip" data-mortar="#2e2b29">Тёмный</button>
            </div>
          </div>
        </div>

        <div class="viz__price" id="vizPrice"></div>
        <div class="viz__actions">
          <a class="btn" href="#calc" id="vizToCalc">Посчитать стоимость</a>
          <button class="btn btn--ghost" id="vizDetails">Фото и характеристики</button>
        </div>
      </aside>
    </div>
  </div>
</section>

<section class="section section--alt" id="calc">
  <div class="wrap">
    <div class="section__head">
      <h2>Калькулятор фасада</h2>
      <p>Введите размеры дома — посчитаем площадь, количество листов и стоимость. Цена за метр зависит от общего объёма заказа.</p>
    </div>
    <div class="calc">
      <div class="calc__form">
        <div class="seg seg--wide" id="calcMode">
          <button class="is-on" data-mode="house">По размерам дома</button>
          <button data-mode="area">Знаю площадь</button>
        </div>
        <div class="calc__house" id="calcHouse">
          <div class="grid3">
            <label class="input"><span>Длина дома, м</span><input type="number" inputmode="decimal" min="0" step="0.1" id="hL" value="10"></label>
            <label class="input"><span>Ширина дома, м</span><input type="number" inputmode="decimal" min="0" step="0.1" id="hW" value="8"></label>
            <label class="input"><span>Высота стен, м</span><input type="number" inputmode="decimal" min="0" step="0.1" id="hH" value="3"></label>
          </div>
          <label class="check"><input type="checkbox" id="hGables" checked> <span>Облицовывать фронтоны (треугольники под крышей)</span></label>
          <div class="grid2">
            <label class="input" id="hGableWrap"><span>Высота фронтона, м</span><input type="number" inputmode="decimal" min="0" step="0.1" id="hGH" value="2.2"></label>
          </div>
          <div class="calc__openings" id="calcOpenings"></div>
          <label class="input input--range"><span>Запас на подрезку: <b id="hWasteV"></b></span><input type="range" min="0" max="15" step="1" id="hWaste"></label>
          <div class="calc__formula" id="calcFormula"></div>
        </div>
        <h3 class="calc__sub">Цвета в заказе</h3>
        <div id="calcPositions" class="positions"></div>
        <button class="link-btn" id="addPosition">+ Добавить ещё цвет</button>
      </div>
      <aside class="calc__result" id="calcResult" aria-live="polite"></aside>
    </div>
  </div>
</section>

<section class="section" id="catalog">
  <div class="wrap">
    <div class="section__head">
      <h2>Каталог цветов</h2>
      <p><?= count($C) ?> цветов в трёх сериях. Нажмите на цвет, чтобы посмотреть фото и характеристики.</p>
    </div>
    <div class="filters">
      <div class="seg" id="catSeries"></div>
      <div class="chips" id="catTone"></div>
    </div>
    <div class="cards" id="catGrid"></div>
    <button class="btn btn--ghost btn--center" id="catMore" hidden>Показать ещё</button>
  </div>
</section>

<section class="section section--dark" id="prices">
  <div class="wrap">
    <div class="section__head">
      <h2>Цены от объёма</h2>
      <p>Цена фиксированная и зависит только от количества метров в одном заказе. Минимальный заказ — <?= h(str_replace('.', ',', (string)$S['pricing']['min_m2'])) ?> м² одного цвета.</p>
    </div>
    <div class="prices" id="priceTable"></div>
    <p class="prices__note">Градиент (добавление второго оттенка, например чёрного обжига) — +<?= h($S['pricing']['gradient_surcharge']) ?> ₽/м² за каждый дополнительный цвет.</p>
  </div>
</section>

<section class="section">
  <div class="wrap">
    <div class="section__head"><h2>Почему гибкий кирпич</h2></div>
    <div class="adv">
      <?php foreach ($S['advantages'] as $i => $a): ?>
      <div class="adv__item"><span class="adv__n"><?= sprintf('%02d', $i + 1) ?></span><h3><?= h($a['title']) ?></h3><p><?= h($a['text']) ?></p></div>
      <?php endforeach; ?>
    </div>
    <div class="series" id="seriesCards"></div>
  </div>
</section>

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

<section class="section">
  <div class="wrap">
    <div class="section__head"><h2>Как заказать</h2></div>
    <ol class="steps">
      <?php foreach ($S['steps'] as $st): ?><li><h3><?= h($st['title']) ?></h3><p><?= h($st['text']) ?></p></li><?php endforeach; ?>
    </ol>
  </div>
</section>

<section class="section section--accent" id="contacts">
  <div class="wrap contact">
    <div class="contact__text">
      <h2>Остались вопросы?</h2>
      <p>Оставьте телефон — перезвоним, поможем подобрать цвет и посчитать объём.</p>
      <ul class="contact__list">
        <li><a href="<?= h($phoneHref) ?>"><?= h($co['phone']) ?></a></li>
        <?php if ($co['email']): ?><li><a href="mailto:<?= h($co['email']) ?>"><?= h($co['email']) ?></a></li><?php endif; ?>
        <?php if ($co['address']): ?><li><?= h($co['address']) ?></li><?php else: ?><li><?= h($co['city']) ?></li><?php endif; ?>
        <?php if ($co['hours']): ?><li><?= h($co['hours']) ?></li><?php endif; ?>
      </ul>
      <div class="contact__links">
        <?php if ($co['max_url']): ?><a class="btn btn--light btn--sm" href="<?= h($co['max_url']) ?>" target="_blank" rel="noopener">Канал в Max</a><?php endif; ?>
        <?php if ($co['avito_url']): ?><a class="btn btn--light btn--sm" href="<?= h($co['avito_url']) ?>" target="_blank" rel="noopener">Мы на Авито</a><?php endif; ?>
        <?php if ($co['whatsapp']): ?><a class="btn btn--light btn--sm" href="<?= h($co['whatsapp']) ?>" target="_blank" rel="noopener">WhatsApp</a><?php endif; ?>
        <?php if ($co['telegram']): ?><a class="btn btn--light btn--sm" href="<?= h($co['telegram']) ?>" target="_blank" rel="noopener">Telegram</a><?php endif; ?>
      </div>
    </div>
    <form class="form card" data-lead-form data-source="Форма «Остались вопросы»">
      <label class="input"><span>Имя</span><input name="name" autocomplete="name" maxlength="80"></label>
      <label class="input"><span>Телефон *</span><input name="phone" type="tel" autocomplete="tel" required placeholder="+7 (___) ___-__-__"></label>
      <label class="input"><span>Комментарий</span><textarea name="comment" rows="3" maxlength="1000" placeholder="Например: дом 10×8, хочу тёмный кирпич"></textarea></label>
      <input class="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
      <button class="btn btn--block" type="submit">Перезвоните мне</button>
      <p class="form__legal">Нажимая кнопку, вы соглашаетесь на обработку персональных данных для ответа на заявку.</p>
      <p class="form__msg" role="status"></p>
    </form>
  </div>
</section>
</main>

<footer class="footer">
  <div class="wrap footer__in">
    <span>© <?= date('Y') ?> <?= h($co['name']) ?> · <?= h($co['tagline']) ?></span>
    <a href="<?= h($phoneHref) ?>"><?= h($co['phone']) ?></a>
  </div>
</footer>

<a class="fab" href="<?= h($phoneHref) ?>" aria-label="Позвонить"><svg viewBox="0 0 24 24" width="22" height="22"><path fill="currentColor" d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.46.57 3.6a1 1 0 0 1-.25 1z"/></svg></a>

<!-- Модальные окна -->
<dialog class="modal" id="colorModal">
  <button class="modal__close" data-close aria-label="Закрыть">×</button>
  <div class="modal__body" id="colorModalBody"></div>
</dialog>

<dialog class="modal modal--sm" id="leadModal">
  <button class="modal__close" data-close aria-label="Закрыть">×</button>
  <form class="form" data-lead-form id="leadForm">
    <h3 id="leadTitle">Заявка на расчёт</h3>
    <div class="lead-summary" id="leadSummary"></div>
    <label class="input"><span>Имя</span><input name="name" autocomplete="name" maxlength="80"></label>
    <label class="input"><span>Телефон *</span><input name="phone" type="tel" autocomplete="tel" required placeholder="+7 (___) ___-__-__"></label>
    <label class="input"><span>Почта <small>если удобнее письмом</small></span><input name="email" type="email" autocomplete="email" maxlength="120"></label>
    <div class="field">
      <span class="field__label">Как связаться</span>
      <div class="chips" data-contact>
        <label class="chip-radio"><input type="radio" name="contact" value="Звонок" checked><span>Звонок</span></label>
        <label class="chip-radio"><input type="radio" name="contact" value="Max"><span>Max</span></label>
        <label class="chip-radio"><input type="radio" name="contact" value="WhatsApp"><span>WhatsApp</span></label>
        <label class="chip-radio"><input type="radio" name="contact" value="Telegram"><span>Telegram</span></label>
      </div>
    </div>
    <label class="input"><span>Комментарий</span><textarea name="comment" rows="2" maxlength="1000"></textarea></label>
    <input class="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
    <button class="btn btn--block" type="submit">Отправить заявку</button>
    <p class="form__legal">Нажимая кнопку, вы соглашаетесь на обработку персональных данных для ответа на заявку.</p>
    <p class="form__msg" role="status"></p>
  </form>
</dialog>

<script>
window.SITE = <?= json_encode($S, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP) ?>;
window.COLORS = <?= json_encode($C, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP) ?>;
</script>
<script>window.HOUSE3D_SRC = <?= json_encode($v('assets/js/house3d.min.js')) ?>;</script>
<script src="<?= $v('assets/js/bricks.js') ?>"></script>
<script src="<?= $v('assets/js/house-model.js') ?>"></script>
<script src="<?= $v('assets/js/app.js') ?>"></script>
</body>
</html>
