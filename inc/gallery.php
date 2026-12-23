<?php /* Фото: офис, образцы, материал. Список меняется в админке. */ if (!empty($S['gallery'])): ?>
<section class="section" id="gallery"<?= sec('gallery') ?>>
  <div class="wrap">
    <div class="section__head">
      <h2><?= h(t('gallery_title')) ?></h2>
      <p><?= h(t('gallery_text')) ?></p>
    </div>
    <div class="gallery" data-viewer>
      <?php foreach ($S['gallery'] as $g): ?>
      <button class="ph" data-full="<?= h($g['image']) ?>"><img src="<?= h($g['image']) ?>" alt="<?= h($g['text']) ?>" loading="lazy"><?php if ($g['text']): ?><span><?= h($g['text']) ?></span><?php endif; ?></button>
      <?php endforeach; ?>
    </div>
  </div>
</section>
<?php endif; ?>
