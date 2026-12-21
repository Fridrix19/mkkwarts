/* Общее для всех страниц: меню, окно заявки, отправка форм, маска телефона, типографика.
   Страница может открыть окно заявки с расчётом: Site.openLead(source, { title, summary, extend(body) }). */
(function () {
  'use strict';
  const S = window.SITE;
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));

  /* ---------- шапка ---------- */
  $('.burger').addEventListener('click', () => document.body.classList.toggle('nav-open'));
  $$('#nav a').forEach(a => a.addEventListener('click', () => document.body.classList.remove('nav-open')));

  /* ---------- окно заявки ---------- */
  const leadModal = $('#leadModal');
  let leadCtx = null;
  function openLead(source, o = {}) {
    leadCtx = { source, extend: o.extend || null };
    $('#leadTitle').textContent = o.title || 'Обратный звонок';
    $('#leadSummary').innerHTML = o.summary || ''; $('#leadSummary').hidden = !o.summary;
    const msg = $('.form__msg', leadModal); msg.textContent = ''; msg.className = 'form__msg';
    leadModal.showModal();
    setTimeout(() => $('[name=phone]', leadModal).focus(), 50);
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

  $$('[data-lead-form]').forEach(form => form.addEventListener('submit', async e => {
    e.preventDefault();
    const fd = new FormData(form); const msg = $('.form__msg', form); const btn = $('button[type=submit]', form);
    const body = Object.fromEntries(fd.entries());
    if (form.id === 'leadForm' && leadCtx) {
      body.source = leadCtx.source;
      if (leadCtx.extend) leadCtx.extend(body);
    } else body.source = form.dataset.source || 'Сайт';
    btn.disabled = true; msg.className = 'form__msg'; msg.textContent = 'Отправляем…';
    try {
      const r = await fetch('api/lead.php', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const j = await r.json().catch(() => ({ ok: false, error: 'Онлайн-заявки временно не принимаются' }));
      if (!j.ok) throw new Error(j.error || 'Не удалось отправить');
      msg.className = 'form__msg is-ok';
      msg.textContent = `Заявка №${j.num || ''} отправлена. Скоро перезвоним!`;
      form.reset();
    } catch (err) {
      msg.className = 'form__msg is-err';
      msg.textContent = (err.message || 'Ошибка сети') + `. Или позвоните: ${S.company.phone}`;
    } finally { btn.disabled = false; }
  }));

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
