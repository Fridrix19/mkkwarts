<?php /* Контакты: адрес, карта, реквизиты ИП и форма. Ожидает: $co, $phoneHref. */
$map = map_links($co); $rq = settings()['requisites'] ?? []; ?>
<section class="section section--dark" id="contacts">
  <div class="wrap contact">
    <div class="contact__text">
      <h2><?= h(t('contact_title')) ?></h2>
      <p><?= h(t('contact_text')) ?></p>
      <dl class="contact__list">
        <div><dt>Телефон</dt><dd><a href="<?= h($phoneHref) ?>"><?= h($co['phone']) ?></a></dd></div>
        <?php if ($co['address']): ?><div><dt>Офис</dt><dd><?php if ($map['point']): ?><a href="<?= h($map['point']) ?>" target="_blank" rel="noopener"><?= h($co['address']) ?></a><?php else: ?><?= h($co['address']) ?><?php endif; ?></dd></div><?php endif; ?>
        <?php if ($co['hours']): ?><div><dt>Часы работы</dt><dd><?= h($co['hours']) ?></dd></div><?php endif; ?>
        <?php if ($co['email']): ?><div><dt>Почта</dt><dd><a href="mailto:<?= h($co['email']) ?>"><?= h($co['email']) ?></a></dd></div><?php endif; ?>
      </dl>
      <div class="contact__links">
        <?php if ($map['route']): ?><a class="btn btn--sm" href="<?= h($map['route']) ?>" target="_blank" rel="noopener">Построить маршрут</a><?php endif; ?>
        <?php foreach (['max_url' => 'Канал в Max', 'avito_url' => 'Мы на Авито', 'whatsapp' => 'WhatsApp', 'telegram' => 'Telegram'] as $k => $n): if ($co[$k]): ?>
        <a class="btn btn--line btn--sm" href="<?= h($co[$k]) ?>" target="_blank" rel="noopener"><?= $n ?></a>
        <?php endif; endforeach; ?>
      </div>
    </div>
    <form class="form card" data-lead-form data-source="Форма «Остались вопросы»">
      <label class="input"><span>Имя</span><input name="name" autocomplete="name" autocapitalize="words" enterkeyhint="next" maxlength="80"></label>
      <label class="input"><span>Телефон</span><input name="phone" type="tel" inputmode="tel" autocomplete="tel" enterkeyhint="next" required placeholder="+7 (900) 000-00-00"></label>
      <label class="input"><span>Комментарий <small>необязательно</small></span><textarea name="comment" rows="3" maxlength="1000" autocomplete="off" placeholder="Дом 10×8, хочу тёмный кирпич"></textarea></label>
      <input class="hp" name="mk_extra" tabindex="-1" autocomplete="off" aria-hidden="true">
      <button class="btn btn--block" type="submit"><?= h(t('contact_btn')) ?></button>
      <p class="form__msg" role="status"></p>
      <p class="form__legal"><?= h(t('legal')) ?></p>
    </form>
    <?php if ($map['widget']): ?>
    <div class="map" id="map" data-src="<?= h($map['widget']) ?>"></div>
    <?php endif; ?>
    <?php if (!empty($rq['name'])): ?>
    <dl class="reqs">
      <div><dt>Продавец</dt><dd><?= h($rq['name']) ?></dd></div>
      <?php foreach (['inn' => 'ИНН', 'ogrn' => 'ОГРНИП', 'address' => 'Юридический адрес', 'bank' => 'Банк'] as $k => $n): if (!empty($rq[$k])): ?>
      <div><dt><?= $n ?></dt><dd><?= nl2br(h($rq[$k])) ?></dd></div>
      <?php endif; endforeach; ?>
    </dl>
    <?php endif; ?>
  </div>
</section>
