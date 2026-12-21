<?php /* Блок «Остались вопросы?» с формой. Ожидает: $co, $phoneHref. */ ?>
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
