/* Общие элементы интерфейса для сайта и админки: меню, выпадающий список, поле с − и +,
   полноэкранный режим, просмотр фото, всплывающее сообщение, учёт клавиатуры телефона. */
(function () {
  'use strict';
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const root = document.documentElement;
  const isPhone = () => matchMedia('(max-width: 860px)').matches;

  /* ---------- клавиатура телефона: --vvh — видимая высота, --kb — сколько закрыто снизу ---------- */
  const vv = window.visualViewport;
  let baseH = window.innerHeight, baseW = window.innerWidth;
  const typing = () => { const a = document.activeElement; return !!a && a.matches('input:not([type=checkbox]):not([type=radio]):not([type=range]), textarea'); };
  function viewport() {
    if (window.innerWidth !== baseW) { baseW = window.innerWidth; baseH = window.innerHeight; }
    baseH = Math.max(baseH, window.innerHeight);
    const h = vv && vv.scale < 1.05 ? vv.height : window.innerHeight;
    root.style.setProperty('--vvh', Math.round(h) + 'px');
    root.style.setProperty('--vvt', Math.round(vv && vv.scale < 1.05 ? vv.offsetTop : 0) + 'px');
    root.style.setProperty('--kb', Math.max(0, Math.round(window.innerHeight - h - (vv ? vv.offsetTop : 0))) + 'px');
    root.classList.toggle('kb-open', isPhone() && typing() && baseH - h > 150);
  }
  if (vv) { vv.addEventListener('resize', viewport); vv.addEventListener('scroll', viewport); }
  window.addEventListener('resize', viewport);
  document.addEventListener('focusin', e => {
    viewport();
    // поле не должно остаться под клавиатурой
    if (isPhone() && typing()) setTimeout(() => { viewport(); if (document.activeElement === e.target && e.target.closest('dialog, .is-full')) e.target.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 320);
  });
  document.addEventListener('focusout', () => setTimeout(viewport, 60));
  viewport();

  /* ---------- сообщение ---------- */
  let toastT;
  function toast(text, bad) {
    let t = $('#uiToast');
    if (!t) { t = document.createElement('div'); t.id = 'uiToast'; t.className = 'toast'; t.setAttribute('role', 'status'); }
    const host = $$('dialog[open]').pop() || document.body; if (t.parentNode !== host) host.appendChild(t);
    t.textContent = text; t.classList.toggle('is-bad', !!bad);
    requestAnimationFrame(() => t.classList.add('is-on')); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('is-on'), 3400);
  }

  /* ---------- меню: на компьютере рядом с кнопкой, на телефоне — шторка снизу ---------- */
  function menu(anchor, items, onPick, o = {}) {
    const d = document.createElement('dialog'); d.className = 'menu';
    d.innerHTML = `${o.title ? `<p class="menu__title">${esc(o.title)}</p>` : ''}<div class="menu__list" role="menu">${items.map((it, i) => it.sep ? '<hr>' : it.group ? `<p class="menu__group">${esc(it.group)}</p>`
      : `<button type="button" role="${it.on == null ? 'menuitem' : 'menuitemradio'}" ${it.on == null ? '' : `aria-checked="${!!it.on}"`} data-i="${i}" class="${it.on ? 'is-on' : ''}${it.act ? ' menu__act' : ''}">${it.icon ? `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${it.icon}"/></svg><span>${esc(it.label)}${it.note ? `<small>${esc(it.note)}</small>` : ''}</span>` : `${esc(it.label)}${it.note ? `<small>${esc(it.note)}</small>` : ''}`}</button>`).join('')}</div>`;
    (anchor.closest('dialog') || document.body).appendChild(d);
    anchor.setAttribute('aria-expanded', 'true');
    d.addEventListener('close', () => { d.remove(); anchor.setAttribute('aria-expanded', 'false'); });
    d.addEventListener('click', e => {
      e.stopPropagation();
      const b = e.target.closest('[data-i]');
      if (b) { d.close(); onPick(items[+b.dataset.i]); } else if (e.target === d) d.close();
    });
    const btns = $$('button', d); let typed = '', typedT;
    d.addEventListener('keydown', e => {
      const i = btns.indexOf(document.activeElement);
      const go = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: btns.length - 1 }[e.key];
      if (go != null) { e.preventDefault(); btns[(go + btns.length) % btns.length].focus(); return; }
      if (e.key.length === 1 && e.key !== ' ') {
        typed += e.key.toLowerCase(); clearTimeout(typedT); typedT = setTimeout(() => { typed = ''; }, 700);
        const hit = btns.find(b => b.textContent.trim().toLowerCase().startsWith(typed)); if (hit) hit.focus();
      }
    });
    d.showModal();
    if (!matchMedia('(max-width: 560px)').matches) {
      const r = anchor.getBoundingClientRect(), W = window.innerWidth, H = window.innerHeight;
      d.style.minWidth = Math.max(o.minWidth || 200, Math.min(r.width, 460)) + 'px';
      const h = d.offsetHeight, w = d.offsetWidth, below = H - r.bottom - 14, above = r.top - 14;
      const up = below < Math.min(h, 260) && above > below;
      d.style.maxHeight = Math.max(140, up ? above : below) + 'px';
      d.style.left = Math.max(8, Math.min(W - w - 8, r.left)) + 'px';
      d.style.top = (up ? Math.max(8, r.top - 6 - Math.min(h, above)) : r.bottom + 6) + 'px';
    }
    const cur = $('.is-on', d) || btns[0]; if (cur) { cur.focus({ preventScroll: true }); cur.scrollIntoView({ block: 'nearest' }); }
  }

  /* ---------- свой выпадающий список вместо браузерного <select> ---------- */
  function select(sel) {
    if (sel._ui) return; sel._ui = true;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'sel ' + (sel.dataset.cls || '');
    b.setAttribute('aria-haspopup', 'menu');
    const label = () => { const o = sel.options[sel.selectedIndex]; b.innerHTML = `<span>${esc(o ? o.textContent : '')}</span>`; };
    label(); sel.before(b); sel.hidden = true; sel.addEventListener('change', label);
    b.addEventListener('click', e => {
      e.preventDefault();
      menu(b, Array.from(sel.options).map(o => ({ label: o.textContent, value: o.value, on: o.value === sel.value })), it => {
        if (sel.value === it.value) return;
        sel.value = it.value; label();
        sel.dispatchEvent(new Event('input', { bubbles: true })); sel.dispatchEvent(new Event('change', { bubbles: true }));
        if (b.isConnected) b.focus();
      });
    });
  }

  /* ---------- числовое поле с − и + ---------- */
  function number(inp) {
    if (inp._ui) return; inp._ui = true;
    inp.setAttribute('inputmode', inp.step && inp.step % 1 === 0 && inp.step !== 'any' ? 'numeric' : 'decimal');
    inp.addEventListener('keydown', e => { if (e.key === 'Enter' && !inp.closest('form')) inp.blur(); });
    inp.addEventListener('wheel', () => { if (document.activeElement === inp) inp.blur(); }, { passive: true }); // колесо не меняет число случайно
    if (inp.readOnly || inp.dataset.raw != null) return;
    const w = document.createElement('span'); w.className = 'num'; inp.before(w); w.appendChild(inp);
    const add = (dir, name) => {
      const b = document.createElement('button'); b.type = 'button'; b.tabIndex = -1; b.className = dir < 0 ? 'num__m' : 'num__p'; b.setAttribute('aria-label', name);
      let t, rep;
      const step = () => {
        const st = parseFloat(inp.step) || 1, v = parseFloat(String(inp.value).replace(',', '.')) || 0;
        let n = Math.round((v + dir * st) * 100) / 100;
        if (inp.min !== '') n = Math.max(+inp.min, n); if (inp.max !== '') n = Math.min(+inp.max, n);
        if (n === v) return;
        inp.value = n; inp.dispatchEvent(new Event('input', { bubbles: true }));
      };
      const stop = () => { clearTimeout(t); clearInterval(rep); };
      b.addEventListener('pointerdown', () => { stop(); t = setTimeout(() => { rep = setInterval(step, 90); }, 420); });
      ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => b.addEventListener(ev, stop));
      b.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); step(); inp.dispatchEvent(new Event('change', { bubbles: true })); });
      b.addEventListener('contextmenu', e => e.preventDefault());
      w.appendChild(b);
    };
    add(-1, 'Меньше'); add(1, 'Больше');
  }
  /* ---------- переключатель: белая плашка скользит к выбранной кнопке ---------- */
  function seg(el) {
    if (el._ui) return; el._ui = true;
    const place = () => {
      const on = el.querySelector(':scope > .is-on');
      if (!on || !on.offsetWidth) { if (el.classList.contains('is-slide')) el.classList.remove('is-slide', 'is-move'); return; } // без проверки наблюдатель вызывал бы сам себя
      el.style.setProperty('--sx', on.offsetLeft + 'px'); el.style.setProperty('--sy', on.offsetTop + 'px'); el.style.setProperty('--sw', on.offsetWidth + 'px'); el.style.setProperty('--sh', on.offsetHeight + 'px');
      if (!el.classList.contains('is-slide')) { el.classList.add('is-slide'); requestAnimationFrame(() => requestAnimationFrame(() => { if (el.classList.contains('is-slide')) el.classList.add('is-move'); })); }
    };
    new MutationObserver(place).observe(el, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    new ResizeObserver(place).observe(el); place();
  }
  function range(inp) {
    if (inp._ui) return; inp._ui = true;
    const f = () => inp.style.setProperty('--p', ((inp.value - inp.min) / ((inp.max - inp.min) || 1) * 100) + '%');
    f(); inp.addEventListener('input', f); inp._fill = f;
  }
  /** Менеджеры паролей и автозаполнение не лезут в поля, где им нечего предложить. */
  function quiet(inp) {
    if (inp._q) return; inp._q = true;
    if (inp.closest('[data-login]')) return;
    if (!inp.getAttribute('autocomplete')) inp.setAttribute('autocomplete', 'off');
    if (['name', 'tel', 'email'].includes(inp.getAttribute('autocomplete'))) return;
    inp.setAttribute('data-lpignore', 'true'); inp.setAttribute('data-1p-ignore', ''); inp.setAttribute('data-bwignore', ''); inp.setAttribute('data-form-type', 'other');
  }
  function enhance(el) {
    const all = s => (el.matches && el.matches(s) ? [el] : []).concat($$(s, el));
    all('select').forEach(select); all('.seg').forEach(seg); all('input[type=number]').forEach(number); all('input[type=range]').forEach(range); all('input, textarea').forEach(quiet);
  }
  enhance(document);
  new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1 && n.isConnected) enhance(n); }))).observe(document.body, { childList: true, subtree: true });

  /* ---------- полный экран на телефоне; «Назад» закрывает его, а не уводит с сайта ---------- */
  let cur = null, inerted = [], ending = null;
  function show(el, onClose) {
    if (ending) ending();
    const p = el.parentElement; p.style.minHeight = p.offsetHeight + 'px'; // страница под экраном не прыгает
    cur = { el, onClose, back: document.activeElement }; el.classList.add('is-full'); root.classList.add('is-lock');
    for (let n = el; n && n !== document.body; n = n.parentElement) for (const s of n.parentElement.children) if (s !== n && s.nodeName !== 'DIALOG' && s.nodeName !== 'SCRIPT' && !s.inert) { s.inert = true; inerted.push(s); }
  }
  /** soft — экран плавно уезжает вниз; иначе сразу (когда один экран сменяет другой). */
  function hide(soft) {
    const c = cur; cur = null; let t;
    ending = () => {
      ending = null; clearTimeout(t);
      c.el.classList.remove('is-full', 'is-closing'); c.el.parentElement.style.minHeight = ''; root.classList.remove('is-lock');
      if (c.onClose) c.onClose();
    };
    inerted.forEach(s => { s.inert = false; }); inerted = [];
    if (soft && isPhone()) { c.el.classList.add('is-closing'); t = setTimeout(ending, 230); } else ending();
    if (c.back && c.back.isConnected) c.back.focus({ preventScroll: true });
  }
  const full = {
    open(el, onClose) { if (cur && cur.el === el) return; if (cur) hide(); else history.pushState({ full: 1 }, ''); show(el, onClose); },
    close() { if (cur) history.back(); },
    get active() { return cur && cur.el; },
  };
  window.addEventListener('popstate', () => { if (cur) hide(true); });
  window.addEventListener('resize', () => { if (cur && !isPhone()) full.close(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && cur && !$('dialog[open]')) full.close(); });
  document.addEventListener('click', e => { if (e.target.closest('[data-full-close]')) full.close(); });

  /* ---------- просмотр фото: касание или щипок — ближе, свайп — следующее ---------- */
  function viewer(list, i) {
    const d = document.createElement('dialog'); d.className = 'viewer';
    d.innerHTML = `<div class="viewer__pane"><img alt=""></div><p class="viewer__cap"></p>
      <button type="button" class="modal__close" aria-label="Закрыть"></button>
      ${list.length > 1 ? '<button type="button" class="viewer__nav viewer__nav--p" aria-label="Предыдущее"></button><button type="button" class="viewer__nav viewer__nav--n" aria-label="Следующее"></button>' : ''}`;
    document.body.appendChild(d);
    const im = $('img', d), pane = $('.viewer__pane', d), cap = $('.viewer__cap', d);
    let s = 1, x = 0, y = 0, pts = new Map(), g = null, moved = false;
    const apply = anim => {
      const mx = Math.max(0, (im.offsetWidth * s - pane.clientWidth) / 2), my = Math.max(0, (im.offsetHeight * s - pane.clientHeight) / 2);
      if (s > 1) x = Math.max(-mx, Math.min(mx, x)); else if (!g) x = 0;
      y = Math.max(-my, Math.min(my, y));
      im.style.transition = anim ? 'transform .22s' : 'none'; im.style.transform = `translate(${x}px,${y}px) scale(${s})`; d.classList.toggle('is-zoom', s > 1.02);
    };
    const go = k => { i = (k + list.length) % list.length; im.src = list[i].src; im.alt = list[i].text; cap.textContent = list[i].text; cap.hidden = !list[i].text; s = 1; x = y = 0; apply(); };
    const zoomAt = (ns, cx, cy, anim) => { const r = pane.getBoundingClientRect(), px = cx - r.left - r.width / 2, py = cy - r.top - r.height / 2; ns = Math.max(1, Math.min(5, ns)); x = px - (px - x) * ns / s; y = py - (py - y) * ns / s; s = ns; apply(anim); };
    const start = () => { const p = [...pts.values()]; g = p.length > 1 ? { d: Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y), s } : { x: p[0].x - x, y: p[0].y - y, x0: p[0].x, y0: p[0].y }; };
    pane.addEventListener('pointerdown', e => { if (!pts.size) moved = false; pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { pane.setPointerCapture(e.pointerId); } catch (_) { /* указатель уже отпущен */ } start(); });
    pane.addEventListener('pointermove', e => {
      if (!pts.has(e.pointerId) || !g) return; pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); const p = [...pts.values()];
      if (p.length > 1) { moved = true; zoomAt(g.s * Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) / g.d, (p[0].x + p[1].x) / 2, (p[0].y + p[1].y) / 2); } else if (g.x0 != null) {
        if (Math.hypot(p[0].x - g.x0, p[0].y - g.y0) > 8) moved = true;
        if (moved) { x = p[0].x - g.x; y = s > 1 ? p[0].y - g.y : 0; apply(); }
      }
    });
    const up = e => {
      if (!pts.delete(e.pointerId)) return; if (pts.size) { start(); return; }
      const dx = g && g.x0 != null ? e.clientX - g.x0 : 0; g = null;
      if (!moved && e.type === 'pointerup') { if (e.target === pane && s === 1) d.close(); else zoomAt(s > 1 ? 1 : 2.6, e.clientX, e.clientY, true); return; }
      if (s === 1 && list.length > 1 && Math.abs(dx) > 60) go(i + (dx < 0 ? 1 : -1)); else apply(true);
    };
    pane.addEventListener('pointerup', up); pane.addEventListener('pointercancel', up);
    pane.addEventListener('wheel', e => { e.preventDefault(); zoomAt(s * (e.deltaY < 0 ? 1.2 : 1 / 1.2), e.clientX, e.clientY); }, { passive: false });
    im.addEventListener('dragstart', e => e.preventDefault());
    $('.modal__close', d).addEventListener('click', () => d.close());
    if (list.length > 1) { $('.viewer__nav--p', d).addEventListener('click', () => go(i - 1)); $('.viewer__nav--n', d).addEventListener('click', () => go(i + 1)); }
    d.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') go(i - 1); if (e.key === 'ArrowRight') go(i + 1); });
    d.addEventListener('close', () => d.remove());
    d.showModal(); go(i);
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-viewer] [data-full]'); if (!b) return;
    const all = $$('[data-full]', b.closest('[data-viewer]'));
    viewer(all.map(x => ({ src: x.dataset.full, text: ($('span', x) || {}).textContent || '' })), all.indexOf(b));
  });

  window.UI = { toast, menu, full, viewer, enhance, isPhone, esc };
})();
