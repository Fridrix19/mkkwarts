(function () {
  'use strict';
  const S = window.SITE, COLORS = window.COLORS;
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = (v, d = 0) => Number(v || 0).toLocaleString('ru-RU', { minimumFractionDigits: d, maximumFractionDigits: d });
  const m2 = v => num(v, v % 1 ? (Math.round(v * 10) === v * 10 ? 1 : 2) : 0);
  const P = S.pricing;
  const CFG = S.calc || {};
  const BIN = (attr, name = 'Удалить') => `<button type="button" class="ico ico--bin" ${attr} aria-label="${name}" title="${name}"><svg viewBox="0 0 20 20"><path d="M3.5 5.5h13M8 5.500V3.500h4v2M5.500 5.500l.7 11h7.600l.7-11M8.500 8.500v5M11.500 8.500v5"/></svg></button>`;
  const { toast, menu, full, isPhone } = window.UI;
  const HM = window.HouseModel;
  const SERIES = Object.fromEntries(S.series.map(s => [s.id, s]));
  const BY_ID = Object.fromEntries(COLORS.map(c => [c.id, c]));
  const GRADS = Object.fromEntries(S.gradients.map(g => [g.id, g]));
  const tiers = P.tiers.slice().sort((a, b) => a.from - b.from);
  const colorTitle = c => (SERIES[c.series] ? SERIES[c.series].name + ' ' : '') + c.code + (c.name ? ' «' + c.name + '»' : '');

  function tierFor(area) { let t = null; for (const x of tiers) if (area >= x.from) t = x; return t; }
  function priceOf(t) { return t ? (P.use_promo ? t.promo : t.regular) : null; }
  const minPrice = Math.min(...tiers.map(priceOf));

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
  const viz = { series: COLORS[0] ? COLORS[0].series : 'klinker', color: null, grads: [], mortar: ((CFG.mortars || [])[0] || {}).color || '#d9d4cc', scene: 'house' };
  const canvas = $('#vizCanvas');
  viz.color = (COLORS.find(c => c.series === viz.series) || COLORS[0] || {}).id;

  // Расчёт хранится в браузере: можно уйти смотреть цвета, закрыть сайт и вернуться.
  const KEY = 'mk_calc_1';
  const saved = (() => {
    try {
      const d = JSON.parse(localStorage.getItem(KEY)); if (!d || !d.house || !Array.isArray(d.positions)) return null;
      d.positions = d.positions.filter(p => BY_ID[p.color]).map(p => ({ color: p.color, area: Math.max(0, +p.area || 0), gradients: (p.gradients || []).filter(g => GRADS[g]) }));
      return d.positions.length ? d : null;
    } catch (e) { return null; }
  })();
  let touched = !!saved, ready = false;
  function persist() {
    if (!ready || !touched) return;
    try { localStorage.setItem(KEY, JSON.stringify({ house, positions: calc.positions, mode: calc.mode, waste: hIn('#hWaste'), viz: { color: viz.color, grads: viz.grads, mortar: viz.mortar } })); } catch (e) { /* память браузера закрыта — просто не сохраняем */ }
  }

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
  /** Кнопка цвета: образец, код и оттенок. Открывает общий выбор цвета. */
  function cpick(btn, id) {
    const c = BY_ID[id]; if (!c) return;
    btn.innerHTML = `<i style="${swatchStyle(c)}"></i><span><b>${esc(c.code)}${c.name ? ' ' + esc(c.name) : ''}</b><small>${esc((SERIES[c.series] || {}).name || '')}${c.tone ? ' · ' + esc(c.tone.toLowerCase()) : ''}</small></span>`;
    btn.setAttribute('aria-label', 'Выбрать цвет. Сейчас ' + colorTitle(c)); btn.setAttribute('aria-haspopup', 'dialog');
  }
  /* ---------- поиск и фильтры цветов: общие для каталога и окна выбора ---------- */
  const TONES = { 'Бежевый': ['#b5a48c', 'песочный светлый кремовый'], 'Рыжий': ['#c07a3e', 'оранжевый терракотовый кирпичный медовый'], 'Красный': ['#a84338', 'кирпичный'], 'Бордовый': ['#6b464b', 'вишневый винный'], 'Коричневый': ['#5f4030', 'шоколадный'], 'Серый': ['#77736f', 'светло-серый'], 'Графит': ['#43444a', 'темно-серый антрацит'], 'Синий': ['#2a3a55', 'голубой темно-синий'], 'Чёрный': ['#141414', ''] };
  const LIGHT = Object.fromEntries(COLORS.map(c => {
    let l = 0, w = 0; (c.palette || []).forEach(p => { const n = parseInt(p.c.slice(1), 16); l += (.3 * (n >> 16) + .59 * (n >> 8 & 255) + .11 * (n & 255)) * p.w; w += p.w; });
    return [c.id, w ? l / w : 128];
  }));
  const plain = t => String(t || '').toLowerCase().replace(/ё/g, 'е').trim();
  // «гс 01», «ПС01» (не та раскладка) и «gc-1» — всё это GC01
  const latin = t => t.replace(/[а-я]/g, x => ({ г: 'g', п: 'g', с: 'c', ц: 'c', р: 'r', к: 'r', б: 'b', в: 'b', и: 'b' }[x] || x));
  const WORDS = Object.fromEntries(COLORS.map(c => [c.id, plain([c.name, c.tone, (TONES[c.tone] || [])[1], (SERIES[c.series] || {}).name, c.badge, c.mix ? 'обжиг переход пестрый разнотон' : 'однотонный ровный'].join(' ')).replace(/-/g, '').split(/\s+/)]));
  function hitText(c, q) {
    q = plain(q).replace(/(^|\s)([a-zа-я]{2})[\s-]+(\d)/g, '$1$2$3').replace(/-/g, ''); if (!q) return true;
    const code = plain(c.code), nums = (code.match(/\d+/) || [''])[0];
    return q.split(/[\s,]+/).filter(Boolean).every(t => {
      if (/^\d+$/.test(t)) return nums.includes(t);
      const l = latin(t), m = l.match(/^([a-z]+)0*(\d+)$/);
      if (m) return code.startsWith(m[1]) && (+nums === +m[2] || nums.startsWith(l.slice(m[1].length)));
      if (l.length < 3 && /^[a-z]+$/.test(l) && code.startsWith(l)) return true;
      const stem = t.length > 4 ? t.slice(0, -2) : t; // «серые», «графитовый» → основа слова
      return code.startsWith(l) || WORDS[c.id].some(w => w.startsWith(stem) || (w.length > 4 && t.startsWith(w)));
    });
  }
  const newFilter = () => ({ q: '', series: '', tones: [], mix: '', sort: '' });
  /** skip — какой фильтр не учитывать (чтобы посчитать, сколько цветов даст каждый его вариант). */
  function findColors(f, skip) {
    const l = COLORS.filter(c => (skip === 'series' || !f.series || c.series === f.series) && (skip === 'tones' || !f.tones.length || f.tones.includes(c.tone))
      && (skip === 'mix' || !f.mix || !!c.mix === (f.mix === 'mix')) && hitText(c, f.q));
    return f.sort ? l.slice().sort((a, b) => (LIGHT[b.id] - LIGHT[a.id]) * (f.sort === 'light' ? 1 : -1)) : l;
  }
  const plural = (n, a, b, c) => (n % 10 === 1 && n % 100 !== 11 ? a : n % 10 > 1 && n % 10 < 5 && (n % 100 < 10 || n % 100 > 20) ? b : c);
  const nColors = n => `${n} ${plural(n, 'цвет', 'цвета', 'цветов')}`;
  function renderTones(el, f, redraw) {
    const by = {}; findColors(f, 'tones').forEach(c => { if (c.tone) by[c.tone] = (by[c.tone] || 0) + 1; });
    const order = Object.keys(TONES), all = [...new Set(COLORS.map(c => c.tone).filter(Boolean))].sort((a, b) => (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99));
    const x = el.scrollLeft, foc = el.contains(document.activeElement) ? document.activeElement.dataset.t : null;
    el.innerHTML = all.filter(t => by[t] || f.tones.includes(t)).map(t => {
      const on = f.tones.includes(t), ex = COLORS.find(c => c.tone === t);
      return `<button type="button" class="tone${on ? ' is-on' : ''}" aria-pressed="${on}" data-t="${esc(t)}"><i style="${TONES[t] ? 'background:' + TONES[t][0] : swatchStyle(ex)}"></i>${esc(t)}<small>${by[t] || 0}</small></button>`;
    }).join('');
    el.scrollLeft = x;
    $$('button', el).forEach(b => { if (b.dataset.t === foc) b.focus({ preventScroll: true }); b.addEventListener('click', () => { const t = b.dataset.t; f.tones = f.tones.includes(t) ? f.tones.filter(y => y !== t) : f.tones.concat(t); redraw(); }); });
  }
  function bindSearch(inp, f, redraw) {
    const x = inp.parentElement.querySelector('button');
    inp.addEventListener('input', () => { f().q = inp.value; x.hidden = !inp.value; redraw(); });
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); inp.blur(); } if (e.key === 'Escape' && inp.value) { e.preventDefault(); e.stopPropagation(); x.click(); } });
    x.addEventListener('click', e => { e.preventDefault(); inp.value = ''; f().q = ''; x.hidden = true; redraw(); inp.focus(); });
  }

  let pickF = newFilter(), pickDraw = () => {};
  bindSearch($('#pickQ'), () => pickF, () => pickDraw());
  function pickColor(current, cb) {
    const m = $('#pickModal'), grid = $('#pickGrid'); pickF = newFilter(); $('#pickQ').value = ''; $('#pickQ').nextElementSibling.hidden = true; $('#pickTone').scrollLeft = 0;
    pickDraw = () => {
      renderSeriesSeg($('#pickSeries'), pickF.series, id => { pickF.series = id; pickDraw(); }, true);
      renderTones($('#pickTone'), pickF, () => pickDraw());
      grid.innerHTML = findColors(pickF).map(c => `<button data-id="${c.id}" class="${c.id === current ? 'is-on' : ''}" aria-pressed="${c.id === current}"><img src="${esc(c.sheet || (c.photos || [])[0] || '')}" alt="" loading="lazy"><b>${esc(c.code)}</b><small>${esc(c.name || c.tone || '')}</small></button>`).join('')
        || '<p class="muted pick__none">Ничего не нашлось. Попробуйте другой код или оттенок.</p>';
      $$('button', grid).forEach(b => b.addEventListener('click', () => { m.close(); cb(b.dataset.id); }));
      grid.scrollTop = 0;
    };
    m.showModal(); pickDraw(); const on = $('.is-on', grid); if (on) grid.scrollTop = on.offsetTop - grid.offsetTop - 16;
  }
  function renderViz() {
    renderSeriesSeg($('#vizSeries'), viz.series, id => {
      viz.series = id; const first = COLORS.find(c => c.series === id); if (first) viz.color = first.id; renderViz();
    });
    const list = COLORS.filter(c => c.series === viz.series);
    $('#vizSwatches').innerHTML = list.map(c => `<button class="sw${c.id === viz.color ? ' is-on' : ''}" data-id="${c.id}" title="${esc(colorTitle(c))}" style="${swatchStyle(c)}"><span>${esc(c.code)}</span></button>`).join('');
    $$('#vizSwatches .sw').forEach(b => b.addEventListener('click', () => { touched = true; const st = $('#vizSwatches').scrollTop; viz.color = b.dataset.id; renderViz(); $('#vizSwatches').scrollTop = st; }));
    $('#vizGrad').innerHTML = S.gradients.map(g => `<button class="chip${viz.grads.includes(g.id) ? ' is-on' : ''}" data-id="${g.id}"><i style="background:${esc(g.color)}"></i>${esc(g.name)}</button>`).join('');
    $$('#vizGrad .chip').forEach(b => b.addEventListener('click', () => {
      const id = b.dataset.id; viz.grads = viz.grads.includes(id) ? viz.grads.filter(x => x !== id) : viz.grads.concat(id); renderViz();
    }));
    const c = BY_ID[viz.color];
    $('#vizColorName').textContent = c ? colorTitle(c) : '';
    cpick($('#quickColor'), viz.color); cpick($('#brickColor'), viz.color);
    if (brick) brick.set(matOf(c));
    renderVizPrice(); persist();
    $('#vizLabel').textContent = c ? colorTitle(c) + (viz.grads.length ? ' + ' + viz.grads.map(g => GRADS[g].name.toLowerCase()).join(', ') : '') + ' · оттенок на экране примерный' : '';
    draw();
  }
  $('#vizFind').addEventListener('click', () => $('#quickColor').click());
  $('#quickColor').addEventListener('click', () => pickColor(viz.color, id => { touched = true; viz.series = BY_ID[id].series; viz.color = id; renderViz(); }));
  let raf, brick = null;
  const matOf = c => ({ palette: c.palette, series: SERIES[c.series], mortar: viz.mortar, grads: viz.grads.map(g => GRADS[g]) });
  function draw() {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      const c = BY_ID[viz.color]; if (!c) return;
      const use3d = viz.scene === 'house' && h3d;
      $('#house3d').hidden = !(viz.scene === 'house' && !no3d);
      canvas.hidden = !!(use3d || (viz.scene === 'house' && !no3d));
      $('#vizViews').hidden = $('.viz__zoom').hidden = $('#vizMore').hidden = !use3d;
      if (!use3d) $('#opBar').hidden = true; else renderOpBar();
      if (use3d) h3d.setMaterial(matOf(c));
      else if (viz.scene === 'wall' || no3d) Bricks.render(canvas, viz.scene, matOf(c));
    });
  }
  $$('[data-scene]').forEach(b => b.addEventListener('click', () => {
    viz.scene = b.dataset.scene; $$('[data-scene]').forEach(x => x.classList.toggle('is-on', x === b)); draw();
  }));

  /* ---------- 3D-конструктор дома ---------- */
  const house = HM.create();
  if (saved) { Object.keys(house).forEach(k => { if (typeof saved.house[k] === typeof house[k]) house[k] = saved.house[k]; }); HM.reflow(house); }
  const WALL_NAME = Object.fromEntries(HM.WALLS.map(w => [w.id, w.name]));
  let h3d = null, no3d = false, opWall = 'front', selId = null;

  function load3d() {
    if (h3d || no3d || load3d.busy) return; load3d.busy = true;
    const fail = () => { no3d = true; $('#house3dLoading').remove(); $('#brick').hidden = true; draw(); };
    const start = () => {
      if (!window.House3D || !House3D.supported()) return fail();
      try {
        if (!$('#brick').hidden) {
          brick = House3D.mountBrick($('#brick3d'), { onReady: () => $('#brickLoading').remove(), relief: window.RELIEF_SRC });
          brick.set(matOf(BY_ID[viz.color]));
          brick.mode($('#brickMode .is-on').dataset.m); if (+$('#brickBend').value) brick.bend($('#brickBend').value / 100);
        }
        Bricks.loadRelief(window.RELIEF_SRC).then(ok => { if (ok) draw(); });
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
  new IntersectionObserver((es, ob) => { if (es.some(e => e.isIntersecting)) { ob.disconnect(); load3d(); } }, { rootMargin: '600px' }).observe($('#brick').hidden ? $('#try') : $('#brick'));

  // кирпич отдельно
  $$('#brickMode button').forEach(b => b.addEventListener('click', () => { $$('#brickMode button').forEach(x => x.classList.toggle('is-on', x === b)); if (brick) brick.mode(b.dataset.m); }));
  $('#brickBend').addEventListener('input', e => { $('#brickBendV').textContent = e.target.value + '%'; if (brick) brick.bend(e.target.value / 100); });
  $('#brickColor').addEventListener('click', () => pickColor(viz.color, id => { touched = true; viz.series = BY_ID[id].series; viz.color = id; renderViz(); }));
  $('#brickTry').addEventListener('click', () => $('#try').scrollIntoView({ behavior: 'smooth' }));

  // масштаб, виды и меню «ещё»
  $$('[data-zoom]').forEach(b => b.addEventListener('click', () => h3d && h3d.zoom(+b.dataset.zoom)));
  $('#vizMore').addEventListener('click', e => menu(e.currentTarget, [
    ...[['iso', 'Общий вид'], ['front', 'Фасад'], ['right', 'Справа'], ['back', 'Сзади'], ['left', 'Слева']].map(([v, l]) => ({ label: l, v })),
    { sep: 1 }, { label: 'Сбросить дом', note: 'вернуть размеры и окна по умолчанию', reset: 1 },
  ], it => {
    if (!it.reset) { if (h3d) h3d.view(it.v); return; }
    Object.assign(house, HM.create()); selId = null; writeDims(); houseChanged(true); if (h3d) h3d.view('iso');
  }, { title: 'Дом' }));
  // телефон: дом и панель на весь экран
  function openHouse(pane) {
    if (pane) $(`#vizPanes [data-pane="${pane}"]`).click();
    if (!isPhone()) { $('#try').scrollIntoView({ behavior: 'smooth' }); return; }
    full.open($('#viz'), () => { if (h3d) h3d.setFull(false); });
    if (h3d) h3d.setFull(true); $('.viz__panel').scrollTop = 0;
  }
  $('#quickHouse').addEventListener('click', () => openHouse('house'));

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
    touched = true; houseChanged(true);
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
    syncAreas(); updateFirstArea(); renderResult(); renderOpenSummary(); renderVizPrice(); persist();
  }

  // окна и двери
  function renderOpWalls() {
    $('#opWalls').innerHTML = HM.WALLS.map(w => { const n = house.openings.filter(o => o.wall === w.id).length; return `<button data-wall="${w.id}" class="${w.id === opWall ? 'is-on' : ''}">${w.name}${n ? ` <small>${n}</small>` : ''}</button>`; }).join('');
    $$('#opWalls button').forEach(b => b.addEventListener('click', () => { opWall = b.dataset.wall; renderOpWalls(); renderOpList(); if (h3d) h3d.view(opWall); }));
    const a = HM.areas(house);
    $('#opTotal').textContent = house.openings.length ? `${HM.summary(house)} · ${m2(Math.round(a.open * 10) / 10)} м²` : '';
  }
  $('#opAdd').addEventListener('click', e => menu(e.currentTarget, Object.entries(HM.TYPES).map(([k, t]) => ({ label: t.name, note: `${m2(t.w)} × ${m2(t.h)} м`, k })), it => {
    const op = HM.add(house, opWall, it.k);
    if (!op) { toast(`На стене «${WALL_NAME[opWall]}» нет места: уменьшите проёмы или увеличьте дом`); return; }
    touched = true; selId = op.id; houseChanged(true); if (h3d) h3d.view(opWall);
    const row = $('#opList .op.is-on'); if (row) row.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, { title: 'Стена: ' + WALL_NAME[opWall].toLowerCase() }));
  const ARROW = { l: 'M12 4l-6 6 6 6', r: 'M8 4l6 6-6 6', u: 'M4 12l6-6 6 6', d: 'M4 8l6 6 6-6' };
  function renderOpList() {
    const list = house.openings.filter(o => o.wall === opWall);
    const box = $('#opList');
    if (!list.length) { box.innerHTML = '<p class="muted small">На этой стене пока нет окон и дверей.</p>'; return; }
    box.innerHTML = list.map(o => {
      const same = list.filter(x => x.type === o.type), on = o.id === selId, floor = o.type === 'door' || o.type === 'gate';
      return `<div class="op${on ? ' is-on' : ''}" data-id="${o.id}">
      <button class="op__head" data-pick aria-expanded="${on}"><b>${esc(HM.TYPES[o.type].name)}${same.length > 1 ? ' ' + (same.indexOf(o) + 1) : ''}</b><span>${m2(o.w)} × ${m2(o.h)} м</span></button>
      ${on ? `<div class="op__body">
        <label class="input"><span>Ширина, м</span><input type="number" step="0.1" min="0.4" value="${o.w}" data-s="w"></label>
        <label class="input"><span>Высота, м</span><input type="number" step="0.1" min="0.4" value="${o.h}" data-s="h"></label>
        <div class="op__move"><span>Сдвинуть</span>${(floor ? ['l', 'r'] : ['l', 'r', 'u', 'd']).map(k => `<button class="ico" data-mv="${k}" aria-label="${{ l: 'Левее', r: 'Правее', u: 'Выше', d: 'Ниже' }[k]}"><svg viewBox="0 0 20 20"><path d="${ARROW[k]}"/></svg></button>`).join('')}${BIN('data-del')}</div>
      </div>` : ''}</div>`;
    }).join('');
    $$('.op', box).forEach(row => {
      const op = house.openings.find(o => o.id === row.dataset.id);
      const size = () => { $('.op__head span', row).textContent = `${m2(op.w)} × ${m2(op.h)} м`; };
      $('[data-pick]', row).addEventListener('click', () => selectOp(op.id === selId ? null : op.id));
      $$('[data-s]', row).forEach(inp => {
        // список не перерисовываем, пока человек в поле: иначе кнопки и ввод «теряются»
        inp.addEventListener('input', () => { const v = parseFloat(inp.value.replace(',', '.')); if (isFinite(v) && v >= 0.4) { resizeOp(op, inp.dataset.s, v, true); size(); } });
        inp.addEventListener('change', () => { inp.value = op[inp.dataset.s]; }); // итоговый размер с учётом стены
      });
      $$('[data-mv]', row).forEach(b => b.addEventListener('click', () => moveOp(op, b.dataset.mv)));
      const del = $('[data-del]', row); if (del) del.addEventListener('click', () => removeOp(op.id));
    });
  }
  /** Сдвиг кнопками: на 20 см, а если мешает сосед — перепрыгиваем на первое свободное место за ним. */
  function moveOp(op, dir) {
    const sx = dir === 'l' ? -0.2 : dir === 'r' ? 0.2 : 0, sy = dir === 'u' ? 0.1 : dir === 'd' ? -0.1 : 0;
    let last = op;
    for (let n = 1; n < 200; n++) {
      const t = HM.fit(house, { ...op, x: op.x + sx * n, y: op.y + sy * n });
      if (t.x === last.x && t.y === last.y) break; last = t;
      if (HM.valid(house, t)) { Object.assign(op, t); touched = true; houseChanged(true, true); return; }
    }
    toast('Дальше двигать некуда');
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
    touched = true; houseChanged(true, keepList);
  }
  function removeOp(id) {
    touched = true;
    house.openings = house.openings.filter(o => o.id !== id);
    if (selId === id) selId = null;
    houseChanged(true);
  }
  function selectOp(id, fromScene, keepList) {
    selId = id;
    const op = house.openings.find(o => o.id === id);
    if (op && op.wall !== opWall) { opWall = op.wall; renderOpWalls(); keepList = false; }
    if (op && fromScene) $('#vizPanes [data-pane="house"]').click();
    if (h3d && !fromScene) h3d.select(id);
    if (keepList) $$('#opList .op').forEach(r => r.classList.toggle('is-on', r.dataset.id === id)); else renderOpList();
    renderOpBar();
  }
  function renderOpBar() {
    const bar = $('#opBar'); const op = house.openings.find(o => o.id === selId);
    if (!op || !h3d || viz.scene !== 'house') { bar.hidden = true; return; }
    bar.hidden = false;
    bar.innerHTML = `<b>${esc(HM.TYPES[op.type].name)}</b><span>${m2(op.w)} × ${m2(op.h)} м · ${esc(WALL_NAME[op.wall].toLowerCase())}</span><button class="ph-only" data-bedit>Изменить</button>${BIN('data-bdel')}<button class="ico" data-bclose aria-label="Снять выделение"><svg viewBox="0 0 20 20"><path d="M5 5l10 10M15 5L5 15"/></svg></button>`;
    $('[data-bedit]', bar).addEventListener('click', () => { opWall = op.wall; renderOpWalls(); renderOpList(); openHouse('house'); });
    $('[data-bdel]', bar).addEventListener('click', () => removeOp(op.id));
    $('[data-bclose]', bar).addEventListener('click', () => { selectOp(null); });
  }
  function renderVizPrice() {
    const c = BY_ID[viz.color]; if (!c) return;
    const extra = viz.grads.length * P.gradient_surcharge;
    const area = houseNetWithWaste();
    const t = tierFor(area); const price = t ? priceOf(t) + extra : null;
    const html = price ? `<b>${num(Math.round(price * area))} ₽</b><span>${m2(area)} м² с запасом ${hIn('#hWaste')}%, ${num(price)} ₽/м²</span>`
      : `<b>от ${num(minPrice + extra)} ₽/м²</b><span>при большом объёме</span>`;
    $('#vizPrice').innerHTML = html; $('#quickPrice').innerHTML = html;
  }

  $('#vizMortar').innerHTML = (CFG.mortars || []).map(m => `<button class="chip${m.color === viz.mortar ? ' is-on' : ''}" data-mortar="${esc(m.color)}"><i style="background:${esc(m.color)}"></i>${esc(m.name)}</button>`).join('');
  $$('#vizMortar .chip').forEach(b => b.addEventListener('click', () => {
    touched = true; viz.mortar = b.dataset.mortar; persist(); $$('#vizMortar .chip').forEach(x => x.classList.toggle('is-on', x === b)); draw();
  }));
  $$('[data-to-calc]').forEach(b => b.addEventListener('click', () => {
    calc.positions[0].color = viz.color; calc.positions[0].gradients = viz.grads.slice(); touched = true;
    if (calc.mode !== 'house') setMode('house'); else renderCalc();
    openCalc(3);
  }));
  $('#vizDetails').addEventListener('click', () => openColor(viz.color));
  function tryOn(id) {
    const c = BY_ID[id]; if (!c) return;
    touched = true; viz.series = c.series; viz.color = id; renderViz();
    $('#try').scrollIntoView({ behavior: 'smooth' });
  }

  /* ---------- калькулятор ---------- */
  const calc = { mode: saved && saved.mode === 'area' ? 'area' : 'house', positions: saved ? saved.positions : [{ color: viz.color, area: 0, gradients: [] }] };
  const hIn = id => Math.max(0, parseFloat(String($(id).value).replace(',', '.')) || 0);
  $('#hWaste').value = saved ? saved.waste : P.waste_percent;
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
      ? `<span>Вычитаем: <b>${esc(HM.summary(house))}</b>, ${m2(r1(HM.areas(house).open))} м²</span><button class="link-btn" data-goto-3d>Изменить на доме</button>`
      : `<span>Окна и двери не заданы — фасад считается целиком.</span><button class="link-btn" data-goto-3d>Добавить на доме</button>`;
    $('[data-goto-3d]', el).addEventListener('click', () => openHouse('house'));
  }
  function syncAreas() {
    if (calc.mode !== 'house') return;
    const total = houseArea();
    const others = calc.positions.slice(1).reduce((s, p) => s + (p.area || 0), 0);
    calc.positions[0].area = Math.max(0, Math.round((total - others) * 10) / 10);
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
        ${calc.positions.length > 1 ? `<div class="pos__head"><span>Цвет ${i + 1}</span>${i > 0 ? BIN('data-del', 'Убрать этот цвет') : ''}</div>` : ''}
        <div class="pos__color"><span class="field__label">Цвет</span><button class="cpick" data-color></button></div>
        <label class="input pos__area"><span>${auto ? 'Площадь, м² <small>остаток</small>' : 'Площадь, м²'}</span><input type="number" min="0" step="1" data-f="area" value="${p.area || ''}" ${auto ? 'readonly' : ''} placeholder="0"></label>
        <div class="pos__grads"><span class="field__label">Градиент <small>+${num(P.gradient_surcharge)} ₽/м² за оттенок</small></span><div class="chips">${S.gradients.map(g => `<button class="chip chip--xs${p.gradients.includes(g.id) ? ' is-on' : ''}" data-g="${g.id}" aria-pressed="${p.gradients.includes(g.id)}"><i style="background:${esc(g.color)}"></i>${esc(g.name)}</button>`).join('')}</div></div>
      </div>`;
    }).join('');
    $$('.pos', box).forEach(row => {
      const p = calc.positions[+row.dataset.i];
      const cb = $('[data-color]', row); cpick(cb, p.color);
      cb.addEventListener('click', () => pickColor(p.color, id => { p.color = id; touched = true; renderCalc(); }));
      const a = $('[data-f=area]', row);
      a.addEventListener('input', () => { p.area = Math.max(0, parseFloat(a.value.replace(',', '.')) || 0); touched = true; syncAreas(); updateFirstArea(); if (calc.mode === 'area' && calc.positions.length === 1) $('#hArea').value = p.area || ''; renderResult(); });
      $$('[data-g]', row).forEach(b => b.addEventListener('click', () => { const g = b.dataset.g; p.gradients = p.gradients.includes(g) ? p.gradients.filter(x => x !== g) : p.gradients.concat(g); touched = true; renderCalc(); }));
      const d = $('[data-del]', row); if (d) d.addEventListener('click', () => { calc.positions.splice(+row.dataset.i, 1); renderCalc(); });
    });
    renderResult();
  }
  function updateFirstArea() { const f = $('#calcPositions .pos[data-i="0"] [data-f=area]'); if (f && calc.mode === 'house') f.value = calc.positions[0].area || ''; }
  function renderResult() {
    const r = compute();
    const el = $('#calcResult');
    renderCalcBar(r); persist();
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
      <button class="btn btn--block" id="calcSend">${esc(S.texts.calc_send)}</button>
      <button class="btn btn--ghost btn--block ph-only" id="calcSave">Сохранить и смотреть дальше</button>
      <p class="muted small">${esc(S.texts.calc_note)}</p>`;
    $('#calcSend').addEventListener('click', () => openLead('Расчёт из калькулятора', true));
    $('#calcSave').addEventListener('click', () => { touched = true; persist(); full.close(); toast('Расчёт сохранён. Он ждёт вас в нижней кнопке.'); });
  }
  function setMode(m) {
    calc.mode = m; $$('#calcMode button').forEach(x => x.classList.toggle('is-on', x.dataset.mode === m));
    $('#calcHouse').hidden = m !== 'house'; $('#calcArea').hidden = m !== 'area';
    if (m === 'area') $('#hArea').value = calc.positions.reduce((a, p) => a + (p.area || 0), 0) || '';
    renderCalc();
  }
  $$('#calcMode button').forEach(b => b.addEventListener('click', () => { touched = true; setMode(b.dataset.mode); }));
  $('#hArea').addEventListener('input', e => {
    const v = Math.max(0, parseFloat(e.target.value.replace(',', '.')) || 0), rest = calc.positions.slice(1).reduce((a, p) => a + (p.area || 0), 0);
    touched = true; calc.positions[0].area = r1(Math.max(0, v - rest)); renderCalc();
  });

  /* ---------- телефон: калькулятор на весь экран, по шагам ---------- */
  const box = $('#calcBox'), mbar = $('#mbar');
  let step = 1;
  function setStep(n) {
    step = n; box.dataset.step = n;
    $$('#calcSteps li').forEach((li, i) => { li.className = i + 1 === n ? 'is-on' : i + 1 < n ? 'is-done' : ''; if (i + 1 === n) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current'); });
    $('#calcBack').style.visibility = n > 1 ? '' : 'hidden';
    $('#calcNext').textContent = n === 1 ? 'Выбрать цвет' : n === 2 ? 'К итогу' : 'Отправить расчёт';
    $('.calc__form').scrollTop = 0; $('#calcResult').scrollTop = 0;
  }
  function openCalc(n) {
    if (!isPhone()) { $('#calc').scrollIntoView({ behavior: 'smooth' }); return; }
    setStep(n || 1); full.open(box);
  }
  $('#calcNext').addEventListener('click', () => { if (step < 3) setStep(step + 1); else if (compute().total) openLead('Расчёт из калькулятора', true); else toast('Сначала укажите размеры или площадь'); });
  $('#calcBack').addEventListener('click', () => setStep(Math.max(1, step - 1)));
  $$('#calcSteps li').forEach(li => li.addEventListener('click', () => setStep(+li.dataset.go)));
  document.addEventListener('click', e => { // любая ссылка на калькулятор на телефоне сразу открывает его
    const a = e.target.closest('a[href="#calc"], [data-open-calc]'); if (!a || !isPhone() || $('#calc').hidden) return;
    e.preventDefault(); openCalc(touched && compute().total ? 3 : 1);
  });
  function renderCalcBar(r) {
    const sum = r.total ? `<b>${num(r.sum)} ₽</b><span>${m2(r.total)} м²</span>` : '<span>Укажите размеры</span>';
    $('#calcSum').innerHTML = sum;
    $('#mbarCalc').innerHTML = touched && r.total ? `Мой расчёт: ${num(r.sum)} ₽` : 'Рассчитать стоимость';
    $('#calcCard').innerHTML = `<div>${sum}</div><p>${touched ? 'Ваш расчёт сохранён, можно продолжить.' : `Пример: дом ${m2(house.L)} × ${m2(house.W)} м. Поставьте свои размеры, это займёт минуту.`}</p><button class="btn btn--block" data-open-calc>${touched ? 'Открыть мой расчёт' : 'Открыть калькулятор'}</button>`;
  }
  // нижняя кнопка: появляется после первого экрана, прячется у контактов
  const seen = new Set();
  const io = new IntersectionObserver(es => { es.forEach(e => { if (e.isIntersecting) seen.add(e.target.id || 'hero'); else seen.delete(e.target.id || 'hero'); }); mbar.hidden = seen.size > 0; }, { rootMargin: '-64px 0px 0px' });
  [$('.hero__cta'), $('#calcCard'), $('.viz__quick'), $('#contacts')].forEach((n, i) => { if (n) { if (!n.id) n.id = 'io' + i; io.observe(n); } });
  $('#hWaste').addEventListener('input', () => { touched = true; syncAreas(); updateFirstArea(); renderResult(); renderVizPrice(); });
  $('#addPosition').addEventListener('click', () => {
    const used = calc.positions.map(p => p.color);
    const c = COLORS.find(x => !used.includes(x.id) && x.series === (BY_ID[calc.positions[0].color] || {}).series) || COLORS[0];
    calc.positions.push({ color: c.id, area: calc.mode === 'house' ? 0 : P.min_m2, gradients: [] }); touched = true; renderCalc();
    const rows = $$('#calcPositions .pos'); rows[rows.length - 1].scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  });

  /* ---------- каталог ---------- */
  const PAGE = () => (isPhone() ? 6 : 8);
  let cat = newFilter(), catLimit = PAGE();
  const OPTS = {
    series: { title: 'Формат кирпича', any: 'Любой формат', list: () => S.series.filter(s => COLORS.some(c => c.series === s.id)).map(s => ({ value: s.id, label: s.name, note: s.brick })) },
    mix: { title: 'Рисунок', any: 'Любой рисунок', list: () => (COLORS.some(c => c.mix) ? [{ value: 'plain', label: 'Однотонный' }, { value: 'mix', label: 'С переходом цвета' }] : []) },
    sort: { title: 'Порядок', any: 'По коду', list: () => [{ value: 'light', label: 'Сначала светлые' }, { value: 'dark', label: 'Сначала тёмные' }] },
  };
  const optList = k => [{ value: '', label: OPTS[k].any }].concat(OPTS[k].list());
  function setCat(patch) { Object.assign(cat, patch); catLimit = PAGE(); renderCatalog(); }
  function resetCat(patch) { cat = Object.assign(newFilter(), patch); catLimit = PAGE(); $('#catQ').value = ''; $('#catQ').nextElementSibling.hidden = true; renderCatalog(); }
  bindSearch($('#catQ'), () => cat, () => setCat({}));
  $$('.find [data-f]').forEach(b => {
    const k = b.dataset.f; b.hidden = !OPTS[k].list().length;
    b.addEventListener('click', () => window.UI.menu(b, optList(k).map(o => ({ ...o, on: o.value === cat[k] })), o => setCat({ [k]: o.value }), { title: OPTS[k].title }));
  });
  function renderCatSheet() {
    $('#catFBody').innerHTML = Object.keys(OPTS).filter(k => OPTS[k].list().length).map(k => `<div class="field"><span class="field__label">${OPTS[k].title}</span><div class="chips">${optList(k).map(o => `<button type="button" class="chip${o.value === cat[k] ? ' is-on' : ''}" aria-pressed="${o.value === cat[k]}" data-k="${k}" data-v="${esc(o.value)}">${esc(o.label)}</button>`).join('')}</div></div>`).join('');
    $$('#catFBody [data-k]').forEach(b => b.addEventListener('click', () => { setCat({ [b.dataset.k]: b.dataset.v }); renderCatSheet(); }));
    const n = findColors(cat).length; $('#catFOk').textContent = n ? 'Показать ' + nColors(n) : 'Ничего не найдено';
  }
  $('#catMoreF').addEventListener('click', () => { renderCatSheet(); $('#catFilters').showModal(); });
  $('#catReset').addEventListener('click', () => resetCat());
  function renderCatalog() {
    $$('.find [data-f]').forEach(b => { const k = b.dataset.f, o = optList(k).find(x => x.value === cat[k]); b.innerHTML = `<span>${esc(o.label)}</span>`; b.classList.toggle('is-set', !!cat[k]); b.setAttribute('aria-label', OPTS[k].title + ': ' + o.label); });
    const n = ['series', 'mix', 'sort'].filter(k => cat[k]).length, bn = $('#catMoreF b'); bn.textContent = n; bn.hidden = !n;
    renderTones($('#catTone'), cat, () => setCat({}));
    const list = findColors(cat), any = cat.q.trim() || cat.series || cat.mix || cat.tones.length;
    $('#catCount').textContent = list.length ? `${any ? 'Найдено: ' : ''}${nColors(list.length)}, от\u00A0${num(minPrice)}\u00A0₽/м²` : '';
    $('#catReset').hidden = !(any || cat.sort) || !list.length;
    $('#catGrid').innerHTML = list.slice(0, catLimit).map(c => `
      <button class="card-c" data-id="${c.id}">
        <span class="card-c__img"><img src="${esc(c.sheet || (c.photos || [])[0] || '')}" alt="${esc(colorTitle(c))}" loading="lazy"></span>
        ${c.badge ? `<span class="card-c__badge">${esc(c.badge)}</span>` : ''}
        <span class="card-c__meta"><b>${esc(c.code)}</b>${c.name ? ' ' + esc(c.name) : ''}<small>${esc([c.tone, (SERIES[c.series] || {}).name].filter(Boolean).join(' · '))}</small></span>
      </button>`).join('') || `<div class="none"><b>Таких цветов не нашлось</b><p>Проверьте код или уберите часть фильтров. Можем подобрать похожий цвет по вашему фото.</p><div><button class="btn" data-none="reset">Показать все цвета</button><button class="btn btn--ghost" data-none="lead">Помогите подобрать</button></div></div>`;
    $$('#catGrid .card-c').forEach(b => b.addEventListener('click', () => openColor(b.dataset.id)));
    $$('#catGrid [data-none]').forEach(b => b.addEventListener('click', () => (b.dataset.none === 'reset' ? resetCat() : openLead('Помогите подобрать цвет' + (cat.q ? ': ' + cat.q : '')))));
    const more = $('#catMore'), left = list.length - catLimit; more.hidden = left <= 0;
    more.textContent = `Показать ещё ${Math.min(left, PAGE() * 2)} из ${left}`;
  }
  $('#catMore').addEventListener('click', () => { const at = catLimit; catLimit += PAGE() * 2; renderCatalog(); const c = $$('#catGrid .card-c')[at]; if (c) c.focus({ preventScroll: true }); });

  /* ---------- карточка цвета ---------- */
  const colorModal = $('#colorModal');
  function openColor(id) {
    const c = BY_ID[id]; if (!c) return;
    const ser = SERIES[c.series] || {};
    const imgs = (c.photos || []).concat(c.sheet ? [c.sheet] : []);
    $('#colorModalBody').innerHTML = `
      <div class="cm">
        <div class="cm__gallery">
          <button class="cm__main" id="cmZoom" aria-label="Рассмотреть ближе"><img id="cmMain" src="${esc(imgs[0] || '')}" alt="${esc(colorTitle(c))}"></button>
          <div class="cm__thumbs">${imgs.map((src, i) => `<button class="${i ? '' : 'is-on'}" data-src="${esc(src)}"><img src="${esc(src)}" alt="" loading="lazy"></button>`).join('')}</div>
        </div>
        <div class="cm__info">
          <p class="muted">${esc(ser.name || '')}${c.tone ? ' · ' + esc(c.tone.toLowerCase()) : ''}</p>
          <h3>${esc(c.code)}${c.name ? ' «' + esc(c.name) + '»' : ''}</h3>
          
          ${c.description ? `<p>${esc(c.description)}</p>` : (ser.text ? `<p>${esc(ser.text)}</p>` : '')}
          <table class="specs">
            <tr><td>Размер листа</td><td>${esc(ser.sheet || '—')}</td></tr>
            <tr><td>Площадь листа</td><td>${ser.sheet_area ? num(ser.sheet_area, 2) + ' м²' : '—'}</td></tr>
            <tr><td>Размер кирпича</td><td>${esc(ser.brick || '—')}</td></tr>
            <tr><td>Цена</td><td>${num(minPrice)}–${num(priceOf(tiers[0]))} ₽/м²</td></tr>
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
    let cur = 0; $$('.cm__thumbs button', colorModal).forEach((b, i) => b.addEventListener('click', () => { cur = i; }));
    $('#cmZoom').addEventListener('click', () => UI.viewer(imgs.map(src => ({ src, text: colorTitle(c) })), cur));
    $('[data-a=try]', colorModal).addEventListener('click', () => { colorModal.close(); tryOn(id); });
    $('[data-a=calc]', colorModal).addEventListener('click', () => {
      colorModal.close(); calc.positions[0].color = id; touched = true; renderCalc(); openCalc(1);
    });
    $('[data-a=lead]', colorModal).addEventListener('click', () => { colorModal.close(); openLead('Заявка на цвет ' + c.code, false, id); });
    colorModal.showModal();
  }

  /* ---------- цены ---------- */
  function renderPrices() {
    $('#priceTable').innerHTML = tiers.map((t, i) => {
      const to = tiers[i + 1] ? tiers[i + 1].from : null;
      const range = to ? `${m2(t.from)}–${m2(to - (to % 1 ? 0.1 : 1))} м²` : `от ${m2(t.from)} м²`;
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
      return `<article class="ser"><img src="${esc(s.image || (ex ? ex.sheet : ''))}" alt="" loading="lazy"><div><h3>${esc(s.name)}</h3><p>${esc(s.text || '')}</p>
        <p class="muted small">Лист ${esc(s.sheet)} · ${num(s.sheet_area, 2)} м² · кирпич ${esc(s.brick)} · ${COLORS.filter(c => c.series === s.id).length} цветов</p>
        <button class="link-btn" data-s="${s.id}">Смотреть цвета</button></div></article>`;
    }).join('');
    $$('#seriesCards [data-s]').forEach(b => b.addEventListener('click', () => { resetCat({ series: b.dataset.s }); $('#catalog').scrollIntoView({ behavior: 'smooth' }); }));
  }

  /* ---------- заявки: окно, меню и формы — в common.js; здесь только расчёт и цвет ---------- */
  function openLead(source, withCalc, colorId) {
    let sum = '';
    if (withCalc) {
      const r = compute();
      sum = `<ul>${r.lines.filter(l => l.p.area > 0).map(l => `<li>${esc(l.c ? colorTitle(l.c) : '')} — ${m2(l.p.area)} м²${l.p.gradients.length ? ' + градиент' : ''}</li>`).join('')}</ul><b>Итого ${m2(r.total)} м² · ${num(r.sum)} ₽</b>`;
    } else if (colorId) sum = esc(colorTitle(BY_ID[colorId]));
    Site.openLead(source, {
      title: withCalc ? 'Отправить расчёт' : (colorId ? 'Заявка на цвет ' + BY_ID[colorId].code : 'Обратный звонок'),
      summary: sum,
      extend: body => {
        if (withCalc) {
          body.positions = calc.positions.filter(p => p.area > 0).map(p => ({ color: p.color, area: p.area, gradients: p.gradients }));
          if (calc.mode === 'house') body.house = { length: house.L, width: house.W, height: house.H, gables: house.gables, gable_h: house.roofH, waste: hIn('#hWaste'), windows: house.openings.filter(o => o.type === 'window' || o.type === 'panoramic').length, doors: house.openings.filter(o => o.type === 'door' || o.type === 'gate').length, openings: house.openings.map(o => ({ wall: o.wall, type: o.type, w: o.w, h: o.h })) };
        } else if (colorId) {
          body.positions = [{ color: colorId, area: 0 }];
          body.comment = ('Интересует цвет ' + BY_ID[colorId].code + '. ' + (body.comment || '')).trim();
        }
      },
    });
  }

  /* ---------- старт ---------- */
  if (saved && saved.viz && BY_ID[saved.viz.color]) {
    viz.color = saved.viz.color; viz.series = BY_ID[viz.color].series; viz.grads = (saved.viz.grads || []).filter(g => GRADS[g]);
    if ((CFG.mortars || []).some(m => m.color === saved.viz.mortar)) { viz.mortar = saved.viz.mortar; $$('#vizMortar .chip').forEach(x => x.classList.toggle('is-on', x.dataset.mortar === viz.mortar)); }
  }
  writeDims(); $('#hWaste')._fill && $('#hWaste')._fill();
  const keep = calc.positions[0].area;
  setMode(calc.mode); if (calc.mode === 'area') { calc.positions[0].area = keep; }
  renderViz(); houseChanged(false); renderCatalog(); renderPrices(); renderSeriesCards(); setStep(1);
  ready = true;
})();
