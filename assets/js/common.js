/* Общее для всех страниц: меню, окно заявки, отправка форм, маска телефона, типографика.
   Страница может открыть окно заявки с расчётом: Site.openLead(source, { title, summary, extend(body) }). */
(function () {
  'use strict';
  const S = window.SITE;
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));

  /* ---------- шапка ---------- */
  const burger = $('.burger');
  const nav = on => { document.body.classList.toggle('nav-open', on); burger.setAttribute('aria-expanded', on); burger.setAttribute('aria-label', on ? 'Закрыть меню' : 'Меню'); };
  burger.addEventListener('click', () => nav(!document.body.classList.contains('nav-open')));
  $$('#nav a').forEach(a => a.addEventListener('click', () => nav(false)));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') nav(false); });
  document.addEventListener('click', e => { if (document.body.classList.contains('nav-open') && !e.target.closest('.header')) nav(false); });

  /* ---------- окно заявки ---------- */
  const leadModal = $('#leadModal');
  let leadCtx = null;
  function openLead(source, o = {}) {
    leadCtx = { source, extend: o.extend || null };
    $('#leadTitle').textContent = o.title || 'Обратный звонок';
    $('#leadSummary').innerHTML = o.summary || ''; $('#leadSummary').hidden = !o.summary;
    const msg = $('.form__msg', leadModal); msg.textContent = ''; msg.className = 'form__msg';
    leadModal.showModal();
    leadModal.scrollTop = 0;
    if (matchMedia('(hover: hover)').matches) $('[name=name]', leadModal).focus(); // на телефоне не выбрасываем клавиатуру сразу
  }
  $$('[data-open-lead]').forEach(b => b.addEventListener('click', () => openLead(b.dataset.openLead)));
  $$('dialog [data-close]').forEach(b => b.addEventListener('click', () => b.closest('dialog').close()));
  $$('dialog').forEach(d => d.addEventListener('click', e => { if (e.target === d) d.close(); }));

  // маска телефона
  $$('input[type=tel]').forEach(inp => inp.addEventListener('input', () => {
    let d = inp.value.replace(/\D/g, '');
    if (!d) { inp.value = ''; return; }
    if (d[0] === '8') d = '7' + d.slice(1);
    if (d[0] !== '7') d = '7' + d;
    d = d.slice(0, 11);
    const p = [d.slice(1, 4), d.slice(4, 7), d.slice(7, 9), d.slice(9, 11)];
    inp.value = '+7' + (p[0] ? ' (' + p[0] : '') + (p[0].length === 3 ? ')' : '') + (p[1] ? ' ' + p[1] : '') + (p[2] ? '-' + p[2] : '') + (p[3] ? '-' + p[3] : '');
  }));

  $$('[data-lead-form]').forEach(form => { form.noValidate = true; form.addEventListener('submit', async e => {
    e.preventDefault();
    const fd = new FormData(form); const msg = $('.form__msg', form); const btn = $('button[type=submit]', form);
    const body = Object.fromEntries(fd.entries());
    if (form.id === 'leadForm' && leadCtx) {
      body.source = leadCtx.source;
      if (leadCtx.extend) leadCtx.extend(body);
    } else body.source = form.dataset.source || 'Сайт';
    if ((body.phone || '').replace(/\D/g, '').length < 11) {
      msg.className = 'form__msg is-err'; msg.textContent = 'Проверьте номер телефона: нужно 11 цифр'; $('[name=phone]', form).focus(); return;
    }
    btn.disabled = true; msg.className = 'form__msg'; msg.textContent = 'Отправляем…';
    try {
      const r = await fetch('api/lead.php', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const j = await r.json().catch(() => ({ ok: false, error: 'Онлайн-заявки временно не принимаются' }));
      if (!j.ok) throw new Error(j.error || 'Не удалось отправить');
      msg.textContent = ''; form.reset();
      const inModal = form.closest('dialog'), done = document.createElement('div'); done.className = 'form__done'; done.setAttribute('role', 'status');
      done.innerHTML = `<i></i><b>Заявка${j.num ? ' №' + j.num : ''} отправлена</b><p>Скоро перезвоним и ответим на вопросы.</p><button type="button" class="btn btn--ghost">${inModal ? 'Готово' : 'Отправить ещё одну'}</button>`;
      const back = () => { done.remove(); form.classList.remove('is-done'); };
      form.classList.add('is-done'); form.appendChild(done);
      $('button', done).addEventListener('click', () => { if (inModal) inModal.close(); else back(); });
      if (inModal) inModal.addEventListener('close', back, { once: true });
      $('button', done).focus({ preventScroll: true });
    } catch (err) {
      msg.className = 'form__msg is-err';
      msg.textContent = (err.message || 'Ошибка сети') + `. Или позвоните: ${S.company.phone}`;
    } finally { btn.disabled = false; }
  }); });

  /* ---------- видео с огнём ---------- */
  const video = $('#fireVideo');
  if (video) {
    const box = $('#fireBox'), play = $('#firePlay'), snd = $('#fireSnd');
    const toggle = () => { if (video.paused) video.play().catch(() => {}); else video.pause(); };
    play.addEventListener('click', toggle); video.addEventListener('click', toggle);
    video.addEventListener('play', () => { box.classList.add('is-play'); snd.hidden = false; });
    video.addEventListener('pause', () => box.classList.remove('is-play'));
    snd.addEventListener('click', () => { video.muted = !video.muted; snd.textContent = video.muted ? 'Включить звук' : 'Выключить звук'; });
    new IntersectionObserver(es => { if (!es[0].isIntersecting && !video.paused) video.pause(); }).observe(video);
  }

  /* ---------- карта грузится, только когда до неё долистали ---------- */
  const map = $('#map');
  if (map) new IntersectionObserver((es, ob) => {
    if (!es.some(e => e.isIntersecting)) return; ob.disconnect();
    const f = document.createElement('iframe'); f.src = map.dataset.src; f.title = 'Офис на Яндекс Картах'; f.loading = 'lazy'; map.prepend(f);
  }, { rootMargin: '300px' }).observe(map);

  /* ---------- типографика: предлоги и союзы не висят в конце строки ---------- */
  const SHORT = '(?:[а-яёa-z]{1,2}|для|без|над|под|при|про|или|что|как|это|все|так|его|изо|обо|ото)';
  const reShort = new RegExp('(^|[\\s\\u00A0(«„"\'—–-])(' + SHORT + ') +(?=\\S)', 'giu');
  function typo(t) {
    let prev;
    do { prev = t; t = t.replace(reShort, '$1$2\u00A0'); } while (t !== prev); // «и в доме» — подряд несколько коротких
    return t
      .replace(/ +([—–])/g, '\u00A0$1')                         // тире не начинает строку
      .replace(/(\d) +(?=[^\s\d+−-])/g, '$1\u00A0')              // 720 ₽, 3,5 м², 10 м
      .replace(/(№|от|до|с) +(?=\d)/gi, '$1\u00A0');
  }
  const SKIP = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, INPUT: 1, SELECT: 1, OPTION: 1, CODE: 1 };
  function typoTree(root) {
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: n => (n.parentNode && SKIP[n.parentNode.nodeName]) || !/\S/.test(n.nodeValue) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
    const nodes = []; while (w.nextNode()) nodes.push(w.currentNode);
    nodes.forEach(n => { const v = typo(n.nodeValue); if (v !== n.nodeValue) n.nodeValue = v; });
  }
  new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => {
    if (n.nodeType === 1) typoTree(n); else if (n.nodeType === 3 && !SKIP[n.parentNode && n.parentNode.nodeName]) { const v = typo(n.nodeValue); if (v !== n.nodeValue) n.nodeValue = v; }
  }))).observe(document.body, { childList: true, subtree: true });
  typoTree(document.body);

  window.Site = { openLead };
})();
