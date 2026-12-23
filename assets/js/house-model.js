/* Модель дома для конструктора и калькулятора: стены, окна/двери, проверки, площадь.
   Координаты проёма: x — от левого края стены (если смотреть на стену снаружи), y — от низа стены, в метрах. */
(function () {
  'use strict';
  const WALLS = [
    { id: 'front', name: 'Фасад' },
    { id: 'right', name: 'Справа' },
    { id: 'back', name: 'Сзади' },
    { id: 'left', name: 'Слева' },
  ];
  const TYPES = {
    window: { name: 'Окно', w: 1.2, h: 1.4, y: 0.9 },
    door: { name: 'Дверь', w: 1.0, h: 2.1, y: 0.03 },
    panoramic: { name: 'Панорамное окно', w: 2.4, h: 2.1, y: 0.1 },
    gate: { name: 'Ворота', w: 2.6, h: 2.3, y: 0.03 },
  };
  // размеры по умолчанию можно менять в админке
  const CFG = (window.SITE && window.SITE.calc) || {};
  Object.keys(CFG.types || {}).forEach(k => { if (TYPES[k]) { TYPES[k].w = +CFG.types[k].w || TYPES[k].w; TYPES[k].h = +CFG.types[k].h || TYPES[k].h; } });
  const EDGE = 0.4;   // от угла дома до проёма
  const TOP = 0.3;    // от проёма до верха стены (под свесом крыши)
  const GAP = 0.2;    // между проёмами
  const MIN_Y = 0.03;

  const r2 = v => Math.round(v * 100) / 100;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const wallLen = (h, wall) => (wall === 'front' || wall === 'back') ? h.L : h.W;
  let uid = 0;
  const newId = () => 'o' + Date.now().toString(36) + (uid++);

  /** Подогнать размеры и положение проёма под стену (без учёта соседей). */
  function fit(h, op) {
    const len = wallLen(h, op.wall);
    op.w = r2(clamp(op.w, 0.4, Math.max(0.4, len - 2 * EDGE)));
    op.h = r2(clamp(op.h, 0.4, Math.max(0.4, h.H - TOP - MIN_Y)));
    op.x = r2(clamp(op.x, EDGE, Math.max(EDGE, len - EDGE - op.w)));
    op.y = r2(clamp(op.y, MIN_Y, Math.max(MIN_Y, h.H - TOP - op.h)));
    return op;
  }
  function inBounds(h, op) {
    const len = wallLen(h, op.wall);
    return op.x >= EDGE - 1e-6 && op.x + op.w <= len - EDGE + 1e-6 && op.y >= MIN_Y - 1e-6 && op.y + op.h <= h.H - TOP + 1e-6;
  }
  function overlaps(a, b) {
    return a.wall === b.wall && a.x < b.x + b.w + GAP && b.x < a.x + a.w + GAP && a.y < b.y + b.h + GAP && b.y < a.y + a.h + GAP;
  }
  function valid(h, op) {
    return inBounds(h, op) && !h.openings.some(o => o.id !== op.id && overlaps(o, op));
  }
  /** Найти свободное место на стене — от центра к краям. */
  function findSpot(h, op) {
    const len = wallLen(h, op.wall);
    const center = (len - op.w) / 2;
    for (let d = 0; d <= len; d += 0.1) {
      for (const x of [center + d, center - d]) {
        const t = { ...op, x: r2(x) };
        if (valid(h, t)) return t;
      }
    }
    return null;
  }
  function add(h, wall, type) {
    const T = TYPES[type];
    const op = fit(h, { id: newId(), wall, type, w: T.w, h: T.h, x: 0, y: T.y });
    const spot = findSpot(h, op);
    if (spot) h.openings.push(spot);
    return spot;
  }
  /** После смены размеров дома: подогнать проёмы, а что не помещается — убрать. */
  function reflow(h) {
    const keep = [], removed = [];
    const all = h.openings; h.openings = keep;
    for (const op of all) {
      fit(h, op);
      if (valid(h, op)) { keep.push(op); continue; }
      const s = findSpot(h, op);
      if (s) keep.push(Object.assign(op, s)); else removed.push(op);
    }
    return removed;
  }
  function defaults(h) {
    h.openings = [];
    add(h, 'front', 'door');
    const L = h.L, W = h.W;
    // окна фасада по сторонам от двери
    const win = TYPES.window;
    [[L * 0.2], [L * 0.8]].forEach(([c]) => { const op = fit(h, { id: newId(), wall: 'front', type: 'window', w: win.w, h: win.h, x: c - win.w / 2, y: win.y }); if (valid(h, op)) h.openings.push(op); });
    [0.25, 0.5, 0.75].forEach(k => { const op = fit(h, { id: newId(), wall: 'back', type: 'window', w: win.w, h: win.h, x: L * k - win.w / 2, y: win.y }); if (valid(h, op)) h.openings.push(op); });
    ['left', 'right'].forEach(w => add(h, w, 'window'));
    return h;
  }
  function areas(h) {
    const walls = 2 * (h.L + h.W) * h.H;
    const gables = h.gables ? h.W * h.roofH : 0;
    const open = h.openings.reduce((s, o) => s + o.w * o.h, 0);
    return { walls, gables, open, net: Math.max(0, walls + gables - open) };
  }
  const PLURAL = { window: ['окно', 'окна', 'окон'], panoramic: ['панорамное окно', 'панорамных окна', 'панорамных окон'], door: ['дверь', 'двери', 'дверей'], gate: ['ворота', 'ворот', 'ворот'] };
  const plural = (n, f) => f[(n % 10 === 1 && n % 100 !== 11) ? 0 : (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20)) ? 1 : 2];
  function summary(h) {
    return Object.keys(PLURAL).map(t => { const n = h.openings.filter(o => o.type === t).length; return n ? `${n} ${plural(n, PLURAL[t])}` : ''; }).filter(Boolean).join(', ');
  }
  function create() {
    return defaults({ L: +CFG.L || 10, W: +CFG.W || 8, H: +CFG.H || 3, roofH: CFG.roofH == null ? 2.2 : +CFG.roofH, gables: CFG.gables !== false, openings: [] });
  }

  window.HouseModel = { WALLS, TYPES, EDGE, TOP, GAP, wallLen, fit, valid, add, reflow, defaults, areas, summary, create, newId };
})();
