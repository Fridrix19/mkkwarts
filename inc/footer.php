<?php
/**
 * Общий низ страницы: подвал, кнопка звонка, окно заявки, данные для скриптов и общий скрипт.
 * Ожидает: $S, $co, $phoneHref, $v (версия файла для кэша), $page.
 * Скрипты конкретной страницы подключаются после include.
 */
?>
<?php $rq = settings()['requisites'] ?? []; $map = map_links($co); ?>
<footer class="footer">
  <div class="wrap footer__in">
    <div><b><?= h($co['name']) ?></b><br><?= h($co['tagline']) ?></div>
    <div><a href="<?= h($phoneHref) ?>"><?= h($co['phone']) ?></a><?php if ($co['address']): ?><br><a href="<?= h($map['point']) ?>" target="_blank" rel="noopener"><?= h($co['address']) ?></a><?php endif; ?></div>
    <div><a href="about.php">О компании</a><br><a href="#contacts">Контакты</a></div>
    <div class="footer__legal">© <?= date('Y') ?> <?= h($rq['name'] ?? $co['name']) ?><?php if (!empty($rq['inn'])): ?><br>ИНН <?= h($rq['inn']) ?><?php endif; ?><?php if (!empty($rq['ogrn'])): ?><br>ОГРНИП <?= h($rq['ogrn']) ?><?php endif; ?><?php foreach (['address', 'bank'] as $k): if (!empty($rq[$k])): ?><br><?= nl2br(h($rq[$k])) ?><?php endif; endforeach; ?></div>
  </div>
</footer>

<dialog class="modal modal--sm modal--sheet" id="leadModal">
  <button class="modal__close" data-close aria-label="Закрыть"></button>
  <form class="form" data-lead-form id="leadForm">
    <h3 id="leadTitle">Заявка на расчёт</h3>
    <div class="lead-summary" id="leadSummary"></div>
    <label class="input"><span>Имя</span><input name="name" autocomplete="name" maxlength="80"></label>
    <label class="input"><span>Телефон</span><input name="phone" type="tel" inputmode="tel" autocomplete="tel" enterkeyhint="next" required placeholder="+7 (900) 000-00-00"></label>
    <label class="input"><span>Почта <small>необязательно</small></span><input name="email" type="email" inputmode="email" autocomplete="email" maxlength="120"></label>
    <div class="field">
      <span class="field__label">Как связаться</span>
      <div class="chips" data-contact>
        <label class="chip-radio"><input type="radio" name="contact" value="Звонок" checked><span>Звонок</span></label>
        <label class="chip-radio"><input type="radio" name="contact" value="Max"><span>Max</span></label>
        <label class="chip-radio"><input type="radio" name="contact" value="WhatsApp"><span>WhatsApp</span></label>
        <label class="chip-radio"><input type="radio" name="contact" value="Telegram"><span>Telegram</span></label>
      </div>
    </div>
    <label class="input"><span>Комментарий</span><textarea name="comment" rows="2" maxlength="1000" autocomplete="off"></textarea></label>
    <input class="hp" name="mk_extra" tabindex="-1" autocomplete="off" aria-hidden="true">
    <button class="btn btn--block" type="submit">Отправить заявку</button>
    <p class="form__msg" role="status"></p>
    <p class="form__legal"><?= h(t('legal')) ?></p>
  </form>
</dialog>

<script>
window.SITE = <?= json_encode($S, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP) ?>;
<?php if (isset($C)): ?>window.COLORS = <?= json_encode($C, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP) ?>;
<?php endif; ?></script>
<script src="<?= $v('assets/js/ui.js') ?>"></script>
<script src="<?= $v('assets/js/common.js') ?>"></script>
