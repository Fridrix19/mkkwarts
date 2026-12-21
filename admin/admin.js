(function () {
  'use strict';
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = (v, d = 0) => Number(v || 0).toLocaleString('ru-RU', { maximumFractionDigits: d });
  const main = $('#main');
  let S = null, COLORS = [], LEADS = [], tab = location.hash.slice(1) || 'leads', dirty = false;

  async function api(a, body) {
    const r = await fetch('api.php?a=' + a, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF': window.CSRF }, body: JSON.stringify(body || {}) });
    if (r.status === 401) { location.reload(); throw new Error('Нужно войти'); }
    const j = await r.json().catch(() => ({ ok: false, error: 'Ошибка сервера' }));
    if (!j.ok) throw new Error(j.error || 'Ошибка');
    return j;
  }
  async function upload(file) {
    const fd = new FormData(); fd.append('file', file);
    const r = await fetch('api.php?a=upload', { method: 'POST', headers: { 'X-CSRF': window.CSRF }, body: fd });
    const j = await r.json(); if (!j.ok) throw new Error(j.error); return j.path;
  }
  function toast(msg, bad) { const t = $('#toast'); t.textContent = msg; t.className = 'toast is-on' + (bad ? ' is-bad' : ''); clearTimeout(t._t); t._t = setTimeout(() => t.className = 'toast', 3200); }
  async function save(fn, btn) {
    if (btn) btn.disabled = true;
    try { await fn(); dirty = false; toast('Сохранено — изменения уже на сайте'); } catch (e) { toast(e.message, true); } finally { if (btn) btn.disabled = false; }
  }
  const img = p => p ? (/^https?:/.test(p) ? p : '../' + p) : '';
  window.addEventListener('beforeunload', e => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });
  main.addEventListener('input', () => { dirty = true; });

  async function load() {
    const j = await api('state');
    S = j.settings; COLORS = j.colors; LEADS = j.leads;
    const n = LEADS.filter(l => l.status === 'new').length;
    $('#newCount').textContent = n || '';
    render();
  }
  function setTab(t) {
    if (dirty && !confirm('Есть несохранённые изменения. Уйти без сохранения?')) return;
    dirty = false; tab = t; location.hash = t; render(); window.scrollTo(0, 0);
  }
  $$('#tabs button').forEach(b => b.addEventListener('click', () => setTab(b.dataset.tab)));
  $('#logout').addEventListener('click', async () => { await api('logout'); location.reload(); });

  function render() {
    $$('#tabs button').forEach(b => b.classList.toggle('is-on', b.dataset.tab === tab));
    ({ leads, promos, pricing, colors, series, company, notify, account }[tab] || leads)();
  }

  // ---------- общие кусочки форм ----------
  const field = (label, name, value, o = {}) => `<label class="f ${o.cls || ''}"><span>${label}${o.hint ? `<small>${o.hint}</small>` : ''}</span>${o.area
    ? `<textarea name="${name}" rows="${o.rows || 3}" placeholder="${esc(o.ph || '')}">${esc(value)}</textarea>`
    : `<input name="${name}" type="${o.type || 'text'}" value="${esc(value)}" ${o.step ? `step="${o.step}"` : ''} placeholder="${esc(o.ph || '')}" ${o.attrs || ''}>`}</label>`;
  const toggle = (label, name, on) => `<label class="tog"><input type="checkbox" name="${name}" ${on ? 'checked' : ''}><i></i><span>${label}</span></label>`;
  const val = (root, name) => { const el = $(`[name="${name}"]`, root); return el ? (el.type === 'checkbox' ? el.checked : el.value) : undefined; };
  function imagePicker(root, current, onChange, label) {
    const box = document.createElement('div'); box.className = 'imgpick';
    const draw = p => {
      box.innerHTML = `${p ? `<img src="${esc(img(p))}" alt="">` : '<span class="muted">Нет картинки</span>'}
        <label class="btn btn--sm btn--ghost">${label || 'Загрузить'}<input type="file" accept="image/*" hidden></label>${p ? '<button type="button" class="link" data-rm>Убрать</button>' : ''}`;
      $('input', box).addEventListener('change', async e => {
        const f = e.target.files[0]; if (!f) return;
        try { const path = await upload(f); onChange(path); draw(path); dirty = true; } catch (err) { toast(err.message, true); }
      });
      const rm = $('[data-rm]', box); if (rm) rm.addEventListener('click', () => { onChange(''); draw(''); dirty = true; });
    };
    draw(current); root.appendChild(box);
  }

  // ---------- Заявки ----------
  const STATUS = { new: 'Новая', work: 'В работе', done: 'Завершена', spam: 'Спам' };
  let leadFilter = '';
  function leads() {
    const list = LEADS.filter(l => !leadFilter || l.status === leadFilter);
    main.innerHTML = `<div class="head"><h1>Заявки</h1>
      <div class="row"><select id="lf"><option value="">Все (${LEADS.length})</option>${Object.entries(STATUS).map(([k, v]) => `<option value="${k}" ${k === leadFilter ? 'selected' : ''}>${v} (${LEADS.filter(l => l.status === k).length})</option>`).join('')}</select>
      <button class="btn btn--sm btn--ghost" id="csv">Скачать в Excel (CSV)</button><button class="btn btn--sm btn--ghost" id="reload">Обновить</button></div></div>
      ${!list.length ? '<p class="empty">Заявок пока нет. Как только клиент отправит форму на сайте, она появится здесь и придёт вам в Max / на почту (настройте во вкладке «Куда слать заявки»).</p>' : ''}
      <div class="leads">${list.map(l => {
        const c = l.calc || {}; const hs = l.house;
        const dl = l.delivery || {};
        const dIcon = k => dl[k] ? (dl[k].skip ? '' : `<span class="dl ${dl[k].ok ? 'ok' : 'bad'}" title="${esc(JSON.stringify(dl[k]))}">${k === 'email' ? 'Почта' : k === 'max' ? 'Max' : 'Telegram'} ${dl[k].ok ? '✓' : '✗'}</span>`) : '';
        return `<article class="lead st-${l.status}" data-id="${l.id}">
          <header><b>№${l.num}</b> <span class="muted">${new Date(l.created).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' })} · ${esc(l.source)}</span>
            <span class="dls">${dIcon('email')}${dIcon('max')}${dIcon('telegram')}</span>
            <select data-st>${Object.entries(STATUS).map(([k, v]) => `<option value="${k}" ${k === l.status ? 'selected' : ''}>${v}</option>`).join('')}</select></header>
          <div class="lead__who"><b>${esc(l.name || 'Без имени')}</b> <a href="tel:${esc(l.phone.replace(/[^\d+]/g, ''))}">${esc(l.phone)}</a>${l.email ? ` · <a href="mailto:${esc(l.email)}">${esc(l.email)}</a>` : ''}${l.contact ? ` · связаться: ${esc(l.contact)}` : ''}</div>
          ${l.comment ? `<p class="lead__c">«${esc(l.comment)}»</p>` : ''}
          ${hs ? `<p class="muted small">Дом ${num(hs.length, 2)}×${num(hs.width, 2)} м, стены ${num(hs.height, 2)} м${hs.gables ? `, фронтоны ${num(hs.gable_h, 2)} м` : ''}, окон ${hs.windows}, дверей ${hs.doors}, запас ${hs.waste}%</p>` : ''}
          ${c.lines && c.lines.length ? `<table class="lt">${c.lines.map(x => `<tr><td>${esc(x.series)} ${esc(x.code)}${x.gradients.length ? ` <small>+ ${esc(x.gradients.join(', '))}</small>` : ''}</td><td>${x.area ? num(x.area, 2) + ' м²' : '—'}${x.sheets ? ` · ${x.sheets} л.` : ''}</td><td>${x.price && x.area ? num(x.price) + ' ₽/м²' : ''}</td><td><b>${x.cost && x.area ? num(x.cost) + ' ₽' : ''}</b></td></tr>`).join('')}
            ${c.sum ? `<tr class="lt__sum"><td>Итого${c.promo ? ' (акция)' : ''}</td><td>${num(c.total_area, 2)} м²</td><td></td><td><b>${num(c.sum)} ₽</b></td></tr>` : ''}</table>` : ''}
          <div class="lead__foot"><textarea data-note rows="1" placeholder="Заметка менеджера…">${esc(l.note || '')}</textarea><button class="link danger" data-del>Удалить</button></div>
        </article>`;
      }).join('')}</div>`;
    $('#lf').addEventListener('change', e => { leadFilter = e.target.value; leads(); });
    $('#reload').addEventListener('click', load);
    $('#csv').addEventListener('click', () => {
      const rows = [['№', 'Дата', 'Статус', 'Имя', 'Телефон', 'Почта', 'Связаться', 'Источник', 'Комментарий', 'Цвета', 'Площадь, м²', 'Сумма, ₽', 'Заметка']];
      LEADS.forEach(l => rows.push([l.num, new Date(l.created).toLocaleString('ru-RU'), STATUS[l.status], l.name, l.phone, l.email, l.contact, l.source, l.comment,
        (l.calc && l.calc.lines || []).map(x => `${x.code} ${x.area}м²`).join('; '), l.calc ? String(l.calc.total_area).replace('.', ',') : '', l.calc ? l.calc.sum : '', l.note]));
      const csv = '﻿' + rows.map(r => r.map(v => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`).join(';')).join('\r\n');
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'zayavki.csv'; a.click();
    });
    $$('.lead').forEach(el => {
      const id = el.dataset.id; const l = LEADS.find(x => x.id === id);
      $('[data-st]', el).addEventListener('change', async e => { l.status = e.target.value; await api('lead_update', { id, status: l.status }); el.className = 'lead st-' + l.status; $('#newCount').textContent = LEADS.filter(x => x.status === 'new').length || ''; });
      $('[data-note]', el).addEventListener('change', async e => { l.note = e.target.value; await api('lead_update', { id, note: l.note }); dirty = false; toast('Заметка сохранена'); });
      $('[data-del]', el).addEventListener('click', async () => { if (!confirm(`Удалить заявку №${l.num}? Восстановить её будет нельзя.`)) return; await api('lead_delete', { id }); LEADS = LEADS.filter(x => x.id !== id); leads(); });
    });
  }

  // ---------- Акции ----------
  function promos() {
    const list = S.promos;
    main.innerHTML = `<div class="head"><h1>Акции</h1><div class="row"><button class="btn btn--sm btn--ghost" id="add">+ Добавить акцию</button><button class="btn" id="save">Сохранить</button></div></div>
      <p class="muted">Включённые акции показываются на главной: первая — ещё и в оранжевой полосе в самом верху. Если включено несколько — они листаются. Акция с датой «до» сама скроется на следующий день.</p>
      <div id="plist"></div>`;
    const box = $('#plist');
    function draw() {
      box.innerHTML = '';
      list.forEach((p, i) => {
        const el = document.createElement('div'); el.className = 'card';
        el.innerHTML = `<div class="card__top">${toggle('Показывать на сайте', 'active', p.active)}<span class="grow"></span>
            <button class="icon" data-up title="Выше">↑</button><button class="icon" data-down title="Ниже">↓</button><button class="link danger" data-del>Удалить</button></div>
          <div class="grid">${field('Метка', 'badge', p.badge, { ph: 'Акция' })}${field('Действует до', 'until', p.until, { type: 'date', hint: 'необязательно' })}</div>
          ${field('Заголовок', 'title', p.title, { ph: 'Скидка 15% на все цвета' })}
          ${field('Текст', 'text', p.text, { area: true })}
          <div class="grid">${field('Текст кнопки', 'button', p.button, { ph: 'Рассчитать фасад' })}${field('Куда ведёт кнопка', 'link', p.link, { ph: '#calc', hint: '#calc — калькулятор, #catalog — каталог, или ссылка https://' })}</div>
          <div class="f"><span>Фоновая картинка <small>необязательно</small></span><div data-img></div></div>`;
        $$('input,textarea', el).forEach(inp => inp.addEventListener('input', () => { p[inp.name] = inp.type === 'checkbox' ? inp.checked : inp.value; }));
        imagePicker($('[data-img]', el), p.image, v => p.image = v);
        $('[data-del]', el).addEventListener('click', () => { if (confirm('Удалить акцию?')) { list.splice(i, 1); dirty = true; draw(); } });
        $('[data-up]', el).addEventListener('click', () => { if (i) { list.splice(i - 1, 0, list.splice(i, 1)[0]); dirty = true; draw(); } });
        $('[data-down]', el).addEventListener('click', () => { if (i < list.length - 1) { list.splice(i + 1, 0, list.splice(i, 1)[0]); dirty = true; draw(); } });
        box.appendChild(el);
      });
      if (!list.length) box.innerHTML = '<p class="empty">Акций нет. Нажмите «Добавить акцию».</p>';
    }
    draw();
    $('#add').addEventListener('click', () => { list.unshift({ id: '', active: true, badge: 'Акция', title: '', text: '', until: '', button: 'Рассчитать', link: '#calc', image: '' }); dirty = true; draw(); });
    $('#save').addEventListener('click', e => save(() => api('save_settings', { section: 'promos', data: list }), e.target));
  }

  // ---------- Цены ----------
  function pricing() {
    const p = S.pricing;
    main.innerHTML = `<div class="head"><h1>Цены</h1><button class="btn" id="save">Сохранить</button></div>
      <div class="card">
        ${toggle('Сейчас действуют акционные цены', 'use_promo', p.use_promo)}
        <p class="muted small">Включено — на сайте и в калькуляторе берутся цены из колонки «По акции», а обычные показываются зачёркнутыми. Выключено — только обычные цены.</p>
        <table class="tiers"><thead><tr><th>Объём от, м²</th><th>По акции, ₽/м²</th><th>Обычная, ₽/м²</th><th></th></tr></thead><tbody id="tb"></tbody></table>
        <button class="link" id="addt">+ Добавить ступень</button>
        <p class="muted small">Ступень действует от указанного объёма до следующей. Пример: «3,5» и «10» = цена для 3,5–9,9 м².</p>
      </div>
      <div class="card grid">
        ${field('Минимальный заказ одного цвета, м²', 'min_m2', p.min_m2, { type: 'number', step: '0.1' })}
        ${field('Доплата за градиент, ₽/м²', 'gradient_surcharge', p.gradient_surcharge, { type: 'number', hint: 'за каждый дополнительный цвет' })}
        ${field('Запас на подрезку по умолчанию, %', 'waste_percent', p.waste_percent, { type: 'number' })}
        <label class="f"><span>Скидку от объёма считать</span><select name="tier_by"><option value="total" ${p.tier_by !== 'each' ? 'selected' : ''}>по всему заказу (все цвета вместе)</option><option value="each" ${p.tier_by === 'each' ? 'selected' : ''}>по каждому цвету отдельно</option></select></label>
      </div>`;
    const tiers = p.tiers.map(t => ({ ...t }));
    const tb = $('#tb');
    function draw() {
      tb.innerHTML = tiers.map((t, i) => `<tr data-i="${i}"><td><input type="number" step="0.1" data-k="from" value="${t.from}"></td><td><input type="number" data-k="promo" value="${t.promo}"></td><td><input type="number" data-k="regular" value="${t.regular}"></td><td><button class="link danger" data-del>×</button></td></tr>`).join('');
      $$('tr', tb).forEach(tr => {
        const t = tiers[+tr.dataset.i];
        $$('input', tr).forEach(inp => inp.addEventListener('input', () => { t[inp.dataset.k] = parseFloat(inp.value.replace(',', '.')) || 0; }));
        $('[data-del]', tr).addEventListener('click', () => { tiers.splice(+tr.dataset.i, 1); dirty = true; draw(); });
      });
    }
    draw();
    $('#addt').addEventListener('click', () => { const last = tiers[tiers.length - 1] || { from: 0, promo: 0, regular: 0 }; tiers.push({ from: last.from * 2 || 10, promo: last.promo, regular: last.regular }); dirty = true; draw(); });
    $('#save').addEventListener('click', e => save(async () => {
      const d = { use_promo: val(main, 'use_promo'), min_m2: val(main, 'min_m2'), gradient_surcharge: val(main, 'gradient_surcharge'), waste_percent: val(main, 'waste_percent'), tier_by: val(main, 'tier_by'), tiers };
      await api('save_settings', { section: 'pricing', data: d });
      Object.assign(S.pricing, d, { tiers: tiers.slice().sort((a, b) => a.from - b.from) });
    }, e.target));
  }

  // ---------- Цвета ----------
  let cf = { q: '', series: '' };
  function colors() {
    const sname = id => (S.series.find(s => s.id === id) || {}).name || id;
    main.innerHTML = `<div class="head"><h1>Цвета <span class="muted">${COLORS.length}</span></h1><div class="row">
      <input id="q" placeholder="Поиск: код или название" value="${esc(cf.q)}">
      <select id="sf"><option value="">Все серии</option>${S.series.map(s => `<option value="${s.id}" ${s.id === cf.series ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select>
      <button class="btn btn--sm btn--ghost" id="add">+ Новый цвет</button><button class="btn" id="save">Сохранить</button></div></div>
      <p class="muted">Название, метку («Хит», «Новинка») и скрытие можно менять прямо в списке. Нажмите «Изменить», чтобы поменять фото, палитру для примерки и описание. Порядок — стрелками.</p>
      <div class="ctable" id="ct"></div>`;
    const ct = $('#ct');
    function draw() {
      const q = cf.q.toLowerCase();
      const list = COLORS.map((c, i) => ({ c, i })).filter(({ c }) => (!cf.series || c.series === cf.series) && (!q || (c.code + ' ' + c.name + ' ' + c.tone).toLowerCase().includes(q)));
      ct.innerHTML = list.map(({ c, i }) => `<div class="crow${c.hidden ? ' is-hidden' : ''}" data-i="${i}">
        <img src="${esc(img(c.sheet || c.panel || (c.photos || [])[0]))}" alt="" loading="lazy">
        <div class="crow__code"><b>${esc(c.code)}</b><small>${esc(sname(c.series))}</small></div>
        <span class="crow__pal">${(c.palette || []).slice(0, 6).map(p => `<i style="background:${esc(p.c)}"></i>`).join('')}</span>
        <input data-k="name" value="${esc(c.name)}" placeholder="Название (необязательно)">
        <input data-k="badge" value="${esc(c.badge)}" placeholder="Метка" class="short">
        ${toggle('Скрыт', 'hidden', c.hidden).replace('name="hidden"', 'data-k="hidden"')}
        <span class="crow__btns"><button class="icon" data-up>↑</button><button class="icon" data-down>↓</button><button class="btn btn--sm btn--ghost" data-edit>Изменить</button></span>
      </div>`).join('') || '<p class="empty">Ничего не найдено</p>';
      $$('.crow', ct).forEach(row => {
        const i = +row.dataset.i, c = COLORS[i];
        $$('[data-k]', row).forEach(inp => inp.addEventListener(inp.type === 'checkbox' ? 'change' : 'input', () => { c[inp.dataset.k] = inp.type === 'checkbox' ? inp.checked : inp.value; dirty = true; if (inp.type === 'checkbox') row.classList.toggle('is-hidden', inp.checked); }));
        $('[data-up]', row).addEventListener('click', () => { if (i) { COLORS.splice(i - 1, 0, COLORS.splice(i, 1)[0]); dirty = true; draw(); } });
        $('[data-down]', row).addEventListener('click', () => { if (i < COLORS.length - 1) { COLORS.splice(i + 1, 0, COLORS.splice(i, 1)[0]); dirty = true; draw(); } });
        $('[data-edit]', row).addEventListener('click', () => editColor(c, draw));
      });
    }
    draw();
    $('#q').addEventListener('input', e => { cf.q = e.target.value; draw(); });
    $('#sf').addEventListener('change', e => { cf.series = e.target.value; draw(); });
    $('#add').addEventListener('click', () => {
      const c = { id: '', code: '', series: cf.series || S.series[0].id, name: '', tone: '', badge: '', description: '', hidden: false, palette: [{ c: '#8a5a44', w: 1 }], sheet: '', panel: '', photos: [] };
      editColor(c, draw, true);
    });
    $('#save').addEventListener('click', e => save(async () => { const r = await api('save_colors', { colors: COLORS }); await load(); }, e.target));
  }

  function extractPalette(src) {
    return new Promise((res, rej) => {
      const im = new Image(); im.crossOrigin = 'anonymous';
      im.onload = () => {
        const w = 160, h = Math.round(160 * im.height / im.width);
        const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const x = cv.getContext('2d'); x.drawImage(im, 0, 0, w, h);
        const d = x.getImageData(0, 0, w, h).data; const px = [];
        for (let i = 0; i < d.length; i += 4) { const r = d[i], g = d[i + 1], b = d[i + 2]; if (Math.min(r, g, b) < 205 || Math.max(r, g, b) - Math.min(r, g, b) > 40) px.push([r, g, b]); }
        if (!px.length) return rej(new Error('На картинке не нашлось цветов'));
        let cents = Array.from({ length: 5 }, (_, k) => px[Math.floor(px.length * (k + 0.5) / 5)].slice());
        let assign = new Array(px.length).fill(0);
        for (let it = 0; it < 12; it++) {
          px.forEach((p, i) => { let best = 0, bd = 1e9; cents.forEach((c, k) => { const dd = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2; if (dd < bd) { bd = dd; best = k; } }); assign[i] = best; });
          cents = cents.map((c, k) => { const m = px.filter((_, i) => assign[i] === k); return m.length ? [0, 1, 2].map(j => m.reduce((s, p) => s + p[j], 0) / m.length) : c; });
        }
        const counts = cents.map((_, k) => assign.filter(a => a === k).length);
        const hex = c => '#' + c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
        res(cents.map((c, k) => ({ c: hex(c), w: +(counts[k] / px.length).toFixed(3) })).filter(p => p.w > 0.04).sort((a, b) => b.w - a.w));
      };
      im.onerror = () => rej(new Error('Не удалось открыть картинку'));
      im.src = src;
    });
  }

  function editColor(c, redraw, isNew) {
    const dlg = document.createElement('dialog'); dlg.className = 'dlg';
    const e = JSON.parse(JSON.stringify(c));
    dlg.innerHTML = `<form method="dialog" class="dlg__in">
      <h2>${isNew ? 'Новый цвет' : 'Цвет ' + esc(c.code)}</h2>
      <div class="grid">${field('Код (артикул) *', 'code', e.code, { ph: 'GC39' })}
        <label class="f"><span>Серия</span><select name="series">${S.series.map(s => `<option value="${s.id}" ${s.id === e.series ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>
        ${field('Название', 'name', e.name, { ph: 'Например: Долина света' })}${field('Оттенок (для фильтра)', 'tone', e.tone, { ph: 'Коричневый', attrs: 'list="tones"' })}</div>
      <datalist id="tones">${[...new Set(COLORS.map(x => x.tone).filter(Boolean))].map(t => `<option value="${esc(t)}">`).join('')}</datalist>
      ${field('Описание', 'description', e.description || '', { area: true, rows: 2, hint: 'необязательно; если пусто — описание серии' })}
      <div class="grid">
        <div class="f"><span>Образец листа <small>картинка в каталоге</small></span><div data-sheet></div></div>
        <div class="f"><span>Панель / 3D <small>необязательно</small></span><div data-panel></div></div>
      </div>
      <div class="f"><span>Палитра для примерки на доме <small>из этих оттенков рисуются кирпичи; вес — как часто встречается оттенок</small></span>
        <div class="pal" data-pal></div>
        <div class="row"><button type="button" class="link" data-addc>+ оттенок</button><button type="button" class="btn btn--sm btn--ghost" data-auto>Взять оттенки из образца листа</button></div>
        <canvas class="pal__preview" width="600" height="160" data-prev></canvas>
      </div>
      <div class="f"><span>Фото (интерьер, фасад) <small>первое — главное</small></span><div class="photos" data-photos></div>
        <label class="btn btn--sm btn--ghost">+ Загрузить фото<input type="file" accept="image/*" multiple hidden data-addp></label></div>
      <div class="dlg__foot">${isNew ? '' : '<button type="button" class="link danger" data-del>Удалить цвет</button>'}<span class="grow"></span>
        <button type="button" class="btn btn--ghost" data-cancel>Отмена</button><button type="button" class="btn" data-ok>Готово</button></div>
    </form>`;
    document.body.appendChild(dlg);
    const ser = () => S.series.find(s => s.id === e.series) || S.series[0];
    function preview() {
      const cv = $('[data-prev]', dlg); if (!window.BricksMini) return;
      window.BricksMini(cv, e.palette, ser());
    }
    function drawPal() {
      const box = $('[data-pal]', dlg);
      box.innerHTML = e.palette.map((p, i) => `<span class="pal__i"><input type="color" value="${esc(p.c)}" data-i="${i}"><input type="number" step="0.05" min="0" value="${p.w}" data-w="${i}" title="Вес"><button type="button" class="link danger" data-x="${i}">×</button></span>`).join('');
      $$('[data-i]', box).forEach(inp => inp.addEventListener('input', () => { e.palette[+inp.dataset.i].c = inp.value; preview(); }));
      $$('[data-w]', box).forEach(inp => inp.addEventListener('input', () => { e.palette[+inp.dataset.w].w = parseFloat(inp.value) || 0.01; preview(); }));
      $$('[data-x]', box).forEach(b => b.addEventListener('click', () => { e.palette.splice(+b.dataset.x, 1); drawPal(); }));
      preview();
    }
    function drawPhotos() {
      const box = $('[data-photos]', dlg);
      box.innerHTML = e.photos.map((p, i) => `<span class="ph"><img src="${esc(img(p))}" alt=""><button type="button" data-l="${i}" title="Левее">←</button><button type="button" data-r="${i}" title="Удалить">×</button></span>`).join('') || '<span class="muted">Фото нет</span>';
      $$('[data-r]', box).forEach(b => b.addEventListener('click', () => { e.photos.splice(+b.dataset.r, 1); drawPhotos(); }));
      $$('[data-l]', box).forEach(b => b.addEventListener('click', () => { const i = +b.dataset.l; if (i) { e.photos.splice(i - 1, 0, e.photos.splice(i, 1)[0]); drawPhotos(); } }));
    }
    imagePicker($('[data-sheet]', dlg), e.sheet, v => e.sheet = v);
    imagePicker($('[data-panel]', dlg), e.panel, v => e.panel = v);
    drawPal(); drawPhotos();
    $$('input[name],select[name],textarea[name]', dlg).forEach(inp => inp.addEventListener('input', () => { e[inp.name] = inp.value; if (inp.name === 'series') preview(); }));
    $('[data-addc]', dlg).addEventListener('click', () => { e.palette.push({ c: e.palette.length ? e.palette[0].c : '#8a5a44', w: 0.2 }); drawPal(); });
    $('[data-auto]', dlg).addEventListener('click', async () => {
      if (!e.sheet) return toast('Сначала загрузите образец листа', true);
      try { e.palette = await extractPalette(img(e.sheet)); drawPal(); toast('Оттенки взяты из образца'); } catch (err) { toast(err.message, true); }
    });
    $('[data-addp]', dlg).addEventListener('change', async ev => {
      for (const f of ev.target.files) { try { e.photos.push(await upload(f)); } catch (err) { toast(err.message, true); } }
      drawPhotos();
    });
    const close = () => { dlg.close(); dlg.remove(); };
    $('[data-cancel]', dlg).addEventListener('click', close);
    const del = $('[data-del]', dlg);
    if (del) del.addEventListener('click', () => { if (!confirm(`Удалить цвет ${c.code}? Он пропадёт с сайта после сохранения.`)) return; COLORS.splice(COLORS.indexOf(c), 1); dirty = true; close(); redraw(); });
    $('[data-ok]', dlg).addEventListener('click', () => {
      if (!e.code.trim()) return toast('Укажите код цвета', true);
      if (!e.palette.length) return toast('Добавьте хотя бы один оттенок в палитру', true);
      if (isNew) COLORS.push(e); else Object.assign(c, e);
      dirty = true; close(); redraw(); toast('Не забудьте нажать «Сохранить»');
    });
    dlg.showModal();
  }

  // мини-превью кладки для палитры
  window.BricksMini = function (cv, palette, ser) {
    const x = cv.getContext('2d'); x.fillStyle = '#d4cfc7'; x.fillRect(0, 0, cv.width, cv.height);
    const k = 0.9, bw = Math.max(20, ser.brick_w * k * 0.5), bh = Math.max(8, ser.brick_h * k * 0.5), j = 3;
    const tot = palette.reduce((s, p) => s + (+p.w || 0), 0) || 1; let seed = 1; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let row = 0, y = 0; y < cv.height; row++, y += bh + j) {
      for (let xx = row % 2 ? -bw / 2 : 0; xx < cv.width; xx += bw + j) {
        let t = r() * tot, col = palette[0] ? palette[0].c : '#888'; for (const p of palette) { t -= +p.w || 0; if (t <= 0) { col = p.c; break; } }
        x.fillStyle = col; x.fillRect(xx, y, bw, bh);
      }
    }
  };

  // ---------- Серии и градиенты ----------
  function series() {
    const list = S.series.map(s => ({ ...s })), grads = S.gradients.map(g => ({ ...g }));
    main.innerHTML = `<div class="head"><h1>Серии и градиенты</h1><button class="btn" id="save">Сохранить</button></div>
      <p class="muted">Площадь листа нужна калькулятору: по ней считается количество листов. Размер кирпича — для примерки на доме.</p>
      <div id="sl"></div>
      <h2>Градиенты (обжиг)</h2><p class="muted">Дополнительные оттенки, которые клиент может добавить к цвету. Каждый — +${esc(S.pricing.gradient_surcharge)} ₽/м² (меняется во вкладке «Цены»).</p>
      <div class="card" id="gl"></div><button class="link" id="addg">+ Добавить градиент</button>`;
    $('#sl').innerHTML = list.map((s, i) => `<div class="card" data-i="${i}"><div class="grid">
      ${field('Название', 'name', s.name)}${field('Размер листа (текст)', 'sheet', s.sheet)}${field('Площадь листа, м²', 'sheet_area', s.sheet_area, { type: 'number', step: '0.01' })}
      ${field('Размер кирпича (текст)', 'brick', s.brick)}${field('Длина кирпича, мм', 'brick_w', s.brick_w, { type: 'number' })}${field('Высота кирпича, мм', 'brick_h', s.brick_h, { type: 'number' })}</div>
      ${field('Описание серии', 'text', s.text, { area: true, rows: 2 })}</div>`).join('');
    $$('#sl .card').forEach(el => $$('[name]', el).forEach(inp => inp.addEventListener('input', () => { list[+el.dataset.i][inp.name] = inp.value; })));
    function drawG() {
      $('#gl').innerHTML = grads.map((g, i) => `<div class="row" data-i="${i}"><input type="color" value="${esc(g.color)}" data-k="color"><input data-k="name" value="${esc(g.name)}"><button class="link danger" data-x>×</button></div>`).join('');
      $$('#gl .row').forEach(r => {
        const g = grads[+r.dataset.i];
        $$('[data-k]', r).forEach(inp => inp.addEventListener('input', () => g[inp.dataset.k] = inp.value));
        $('[data-x]', r).addEventListener('click', () => { grads.splice(+r.dataset.i, 1); dirty = true; drawG(); });
      });
    }
    drawG();
    $('#addg').addEventListener('click', () => { grads.push({ id: '', name: 'Новый', color: '#333333' }); dirty = true; drawG(); });
    $('#save').addEventListener('click', e => save(async () => {
      await api('save_settings', { section: 'series', data: list }); await api('save_settings', { section: 'gradients', data: grads }); await load();
    }, e.target));
  }

  // ---------- Контакты и тексты ----------
  function company() {
    const c = S.company, hero = S.hero;
    const adv = S.advantages.map(x => ({ ...x })), steps = S.steps.map(x => ({ ...x }));
    const ab = S.about || {}, abL = k => (ab[k] || []).map(x => ({ ...x }));
    const facts = abL('facts'), benefits = abL('benefits'), work = abL('work');
    main.innerHTML = `<div class="head"><h1>Контакты и тексты</h1><button class="btn" id="save">Сохранить</button></div>
      <div class="card"><h3>Компания</h3><div class="grid">
        ${field('Название', 'name', c.name)}${field('Подзаголовок', 'tagline', c.tagline)}
        ${field('Телефон', 'phone', c.phone)}${field('Почта', 'email', c.email)}
        ${field('Город', 'city', c.city)}${field('Адрес', 'address', c.address, { ph: 'Склад / шоурум' })}
        ${field('Часы работы', 'hours', c.hours, { ph: 'Пн–Сб 9:00–19:00' })}
        ${field('Канал в Max (ссылка)', 'max_url', c.max_url)}${field('Авито (ссылка)', 'avito_url', c.avito_url)}
        ${field('WhatsApp (ссылка)', 'whatsapp', c.whatsapp, { ph: 'https://wa.me/79...' })}${field('Telegram (ссылка)', 'telegram', c.telegram, { ph: 'https://t.me/...' })}
      </div></div>
      <div class="card"><h3>Первый экран</h3>${field('Заголовок', 'hero_title', hero.title)}${field('Текст', 'hero_text', hero.text, { area: true })}
        <div class="f"><span>Фото</span><div data-hero></div></div></div>
      <div class="card"><h3>Преимущества</h3><div id="adv"></div><button class="link" id="adda">+ Добавить</button></div>
      <div class="card"><h3>Как заказать (шаги)</h3><div id="stp"></div><button class="link" id="adds">+ Добавить</button></div>
      <div class="card"><h3>Страница «О компании»</h3>
        <div class="grid">${field('Год основания', 'ab_founded', ab.founded || '', { ph: 'Например, 2015', hint: 'пусто — не показываем' })}${field('Заголовок', 'ab_title', ab.title || '')}</div>
        ${field('Вступление', 'ab_lead', ab.lead || '', { area: true })}
        ${field('Кто мы', 'ab_story', ab.story || '', { area: true, rows: 8, hint: 'абзацы разделяйте пустой строкой' })}
        ${field('Что такое гибкий кирпич', 'ab_product', ab.product || '', { area: true, rows: 6 })}
        <h4>Цифры под заголовком</h4><div id="abf"></div><button class="link" id="addf">+ Добавить</button>
        <h4>Чем лучше гибкий кирпич</h4><div id="abb"></div><button class="link" id="addb">+ Добавить</button>
        <h4>Как мы работаем</h4><div id="abw"></div><button class="link" id="addw">+ Добавить</button>
      </div>`;
    let heroImg = hero.image;
    imagePicker($('[data-hero]', main), heroImg, v => heroImg = v || hero.image);
    const listEd = (box, arr) => {
      box.innerHTML = arr.map((x, i) => `<div class="grid2" data-i="${i}"><input data-k="title" value="${esc(x.title)}" placeholder="Заголовок"><input data-k="text" value="${esc(x.text)}" placeholder="Текст"><button class="link danger" data-x>×</button></div>`).join('');
      $$('[data-i]', box).forEach(r => {
        $$('[data-k]', r).forEach(inp => inp.addEventListener('input', () => arr[+r.dataset.i][inp.dataset.k] = inp.value));
        $('[data-x]', r).addEventListener('click', () => { arr.splice(+r.dataset.i, 1); dirty = true; listEd(box, arr); });
      });
    };
    listEd($('#adv'), adv); listEd($('#stp'), steps);
    [['#abf', '#addf', facts], ['#abb', '#addb', benefits], ['#abw', '#addw', work]].forEach(([box, btn, arr]) => {
      listEd($(box), arr);
      $(btn).addEventListener('click', () => { arr.push({ title: '', text: '' }); listEd($(box), arr); });
    });
    $('#adda').addEventListener('click', () => { adv.push({ title: '', text: '' }); listEd($('#adv'), adv); });
    $('#adds').addEventListener('click', () => { steps.push({ title: '', text: '' }); listEd($('#stp'), steps); });
    $('#save').addEventListener('click', e => save(async () => {
      const d = {}; ['name', 'tagline', 'phone', 'email', 'city', 'address', 'hours', 'max_url', 'avito_url', 'whatsapp', 'telegram', 'hero_title', 'hero_text'].forEach(k => d[k] = val(main, k));
      d.hero_image = heroImg;
      await api('save_settings', { section: 'company', data: d });
      await api('save_settings', { section: 'texts', data: { advantages: adv, steps } });
      const a = {}; ['founded', 'title', 'lead', 'story', 'product'].forEach(k => a[k] = val(main, 'ab_' + k));
      await api('save_settings', { section: 'about', data: { ...a, facts, benefits, work } });
      await load();
    }, e.target));
  }

  // ---------- Уведомления ----------
  function notify() {
    const n = S.notify;
    main.innerHTML = `<div class="head"><h1>Куда слать заявки</h1><div class="row"><button class="btn btn--ghost" id="test">Отправить проверочное сообщение</button><button class="btn" id="save">Сохранить</button></div></div>
      <p class="muted">Каждая заявка всегда сохраняется во вкладке «Заявки». Дополнительно она может приходить в Max, на почту и в Telegram — заполните то, чем пользуетесь. Сначала «Сохранить», потом «Отправить проверочное сообщение».</p>
      <div class="card"><h3>Max</h3>
        <ol class="howto"><li>В Max откройте <b>@MasterBot</b> и создайте бота (команда «Создать бота») — получите токен.</li>
        <li>Вставьте токен ниже и нажмите «Сохранить».</li>
        <li>Напишите своему боту любое сообщение (или добавьте бота в рабочий чат и напишите там).</li>
        <li>Нажмите «Найти мой ID» и выберите строку — ID подставится сам. Сохраните.</li></ol>
        <div class="grid">${field('Токен бота Max', 'max_token', n.max_token, { type: 'password', attrs: 'autocomplete="off"' })}
        ${field('ID чата (chat_id)', 'max_chat_id', n.max_chat_id, { hint: 'для группового чата' })}${field('или ID пользователя (user_id)', 'max_user_id', n.max_user_id, { hint: 'личные сообщения' })}</div>
        <button class="btn btn--sm btn--ghost" id="maxid">Найти мой ID</button><div id="maxres"></div></div>
      <div class="card"><h3>Почта</h3><div class="grid">
        ${field('Куда присылать заявки', 'email_to', n.email_to, { ph: 'you@yandex.ru', hint: 'можно несколько через запятую' })}
        ${field('SMTP-сервер', 'smtp_host', n.smtp_host, { ph: 'smtp.yandex.ru', hint: 'Яндекс: smtp.yandex.ru · Mail.ru: smtp.mail.ru' })}
        ${field('Порт', 'smtp_port', n.smtp_port, { type: 'number', hint: '465' })}
        ${field('Логин (адрес ящика-отправителя)', 'smtp_user', n.smtp_user, { attrs: 'autocomplete="off"' })}
        ${field('Пароль приложения', 'smtp_pass', n.smtp_pass, { type: 'password', hint: 'создаётся в настройках безопасности почты', attrs: 'autocomplete="new-password"' })}</div>
        <p class="muted small">Если SMTP не заполнен, сайт попробует отправить письмо средствами хостинга — такие письма часто попадают в спам, поэтому лучше указать SMTP.</p></div>
      <div class="card"><h3>Telegram <small class="muted">необязательно</small></h3><div class="grid">
        ${field('Токен бота (от @BotFather)', 'tg_token', n.tg_token, { type: 'password', attrs: 'autocomplete="off"' })}${field('ID чата', 'tg_chat_id', n.tg_chat_id)}</div>
        <button class="btn btn--sm btn--ghost" id="tgid">Найти мой ID</button><div id="tgres"></div></div>
      <div id="testres"></div>`;
    const collect = () => { const d = {}; ['max_token', 'max_chat_id', 'max_user_id', 'email_to', 'smtp_host', 'smtp_port', 'smtp_user', 'smtp_pass', 'tg_token', 'tg_chat_id'].forEach(k => d[k] = val(main, k)); return d; };
    $('#save').addEventListener('click', e => save(async () => { await api('save_settings', { section: 'notify', data: collect() }); await load(); }, e.target));
    const pickList = (box, items, onPick) => {
      box.innerHTML = items.length ? '<p class="muted small">Нажмите на нужную строку:</p>' + items.map((it, i) => `<button class="pick" data-i="${i}">${esc(it.name || '—')} — «${esc((it.text || '').slice(0, 40))}» <small>${esc(JSON.stringify({ chat_id: it.chat_id, user_id: it.user_id }))}</small></button>`).join('')
        : '<p class="err">Сообщений не найдено. Напишите боту что-нибудь и нажмите ещё раз.</p>';
      $$('.pick', box).forEach(b => b.addEventListener('click', () => { onPick(items[+b.dataset.i]); dirty = true; toast('ID подставлен — нажмите «Сохранить»'); }));
    };
    $('#maxid').addEventListener('click', async () => {
      try { const r = await api('max_updates', { token: val(main, 'max_token') }); pickList($('#maxres'), r.items, it => { $('[name=max_chat_id]').value = it.chat_id || ''; $('[name=max_user_id]').value = it.user_id || ''; }); }
      catch (e) { $('#maxres').innerHTML = `<p class="err">${esc(e.message)}</p>`; }
    });
    $('#tgid').addEventListener('click', async () => {
      try { const r = await api('tg_updates', { token: val(main, 'tg_token') }); pickList($('#tgres'), r.items, it => { $('[name=tg_chat_id]').value = it.chat_id; }); }
      catch (e) { $('#tgres').innerHTML = `<p class="err">${esc(e.message)}</p>`; }
    });
    $('#test').addEventListener('click', async e => {
      if (dirty) return toast('Сначала нажмите «Сохранить»', true);
      e.target.disabled = true;
      try {
        const r = (await api('test_notify')).result;
        const label = { email: 'Почта', max: 'Max', telegram: 'Telegram' };
        $('#testres').innerHTML = '<div class="card">' + Object.entries(r).map(([k, v]) => `<p><b>${label[k]}:</b> ${v.skip ? '<span class="muted">не настроено</span>' : v.ok ? '<span class="ok">отправлено ✓</span>' : `<span class="err">ошибка — ${esc(v.error || (v.code + ' ' + (v.body || '')))}</span>`}</p>`).join('') + '</div>';
      } catch (err) { toast(err.message, true); } finally { e.target.disabled = false; }
    });
  }

  // ---------- Пароль ----------
  function account() {
    main.innerHTML = `<div class="head"><h1>Пароль</h1></div><div class="card narrow">
      ${field('Текущий пароль', 'old', '', { type: 'password', attrs: 'autocomplete="current-password"' })}
      ${field('Новый пароль', 'new', '', { type: 'password', hint: 'не короче 8 символов', attrs: 'autocomplete="new-password"' })}
      <button class="btn" id="save">Сменить пароль</button></div>`;
    $('#save').addEventListener('click', e => save(async () => { await api('password', { old: val(main, 'old'), new: val(main, 'new') }); $$('input', main).forEach(i => i.value = ''); }, e.target));
  }

  load().catch(e => { main.innerHTML = `<p class="err">${esc(e.message)}</p>`; });
})();
