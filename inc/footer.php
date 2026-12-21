<?php
/**
 * Общий низ страницы: подвал, кнопка звонка, окно заявки, данные для скриптов и общий скрипт.
 * Ожидает: $S, $co, $phoneHref, $v (версия файла для кэша), $page.
 * Скрипты конкретной страницы подключаются после include.
 */
?>
<footer class="footer">
  <div class="wrap footer__in">
    <span>© <?= date('Y') ?> <?= h($co['name']) ?> · <?= h($co['tagline']) ?></span>
    <nav class="footer__nav">
      <a href="about.php">О компании</a>
      <a href="<?= h($phoneHref) ?>"><?= h($co['phone']) ?></a>
    </nav>
  </div>
</footer>

<a class="fab" href="<?= h($phoneHref) ?>" aria-label="Позвонить"><svg viewBox="0 0 24 24" width="22" height="22"><path fill="currentColor" d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.46.57 3.6a1 1 0 0 1-.25 1z"/></svg></a>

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
<?php if (isset($C)): ?>window.COLORS = <?= json_encode($C, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP) ?>;
<?php endif; ?></script>
<script src="<?= $v('assets/js/common.js') ?>"></script>
