(function () {
  'use strict';
  const S = window.SITE, COLORS = window.COLORS;
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = (v, d = 0) => Number(v || 0).toLocaleString('ru-RU', { minimumFractionDigits: d, maximumFractionDigits: d });
  const m2 = v => num(v, v % 1 ? (Math.round(v * 10) === v * 10 ? 1 : 2) : 0);
  const P = S.pricing;
  const SERIES = Object.fromEntries(S.series.map(s => [s.id, s]));
  const BY_ID = Object.fromEntries(COLORS.map(c => [c.id, c]));
  const GRADS = Object.fromEntries(S.gradients.map(g => [g.id, g]));
  const tiers = P.tiers.slice().sort((a, b) => a.from - b.from);
  const colorTitle = c => (SERIES[c.series] ? SERIES[c.series].name + ' ' : '') + c.code + (c.name ? ' «' + c.name + '»' : '');

  function tierFor(area) { let t = null; for (const x of tiers) if (area >= x.from) t = x; return t; }
  function priceOf(t) { return t ? (P.use_promo ? t.promo : t.regular) : null; }
  const minPrice = Math.min(...tiers.map(priceOf));

  /* ---------- шапка ---------- */
  $('.burger').addEventListener('click', () => document.body.classList.toggle('nav-open'));
  $$('#nav a').forEach(a => a.addEventListener('click', () => document.body.classList.remove('nav-open')));

  /* ---------- акции: прокрутка, если их несколько ---------- */
  const track = $('#promos');
  if (track && track.children.length > 1) {
    const dots = $('#promoDots');
    const n = track.children.length; let i = 0, timer;
    dots.innerHTML = Array.from({ length: n }, (_, k) => `<button aria-label="Акция ${k + 1}"></button>`).join('');
    const go = k => { i = (k + n) % n; track.scrollTo({ left: track.children[i].offsetLeft - track.offsetLeft, behavior: 'smooth' }); $$('button', dots).forEach((b, j) => b.classList.toggle('is-on', j === i)); };
    $$('button', dots).forEach((b, k) => b.addEventListener('click', () => { go(k); clearInterval(timer); }));
    go(0); timer = setInterval(() => go(i + 1), 6000);
    track.addEventListener('pointerdown', () => clearInterval(timer));
  }

  /* ---------- примерка ---------- */
  const viz = { series: COLORS[0] ? COLORS[0].series : 'klinker', color: null, grads: [], mortar: '#d9d4cc', scene: 'house' };
  const canvas = $('#vizCanvas');
  viz.color = (COLORS.find(c => c.series === viz.series) || COLORS[0] || {}).id;

  function renderSeriesSeg(el, current, onPick, withAll) {
    const items = (withAll ? [{ id: '', name: 'Все' }] : []).concat(S.series.filter(s => COLORS.some(c => c.series === s.id)));
    el.innerHTML = items.map(s => `<button data-id="${esc(s.id)}" class="${s.id === current ? 'is-on' : ''}">${esc(s.name)}</button>`).join('');
    $$('button', el).forEach(b => b.addEventListener('click', () => onPick(b.dataset.id)));
  }
  function swatchStyle(c) {
    const p = (c.palette || []).slice(0, 4).map(x => x.c);
    if (!p.length) return 'background:#999';
    return `background:linear-gradient(135deg,${p.map((x, i) => `${x} ${i * 100 / p.length}% ${(i + 1) * 100 / p.length}%`).join(',')})`;
  }
  function renderViz() {
    renderSeriesSeg($('#vizSeries'), viz.series, id => {
      viz.series = id; const first = COLORS.find(c => c.series === id); if (first) viz.color = first.id; renderViz();
    });
    const list = COLORS.filter(c => c.series === viz.series);
    $('#vizSwatches').innerHTML = list.map(c => `<button class="sw${c.id === viz.color ? ' is-on' : ''}" data-id="${c.id}" title="${esc(colorTitle(c))}" style="${swatchStyle(c)}"><span>${esc(c.code)}</span></button>`).join('');
    $$('#vizSwatches .sw').forEach(b => b.addEventListener('click', () => { viz.color = b.dataset.id; renderViz(); }));
    $('#vizGrad').innerHTML = S.gradients.map(g => `<button class="chip${viz.grads.includes(g.id) ? ' is-on' : ''}" data-id="${g.id}"><i style="background:${esc(g.color)}"></i>${esc(g.name)}</button>`).join('');
    $$('#vizGrad .chip').forEach(b => b.addEventListener('click', () => {
      const id = b.dataset.id; viz.grads = viz.grads.includes(id) ? viz.grads.filter(x => x !== id) : viz.grads.concat(id); renderViz();
    }));
    const c = BY_ID[viz.color];
    $('#vizColorName').textContent = c ? colorTitle(c) : '';
    renderVizPrice();
    $('#vizLabel').textContent = c ? colorTitle(c) + (viz.grads.length ? ' + ' + viz.grads.map(g => GRADS[g].name.toLowerCase()).join(', ') : '') + ' · оттенок на экране примерный' : '';
    draw();
  }
  let raf;
  const matOf = c => ({ palette: c.palette, series: SERIES[c.series], mortar: viz.mortar, grads: viz.grads.map(g => GRADS[g]) });
  function draw() {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      const c = BY_ID[viz.color]; if (!c) return;
      const use3d = viz.scene === 'house' && h3d;
      $('#house3d').hidden = !(viz.scene === 'house' && !no3d);
      canvas.hidden = !!(use3d || (viz.scene === 'house' && !no3d));
      $('#vizViews').hidden = $('#vizHint').hidden = !use3d;
      if (!use3d) $('#opBar').hidden = true;
      if (use3d) h3d.setMaterial(matOf(c));
      else if (viz.scene === 'wall' || no3d) Bricks.render(canvas, viz.scene, matOf(c));
    });
  }
  $$('[data-scene]').forEach(b => b.addEventListener('click', () => {
    viz.scene = b.dataset.scene; $$('[data-scene]').forEach(x => x.classList.toggle('is-on', x === b)); draw();
  }));

  /* ---------- 3D-конструктор дома ---------- */
  const HM = window.HouseModel;
  const house = HM.create();
  const WALL_NAME = Object.fromEntries(HM.WALLS.map(w => [w.id, w.name]));
  let h3d = null, no3d = false, opWall = 'front', selId = null;

  function load3d() {
    if (h3d || no3d || load3d.busy) return; load3d.busy = true;
    const fail = () => { no3d = true; $('#house3dLoading').remove(); $('[data-scene="house"]').textContent = 'Дом'; draw(); };
    const start = () => {
      if (!window.House3D || !House3D.supported()) return fail();
      try {
        h3d = House3D.mount($('#house3d'), {
          onSelect: id => selectOp(id, true),
          onChange: (op, live) => { renderOpBar(); if (!live) { renderOpList(); houseChanged(false); } },
        });
        h3d.setHouse(house);
        $('#house3dLoading').remove();
        draw();
      } catch (e) { console.error(e); fail(); }
    };
    if (window.House3D) return start();
    const sc = document.createElement('script'); sc.src = window.HOUSE3D_SRC; sc.async = true;
    sc.onload = start; sc.onerror = fail; document.head.appendChild(sc);
  }
  new IntersectionObserver((es, ob) => { if (es.some(e => e.isIntersecting)) { ob.disconnect(); load3d(); } }, { rootMargin: '600px' }).observe($('#try'));

  // вкладки панели
  $$('#vizPanes button').forEach(b => b.addEventListener('click', () => {
    $$('#vizPanes button').forEach(x => x.classList.toggle('is-on', x === b));
    $$('.viz__pane').forEach(p => { p.hidden = p.dataset.pane !== b.dataset.pane; });
  }));
  $$('#vizViews [data-view]').forEach(b => b.addEventListener('click', () => h3d && h3d.view(b.dataset.view)));

  // размеры: одни и те же поля в конструкторе и в калькуляторе
  const DIM_LIMITS = { L: [3, 40], W: [3, 30], H: [2, 12], roofH: [0, 8] };
  const CALC_FIELD = { L: '#hL', W: '#hW', H: '#hH', roofH: '#hGH', gables: '#hGables' };
  function writeDims(except) {
    for (const k of Object.keys(CALC_FIELD)) {
      for (const el of [$(`[data-dim="${k}"]`), $(CALC_FIELD[k])]) {
        if (!el || el === except) continue;
        if (el.type === 'checkbox') el.checked = !!house[k]; else el.value = house[k];
      }
    }
  }
  function setDim(k, raw, srcEl) {
    if (k === 'gables') house.gables = !!raw;
    else {
      const v = parseFloat(String(raw).replace(',', '.'));
      if (!isFinite(v)) return;
      const [a, b] = DIM_LIMITS[k]; if (v < a || v > b) return; // ждём, пока человек допечатает
      house[k] = v;
    }
    const removed = HM.reflow(house);
    writeDims(srcEl);
    if (removed.length) toast(`Не поместилось и убрано: ${removed.map(o => HM.TYPES[o.type].name.toLowerCase()).join(', ')}`);
    if (selId && !house.openings.some(o => o.id === selId)) selId = null;
    houseChanged(true);
  }
  function bindDim(el, k) {
    el.addEventListener(el.type === 'checkbox' ? 'change' : 'input', () => setDim(k, el.type === 'checkbox' ? el.checked : el.value, el));
    if (el.type !== 'checkbox') el.addEventListener('change', () => { writeDims(); }); // при уходе из поля — показать итоговое значение
  }
  Object.keys(CALC_FIELD).forEach(k => { bindDim($(`[data-dim="${k}"]`), k); bindDim($(CALC_FIELD[k]), k); });

  let rebuildRaf;
  function houseChanged(rebuild3d, keepList) {
    if (h3d && rebuild3d) { cancelAnimationFrame(rebuildRaf); rebuildRaf = requestAnimationFrame(() => { h3d.setHouse(house); if (selId) h3d.select(selId); }); }
    renderOpWalls(); if (!keepList) renderOpList(); renderOpBar();
    syncAreas(); updateFirstArea(); renderResult(); renderOpenSummary(); renderVizPrice();
  }

  // окна и двери
  function renderOpWalls() {
    $('#opWalls').innerHTML = HM.WALLS.map(w => { const n = house.openings.filter(o => o.wall === w.id).length; return `<button data-wall="${w.id}" class="${w.id === opWall ? 'is-on' : ''}">${w.name}${n ? ` <small>${n}</small>` : ''}</button>`; }).join('');
    $$('#opWalls button').forEach(b => b.addEventListener('click', () => { opWall = b.dataset.wall; renderOpWalls(); renderOpList(); if (h3d) h3d.view(opWall); }));
    const a = HM.areas(house);
    $('#opTotal').textContent = house.openings.length ? `${HM.summary(house)} · ${m2(Math.round(a.open * 10) / 10)} м²` : '';
  }
  $('#opAdd').innerHTML = Object.entries(HM.TYPES).map(([k, t]) => `<button class="chip" data-add="${k}">+ ${k === 'panoramic' ? 'Панорамное' : t.name}</button>`).join('');
  $$('#opAdd [data-add]').forEach(b => b.addEventListener('click', () => {
    const op = HM.add(house, opWall, b.dataset.add);
    if (!op) { toast(`На стене «${WALL_NAME[opWall]}» нет места — уменьшите проёмы или увеличьте дом`); return; }
    selId = op.id; houseChanged(true); if (h3d) h3d.view(opWall);
  }));
  function renderOpList() {
    const list = house.openings.filter(o => o.wall === opWall);
    const box = $('#opList');
    if (!list.length) { box.innerHTML = `<p class="muted small">На этой стене нет окон и дверей. Добавьте кнопками выше.</p>`; return; }
    box.innerHTML = list.map((o, i) => `<div class="op${o.id === selId ? ' is-on' : ''}" data-id="${o.id}">
      <button class="op__name" data-pick>${esc(HM.TYPES[o.type].name)} ${list.filter(x => x.type === o.type).length > 1 ? list.filter(x => x.type === o.type).indexOf(o) + 1 : ''}</button>
      <label class="op__size"><input type="number" inputmode="decimal" step="0.1" min="0.4" value="${o.w}" data-s="w" aria-label="Ширина, м"><span>×</span><input type="number" inputmode="decimal" step="0.1" min="0.4" value="${o.h}" data-s="h" aria-label="Высота, м"><span>м</span></label>
      <button class="op__del" data-del aria-label="Убрать">Убрать</button>
    </div>`).join('');
    $$('.op', box).forEach(row => {
      const op = house.openings.find(o => o.id === row.dataset.id);
      $('[data-pick]', row).addEventListener('click', () => selectOp(op.id === selId ? null : op.id));
      $$('[data-s]', row).forEach(inp => {
        // список не перерисовываем, пока человек в поле: иначе стрелки и ввод «теряются»
        inp.addEventListener('focus', () => { if (selId !== op.id) selectOp(op.id, false, true); });
        inp.addEventListener('input', () => {
          const v = parseFloat(inp.value.replace(',', '.'));
          if (isFinite(v) && v >= 0.4) resizeOp(op, inp.dataset.s, v, true);
        });
        inp.addEventListener('change', () => {
          const v = parseFloat(inp.value.replace(',', '.'));
          if (isFinite(v)) resizeOp(op, inp.dataset.s, v, true);
          inp.value = op[inp.dataset.s]; // показать итоговый размер (с учётом ограничений стены)
        });
      });
      $('[data-del]', row).addEventListener('click', () => removeOp(op.id));
    });
  }
  function resizeOp(op, key, v, keepList) {
    const old = { ...op };
    const t = HM.fit(house, { ...op, [key]: v });
    if (key === 'w') t.x = HM.fit(house, { ...t, x: old.x + (old.w - t.w) / 2 }).x; // растём от центра
    Object.assign(op, t);
    if (!HM.valid(house, op)) {
      const spot = (() => { const others = house.openings; house.openings = others.filter(o => o.id !== op.id); const r = HM.valid(house, op) ? op : null; house.openings = others; return r; })();
      Object.assign(op, old);
      toast(spot ? 'Не помещается рядом с соседним проёмом — сдвиньте его' : 'Слишком большой проём для этой стены');
    }
    houseChanged(true, keepList);
  }
  function removeOp(id) {
    house.openings = house.openings.filter(o => o.id !== id);
    if (selId === id) selId = null;
    houseChanged(true);
  }
  function selectOp(id, fromScene, keepList) {
    selId = id;
    const op = house.openings.find(o => o.id === id);
    if (op && op.wall !== opWall) { opWall = op.wall; renderOpWalls(); keepList = false; }
    if (op && fromScene) { $('#vizPanes [data-pane="house"]').click(); }
    if (h3d && !fromScene) h3d.select(id);
    if (keepList) $$('#opList .op').forEach(r => r.classList.toggle('is-on', r.dataset.id === id)); else renderOpList();
    renderOpBar();
  }
  function renderOpBar() {
    const bar = $('#opBar'); const op = house.openings.find(o => o.id === selId);
    if (!op || !h3d || viz.scene !== 'house') { bar.hidden = true; return; }
    bar.hidden = false;
    bar.innerHTML = `<b>${esc(HM.TYPES[op.type].name)}</b><span>${m2(op.w)} × ${m2(op.h)} м · ${esc(WALL_NAME[op.wall].toLowerCase())}</span><button data-bdel>Удалить</button><button data-bclose aria-label="Снять выделение">✕</button>`;
    $('[data-bdel]', bar).addEventListener('click', () => removeOp(op.id));
    $('[data-bclose]', bar).addEventListener('click', () => { selectOp(null); });
  }
  function renderVizPrice() {
    const c = BY_ID[viz.color]; if (!c) return;
    const extra = viz.grads.length * P.gradient_surcharge;
    const area = houseNetWithWaste();
    const t = tierFor(area); const price = t ? priceOf(t) + extra : null;
    $('#vizPrice').innerHTML = price ? `<span>Ваш дом: <b>${m2(area)} м²</b> с запасом ${hIn('#hWaste')}%</span><span>≈ <b>${num(Math.round(price * area))} ₽</b> · ${num(price)} ₽/м²</span>`
      : `<span>от <b>${num(minPrice + extra)} ₽/м²</b> при большом объёме</span>`;
  }

  let toastT;
  function toast(text) {
    let t = $('#toast'); if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.textContent = text; t.classList.add('is-on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('is-on'), 3200);
  }
  $$('#vizMortar .chip').forEach(b => b.addEventListener('click', () => {
    viz.mortar = b.dataset.mortar; $$('#vizMortar .chip').forEach(x => x.classList.toggle('is-on', x === b)); draw();
  }));
  $('#vizToCalc').addEventListener('click', () => { calc.positions[0].color = viz.color; calc.positions[0].gradients = viz.grads.slice(); if (calc.mode !== 'house') $('#calcMode [data-mode=house]').click(); renderCalc(); });
  $('#vizDetails').addEventListener('click', () => openColor(viz.color));
  function tryOn(id) {
    const c = BY_ID[id]; if (!c) return;
    viz.series = c.series; viz.color = id; renderViz();
    $('#try').scrollIntoView({ behavior: 'smooth' });
  }

  /* ---------- калькулятор ---------- */
  const calc = { mode: 'house', positions: [{ color: viz.color, area: 0, gradients: [] }] };
  const hIn = id => Math.max(0, parseFloat(String($(id).value).replace(',', '.')) || 0);
  $('#hWaste').value = P.waste_percent;
  const r1 = v => Math.round(v * 10) / 10;
  function houseNetWithWaste() { return r1(HM.areas(house).net * (1 + hIn('#hWaste') / 100)); }
  function houseArea() {
    const a = HM.areas(house), waste = hIn('#hWaste');
    const total = houseNetWithWaste();
    $('#hWasteV').textContent = waste + '%';
    $('#calcFormula').innerHTML = `Стены 2×(${m2(house.L)}+${m2(house.W)})×${m2(house.H)} = ${m2(r1(a.walls))} м²` + (a.gables ? ` + фронтоны ${m2(r1(a.gables))} м²` : '') + (a.open ? ` − окна и двери ${m2(r1(a.open))} м²` : '') + (waste ? ` + запас ${waste}%` : '') + ` = <b>${m2(total)} м²</b>`;
    return total;
  }
  function renderOpenSummary() {
    const el = $('#calcOpenings'); if (!el) return;
    el.innerHTML = house.openings.length
      ? `<span>Окна и двери с 3D-дома: <b>${esc(HM.summary(house))}</b> — ${m2(r1(HM.areas(house).open))} м²</span><a href="#try" data-goto-3d>Изменить на 3D-доме</a>`
      : `<span>Окна и двери не заданы — фасад считается целиком.</span><a href="#try" data-goto-3d>Добавить на 3D-доме</a>`;
    $('[data-goto-3d]', el).addEventListener('click', () => $('#vizPanes [data-pane="house"]').click());
  }
  function syncAreas() {
    if (calc.mode !== 'house') return;
    const total = houseArea();
    const others = calc.positions.slice(1).reduce((s, p) => s + (p.area || 0), 0);
    calc.positions[0].area = Math.max(0, Math.round((total - others) * 10) / 10);
  }
  function colorOptions(sel) {
    return S.series.map(s => `<optgroup label="${esc(s.name)}">` + COLORS.filter(c => c.series === s.id).map(c => `<option value="${c.id}"${c.id === sel ? ' selected' : ''}>${esc(c.code + (c.name ? ' — ' + c.name : '') + (c.tone ? ' · ' + c.tone.toLowerCase() : ''))}</option>`).join('') + '</optgroup>').join('');
  }
  function compute() {
    const total = calc.positions.reduce((s, p) => s + (p.area || 0), 0);
    const lines = calc.positions.map(p => {
      const c = BY_ID[p.color]; const ser = c && SERIES[c.series];
      const basis = P.tier_by === 'total' ? total : p.area;
      const t = tierFor(basis); const extra = p.gradients.length * P.gradient_surcharge;
      const price = t ? priceOf(t) + extra : null, regular = t ? t.regular + extra : null;
      return { p, c, ser, price, regular, sheets: ser && ser.sheet_area ? Math.ceil(p.area / ser.sheet_area - 1e-9) : 0, cost: price ? Math.round(price * p.area) : 0, costReg: regular ? Math.round(regular * p.area) : 0, below: p.area > 0 && p.area < P.min_m2 };
    });
    const sum = lines.reduce((s, l) => s + l.cost, 0), sumReg = lines.reduce((s, l) => s + l.costReg, 0);
    const basis = P.tier_by === 'total' ? total : Math.max(0, ...calc.positions.map(p => p.area || 0));
    const next = tiers.find(t => t.from > basis);
    return { total, lines, sum, sumReg, next, basis };
  }
  function renderCalc() {
    syncAreas();
    const box = $('#calcPositions');
    box.innerHTML = calc.positions.map((p, i) => {
      const c = BY_ID[p.color];
      const auto = calc.mode === 'house' && i === 0;
      return `<div class="pos" data-i="${i}">
        ${calc.positions.length > 1 ? `<div class="pos__head"><span>Цвет ${i + 1}</span>${i > 0 ? '<button class="pos__del" data-del>Убрать</button>' : ''}</div>` : ''}
        <span class="pos__sw" style="${c ? swatchStyle(c) : ''}"></span>
        <label class="input pos__color"><span>Цвет</span><select data-f="color">${colorOptions(p.color)}</select></label>
        <label class="input pos__area"><span>${auto ? 'Площадь (остаток)' : 'Площадь, м²'}</span><input type="number" inputmode="decimal" min="0" step="0.1" data-f="area" value="${p.area || ''}" ${auto ? 'readonly' : ''} placeholder="0"></label>
        <div class="pos__grads">${S.gradients.map(g => `<button class="chip chip--xs${p.gradients.includes(g.id) ? ' is-on' : ''}" data-g="${g.id}" title="+${P.gradient_surcharge} ₽/м²"><i style="background:${esc(g.color)}"></i>${esc(g.name)}</button>`).join('')}</div>
      </div>`;
    }).join('');
    $$('.pos', box).forEach(row => {
      const p = calc.positions[+row.dataset.i];
      $('select', row).addEventListener('change', e => { p.color = e.target.value; renderCalc(); });
      const a = $('[data-f=area]', row);
      a.addEventListener('input', () => { p.area = Math.max(0, parseFloat(a.value.replace(',', '.')) || 0); syncAreas(); updateFirstArea(); renderResult(); });
      $$('[data-g]', row).forEach(b => b.addEventListener('click', () => { const g = b.dataset.g; p.gradients = p.gradients.includes(g) ? p.gradients.filter(x => x !== g) : p.gradients.concat(g); renderCalc(); }));
      const d = $('[data-del]', row); if (d) d.addEventListener('click', () => { calc.positions.splice(+row.dataset.i, 1); renderCalc(); });
    });
    renderResult();
  }
  function updateFirstArea() { const f = $('#calcPositions .pos[data-i="0"] [data-f=area]'); if (f && calc.mode === 'house') f.value = calc.positions[0].area || ''; }
  function renderResult() {
    const r = compute();
    const el = $('#calcResult');
    if (!r.total) { el.innerHTML = '<p class="muted">Введите размеры дома или площадь — здесь появится расчёт.</p>'; return; }
    const rows = r.lines.map(l => `<li><div><b>${esc(l.c ? colorTitle(l.c) : '—')}</b>${l.p.gradients.length ? `<small>+ ${esc(l.p.gradients.map(g => GRADS[g].name.toLowerCase()).join(', '))}</small>` : ''}
      <small>${m2(l.p.area)} м²${l.sheets ? ` · ${l.sheets} лист. ${esc(l.ser.sheet)}` : ''}${l.price ? ` · ${num(l.price)} ₽/м²` : ''}</small>
      ${l.below ? `<small class="warn">Минимальный заказ — ${m2(P.min_m2)} м² одного цвета</small>` : ''}</div><span>${l.cost ? num(l.cost) + ' ₽' : '—'}</span></li>`).join('');
    const save = r.sumReg - r.sum;
    el.innerHTML = `
      <div class="res__total"><span>Площадь</span><b>${m2(r.total)} м²</b></div>
      <ul class="res__lines">${rows}</ul>
      <div class="res__sum"><span>Итого</span><b>${num(r.sum)} ₽</b></div>
      ${P.use_promo && save > 0 ? `<p class="res__save">Экономия по акции: <b>${num(save)} ₽</b> <s>${num(r.sumReg)} ₽</s></p>` : ''}
      ${r.next ? `<p class="res__next">Ещё ${m2(Math.round((r.next.from - r.basis) * 10) / 10)} м² — и цена станет <b>${num(priceOf(r.next))} ₽/м²</b></p>` : ''}
      <button class="btn btn--block" id="calcSend">Отправить расчёт и получить консультацию</button>
      <p class="muted small">Расчёт предварительный: точный объём и доставку уточним по телефону.</p>`;
    $('#calcSend').addEventListener('click', () => openLead('Расчёт из калькулятора', true));
  }
  $$('#calcMode button').forEach(b => b.addEventListener('click', () => {
    calc.mode = b.dataset.mode; $$('#calcMode button').forEach(x => x.classList.toggle('is-on', x === b));
    $('#calcHouse').hidden = calc.mode !== 'house';
    if (calc.mode === 'area' && !calc.positions[0].area) calc.positions[0].area = 0;
    renderCalc();
  }));
  $('#hWaste').addEventListener('input', () => { syncAreas(); updateFirstArea(); renderResult(); renderVizPrice(); });
  $('#addPosition').addEventListener('click', () => {
    const used = calc.positions.map(p => p.color);
    const c = COLORS.find(x => !used.includes(x.id) && x.series === (BY_ID[calc.positions[0].color] || {}).series) || COLORS[0];
    calc.positions.push({ color: c.id, area: calc.mode === 'house' ? 0 : P.min_m2, gradients: [] }); renderCalc();
  });

  /* ---------- каталог ---------- */
  const cat = { series: '', tone: '', limit: 24 };
  function renderCatalog() {
    renderSeriesSeg($('#catSeries'), cat.series, id => { cat.series = id; cat.tone = ''; cat.limit = 24; renderCatalog(); }, true);
    const inSeries = COLORS.filter(c => !cat.series || c.series === cat.series);
    const tones = [...new Set(inSeries.map(c => c.tone).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ru'));
    $('#catTone').innerHTML = ['', ...tones].map(t => `<button class="chip${t === cat.tone ? ' is-on' : ''}" data-t="${esc(t)}">${t ? esc(t) : 'Все оттенки'}</button>`).join('');
    $$('#catTone .chip').forEach(b => b.addEventListener('click', () => { cat.tone = b.dataset.t; cat.limit = 24; renderCatalog(); }));
    const list = inSeries.filter(c => !cat.tone || c.tone === cat.tone);
    $('#catGrid').innerHTML = list.slice(0, cat.limit).map(c => `
      <button class="card-c" data-id="${c.id}">
        <span class="card-c__img"><img src="${esc(c.sheet || c.panel || (c.photos || [])[0] || '')}" alt="${esc(colorTitle(c))}" loading="lazy"></span>
        ${c.badge ? `<span class="card-c__badge">${esc(c.badge)}</span>` : ''}
        <span class="card-c__meta"><b>${esc(c.code)}</b>${c.name ? ' ' + esc(c.name) : ''}<small>${esc(SERIES[c.series] ? SERIES[c.series].name : '')}${c.tone ? ' · ' + esc(c.tone.toLowerCase()) : ''}</small></span>
        <span class="card-c__price">от ${num(minPrice)} ₽/м²</span>
      </button>`).join('') || '<p class="muted">Нет цветов с такими параметрами.</p>';
    $$('#catGrid .card-c').forEach(b => b.addEventListener('click', () => openColor(b.dataset.id)));
    const more = $('#catMore'); more.hidden = list.length <= cat.limit;
    more.textContent = `Показать ещё (${list.length - cat.limit})`;
  }
  $('#catMore').addEventListener('click', () => { cat.limit += 24; renderCatalog(); });

  /* ---------- карточка цвета ---------- */
  const colorModal = $('#colorModal');
  function openColor(id) {
    const c = BY_ID[id]; if (!c) return;
    const ser = SERIES[c.series] || {};
    const imgs = (c.photos || []).concat(c.sheet ? [c.sheet] : []).concat(c.panel ? [c.panel] : []);
    $('#colorModalBody').innerHTML = `
      <div class="cm">
        <div class="cm__gallery">
          <div class="cm__main"><img id="cmMain" src="${esc(imgs[0] || '')}" alt="${esc(colorTitle(c))}"></div>
          <div class="cm__thumbs">${imgs.map((src, i) => `<button class="${i ? '' : 'is-on'}" data-src="${esc(src)}"><img src="${esc(src)}" alt="" loading="lazy"></button>`).join('')}</div>
        </div>
        <div class="cm__info">
          <p class="muted">${esc(ser.name || '')}${c.tone ? ' · ' + esc(c.tone.toLowerCase()) : ''}</p>
          <h3>${esc(c.code)}${c.name ? ' «' + esc(c.name) + '»' : ''}</h3>
          <div class="cm__pal">${(c.palette || []).map(p => `<i style="background:${esc(p.c)}"></i>`).join('')}</div>
          ${c.description ? `<p>${esc(c.description)}</p>` : (ser.text ? `<p>${esc(ser.text)}</p>` : '')}
          <table class="specs">
            <tr><td>Размер листа</td><td>${esc(ser.sheet || '—')}</td></tr>
            <tr><td>Площадь листа</td><td>${ser.sheet_area ? num(ser.sheet_area, 2) + ' м²' : '—'}</td></tr>
            <tr><td>Размер кирпича</td><td>${esc(ser.brick || '—')}</td></tr>
            <tr><td>Цена</td><td>${num(priceOf(tiers[0]))} → ${num(minPrice)} ₽/м² <small>от объёма</small></td></tr>
            <tr><td>Мин. заказ</td><td>${m2(P.min_m2)} м² одного цвета</td></tr>
          </table>
          <div class="cm__actions">
            <button class="btn" data-a="try">Примерить на доме</button>
            <button class="btn btn--ghost" data-a="calc">Рассчитать</button>
            <button class="link-btn" data-a="lead">Заявка на этот цвет</button>
          </div>
        </div>
      </div>`;
    $$('.cm__thumbs button', colorModal).forEach(b => b.addEventListener('click', () => {
      $('#cmMain').src = b.dataset.src; $$('.cm__thumbs button', colorModal).forEach(x => x.classList.toggle('is-on', x === b));
    }));
    $('[data-a=try]', colorModal).addEventListener('click', () => { colorModal.close(); tryOn(id); });
    $('[data-a=calc]', colorModal).addEventListener('click', () => {
      colorModal.close(); calc.positions[0].color = id; renderCalc(); $('#calc').scrollIntoView({ behavior: 'smooth' });
    });
    $('[data-a=lead]', colorModal).addEventListener('click', () => { colorModal.close(); openLead('Заявка на цвет ' + c.code, false, id); });
    colorModal.showModal();
  }

  /* ---------- цены ---------- */
  function renderPrices() {
    $('#priceTable').innerHTML = tiers.map((t, i) => {
      const to = tiers[i + 1] ? tiers[i + 1].from : null;
      const range = to ? `${m2(t.from)}–${m2(to - (to % 1 ? 0.1 : 1))} м²` : `от ${m2(t.from)} м²`;
      const sa = SERIES.klinker ? SERIES.klinker.sheet_area : null;
      return `<div class="price${i === tiers.length - 1 ? ' price--best' : ''}">
        <span class="price__range">${range}</span>
        <b class="price__val">${num(priceOf(t))} ₽<small>/м²</small></b>
        ${P.use_promo && t.regular > t.promo ? `<s>${num(t.regular)} ₽</s>` : ''}
      </div>`;
    }).join('');
  }
  function renderSeriesCards() {
    $('#seriesCards').innerHTML = S.series.map(s => {
      const ex = COLORS.find(c => c.series === s.id);
      return `<article class="ser"><img src="${esc(ex ? (ex.panel || ex.sheet) : '')}" alt="" loading="lazy"><div><h3>${esc(s.name)}</h3><p>${esc(s.text || '')}</p>
        <p class="muted small">Лист ${esc(s.sheet)} · ${num(s.sheet_area, 2)} м² · кирпич ${esc(s.brick)} · ${COLORS.filter(c => c.series === s.id).length} цветов</p>
        <button class="link-btn" data-s="${s.id}">Смотреть цвета →</button></div></article>`;
    }).join('');
    $$('#seriesCards [data-s]').forEach(b => b.addEventListener('click', () => { cat.series = b.dataset.s; cat.tone = ''; renderCatalog(); $('#catalog').scrollIntoView({ behavior: 'smooth' }); }));
  }

  /* ---------- заявки ---------- */
  const leadModal = $('#leadModal');
  let leadCtx = null;
  function openLead(source, withCalc, colorId) {
    leadCtx = { source, withCalc, colorId };
    $('#leadTitle').textContent = withCalc ? 'Отправить расчёт' : (colorId ? 'Заявка на цвет ' + BY_ID[colorId].code : 'Обратный звонок');
    let sum = '';
    if (withCalc) {
      const r = compute();
      sum = `<ul>${r.lines.filter(l => l.p.area > 0).map(l => `<li>${esc(l.c ? colorTitle(l.c) : '')} — ${m2(l.p.area)} м²${l.p.gradients.length ? ' + градиент' : ''}</li>`).join('')}</ul><b>Итого ${m2(r.total)} м² · ${num(r.sum)} ₽</b>`;
    } else if (colorId) sum = esc(colorTitle(BY_ID[colorId]));
    $('#leadSummary').innerHTML = sum; $('#leadSummary').hidden = !sum;
    $('.form__msg', leadModal).textContent = ''; $('.form__msg', leadModal).className = 'form__msg';
    $('#leadForm').hidden = false;
    leadModal.showModal();
    setTimeout(() => $('[name=phone]', leadModal).focus(), 50);
  }
  $$('[data-open-lead]').forEach(b => b.addEventListener('click', () => openLead(b.dataset.openLead, false)));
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
      if (leadCtx.withCalc) {
        body.positions = calc.positions.filter(p => p.area > 0).map(p => ({ color: p.color, area: p.area, gradients: p.gradients }));
        if (calc.mode === 'house') body.house = { length: house.L, width: house.W, height: house.H, gables: house.gables, gable_h: house.roofH, waste: hIn('#hWaste'), windows: house.openings.filter(o => o.type === 'window' || o.type === 'panoramic').length, doors: house.openings.filter(o => o.type === 'door' || o.type === 'gate').length, openings: house.openings.map(o => ({ wall: o.wall, type: o.type, w: o.w, h: o.h })) };
      } else if (leadCtx.colorId) body.positions = [{ color: leadCtx.colorId, area: 0 }], body.comment = ('Интересует цвет ' + BY_ID[leadCtx.colorId].code + '. ' + (body.comment || '')).trim();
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
    do { prev = t; t = t.replace(reShort, '$1$2 '); } while (t !== prev); // «и в доме» — подряд несколько коротких
    return t
      .replace(/ +([—–])/g, ' $1')                         // тире не начинает строку
      .replace(/(\d) +(?=[^\s\d+−-])/g, '$1 ')              // 720 ₽, 3,5 м², 10 м
      .replace(/(№|от|до) +(?=\d)/gi, '$1 ');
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

  /* ---------- старт ---------- */
  writeDims();
  renderViz(); renderCalc(); houseChanged(false); renderCatalog(); renderPrices(); renderSeriesCards();
})();
