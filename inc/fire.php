<?php /* Видео-проверка огнём. */ if (media('fire_video')): ?>
<section class="section" id="fire"<?= sec('fire') ?>>
  <div class="wrap fire">
    <div class="fire__video" id="fireBox">
      <video id="fireVideo" src="<?= h(media('fire_video')) ?>" poster="<?= h(media('fire_poster')) ?>" preload="none" playsinline muted loop></video>
      <button class="fire__play" id="firePlay" aria-label="Смотреть видео"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg></button>
      <button class="fire__snd" id="fireSnd" hidden>Включить звук</button>
    </div>
    <div class="fire__text">
      <h2><?= h(t('fire_title')) ?></h2>
      <p class="lead"><?= h(t('fire_text')) ?></p>
      <p class="muted small"><?= h(t('fire_note')) ?></p>
      <button class="btn btn--ghost" data-open-lead="Вопрос про видео с огнём">Задать вопрос</button>
    </div>
  </div>
</section>
<?php endif; ?>
