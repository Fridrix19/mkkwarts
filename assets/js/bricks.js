/* Визуализация кирпичной стены и дома на canvas.
   Цвет каждого кирпича берётся из палитры цвета (data/colors.json → palette),
   поэтому любой новый цвет из админки сразу «примеряется» без отдельных картинок. */
(function () {
  'use strict';

  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hex2rgb(h) {
    h = h.replace('#', '');
    if (h.length === 3) h = h.split('').map(c => c + c).join('');
    const n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rgba = (c, a) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
  function jitter(c, k) { return c.map(v => clamp(v * (1 + k), 0, 255)); }

  let noiseCache = {};
  function noiseTile(size, strength) {
    const key = size + ':' + strength;
    if (noiseCache[key]) return noiseCache[key];
    const c = document.createElement('canvas'); c.width = c.height = size;
    const x = c.getContext('2d'); const img = x.createImageData(size, size); const r = rng(7 + size);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = r();
      const light = v > 0.5;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = light ? 255 : 0;
      img.data[i + 3] = Math.abs(v - 0.5) * 2 * strength * 255 * (r() < 0.6 ? 1 : 0.3);
    }
    x.putImageData(img, 0, 0);
    return (noiseCache[key] = c);
  }

  /** Снимок рельефа настоящего кирпича: накладывается на каждый кирпич, когда он достаточно крупный. */
  let reliefImg = null;
  function loadRelief(src) {
    return new Promise(res => { const im = new Image(); im.onload = () => { reliefImg = im; res(true); }; im.onerror = () => res(false); im.src = src; });
  }

  /** Текстура кладки: возвращает canvas размера wPx × hPx. */
  function wallTexture(o) {
    const { palette, series, mortar, grads, ppm, seed } = o;
    let { wPx, hPx } = o;
    const pal = (palette && palette.length ? palette : [{ c: '#8a5a44', w: 1 }]).map(p => ({ c: hex2rgb(p.c), w: p.w || 1 }));
    const totalW = pal.reduce((s, p) => s + p.w, 0);
    const pick = r => { let t = r() * totalW; for (const p of pal) { t -= p.w; if (t <= 0) return p.c; } return pal[0].c; };
    const gr = (grads || []).map(g => hex2rgb(g.color));

    const jMM = 11; // шов, мм
    let cell = (series.brick_w + jMM) / 1000 * ppm;
    let step = (series.brick_h + jMM) / 1000 * ppm;
    let cols = 0, rows;
    if (o.tile) {
      // бесшовная плитка: целое число кирпичей по ширине и чётное число рядов по высоте
      cell = Math.max(4, Math.round(cell)); step = Math.max(3, Math.round(step));
      cols = Math.max(2, Math.round(wPx / cell)); rows = Math.max(2, 2 * Math.round(hPx / step / 2));
      wPx = cols * cell; hPx = rows * step;
    } else rows = Math.ceil(hPx / step) + 1;
    const j = Math.max(1, jMM / 1000 * ppm);
    const bw = cell - j, bh = step - j;

    const bricks = document.createElement('canvas'); bricks.width = wPx; bricks.height = hPx;
    const b = bricks.getContext('2d');
    const relief = bh > 7;
    const base0 = (seed || 1) * 7919;
    for (let row = 0; row < rows; row++) {
      const y = hPx - (row + 1) * step + j / 2;
      const off = (row % 2) ? cell / 2 : (o.tile ? 0 : rng(base0 + row)() * 0.08 * bw);
      for (let i = -1; -off + i * cell < wPx; i++) {
        const x = -off + i * cell;
        const col = cols ? ((i % cols) + cols) % cols : i + 1;
        const r = rng(base0 + row * 1009 + col * 31 + 17); // один и тот же кирпич на стыке плитки
        const base = jitter(pick(r), (r() - 0.5) * 0.14);
        b.fillStyle = rgba(base, 1);
        b.fillRect(x, y, bw, bh);
        // Градиент / обжиг: часть кирпичей темнее или в другом оттенке с одного края.
        if (gr.length && r() < 0.5) {
          const g = gr[(r() * gr.length) | 0];
          const fromLeft = r() < 0.5;
          const len = bw * (0.3 + r() * 0.6);
          const x0 = fromLeft ? x : x + bw, x1 = fromLeft ? x + len : x + bw - len;
          const lg = b.createLinearGradient(x0, 0, x1, 0);
          const a = 0.65 + r() * 0.3;
          lg.addColorStop(0, rgba(g, a)); lg.addColorStop(0.55, rgba(g, a * 0.45)); lg.addColorStop(1, rgba(g, 0));
          b.fillStyle = lg; b.fillRect(x, y, bw, bh);
          if (r() < 0.25) { b.fillStyle = rgba(g, 0.35 + r() * 0.3); b.fillRect(x, y, bw, bh); }
        }
        if (reliefImg && bh > 9) {
          b.save(); b.beginPath(); b.rect(x, y, bw, bh); b.clip();
          b.globalCompositeOperation = 'overlay'; b.globalAlpha = bh > 40 ? 0.75 : 0.5;
          const fx = r() < 0.5 ? -1 : 1, fy = r() < 0.5 ? -1 : 1, k = 1 + r() * 0.35;
          b.translate(x + bw / 2, y + bh / 2); b.scale(fx * k, fy * k);
          b.drawImage(reliefImg, -bw / 2, -bh / 2, bw, bh); b.restore();
        }
        if (relief) {
          b.fillStyle = 'rgba(255,255,255,0.10)'; b.fillRect(x, y, bw, Math.max(1, bh * 0.06));
          b.fillStyle = 'rgba(0,0,0,0.22)'; b.fillRect(x, y + bh - Math.max(1, bh * 0.07), bw, Math.max(1, bh * 0.07));
          // мягкая неровность поверхности
          const sg = b.createLinearGradient(x, y, x + bw, y + bh);
          sg.addColorStop(0, 'rgba(255,255,255,0.05)'); sg.addColorStop(1, 'rgba(0,0,0,0.08)');
          b.fillStyle = sg; b.fillRect(x, y, bw, bh);
        }
      }
    }
    // Фактура (зерно) только поверх кирпичей.
    b.globalCompositeOperation = 'source-atop';
    const grain = noiseTile(relief ? 192 : 96, relief ? 0.22 : 0.12);
    b.fillStyle = b.createPattern(grain, 'repeat');
    if (relief && ppm > 300) {
      b.save(); b.scale(1.6, 1.6); b.fillRect(0, 0, wPx, hPx); b.restore();
    } else b.fillRect(0, 0, wPx, hPx);
    b.globalCompositeOperation = 'source-over';

    const out = document.createElement('canvas'); out.width = wPx; out.height = hPx;
    const c = out.getContext('2d');
    c.fillStyle = mortar || '#d4cfc7'; c.fillRect(0, 0, wPx, hPx);
    c.fillStyle = c.createPattern(noiseTile(96, 0.1), 'repeat'); c.fillRect(0, 0, wPx, hPx);
    c.shadowColor = 'rgba(0,0,0,0.35)'; c.shadowOffsetY = Math.max(1, j * 0.5); c.shadowBlur = Math.max(1, j * 0.6);
    c.drawImage(bricks, 0, 0);
    out.metersW = cols ? cols * (series.brick_w + jMM) / 1000 : wPx / ppm;
    out.metersH = rows * (series.brick_h + jMM) / 1000;
    return out;
  }

  /* ---------- Сцена «дом» ---------- */
  const W = 1200, H = 760;

  function poly(ctx, pts) { ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); }

  function windowShape(ctx, x, y, w, h, opt) {
    opt = opt || {};
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(x - 3, y - 3, w + 6, h + 9); // откос
    ctx.fillStyle = '#f4f2ee'; ctx.fillRect(x, y, w, h);
    const g = ctx.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, '#6f8da6'); g.addColorStop(0.45, '#2c3c4c'); g.addColorStop(1, '#1d2731');
    const f = Math.max(3, w * 0.06);
    ctx.fillStyle = g; ctx.fillRect(x + f, y + f, w - 2 * f, h - 2 * f);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    poly(ctx, [[x + f, y + f], [x + f + (w - 2 * f) * 0.45, y + f], [x + f, y + f + (h - 2 * f) * 0.55]]); ctx.fill();
    ctx.fillStyle = '#f4f2ee';
    if (opt.split !== false) ctx.fillRect(x + w / 2 - f / 2, y + f, f, h - 2 * f);
    if (opt.door) {
      ctx.fillStyle = '#3b2a22'; ctx.fillRect(x + f, y + f, w - 2 * f, h - f);
      ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(x + f * 2, y + f * 2, w - 4 * f, h * 0.4);
      ctx.fillStyle = '#c9b28a'; ctx.fillRect(x + w - f * 3, y + h * 0.52, f * 0.8, f * 2.2);
    }
    ctx.fillStyle = '#e9e6e0'; ctx.fillRect(x - 4, y + h, w + 8, 4); // отлив
    ctx.restore();
  }

  function drawHouse(ctx, o) {
    const dpr = o.dpr || 1;
    ctx.save();
    // небо и земля
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#9ec3df'); sky.addColorStop(0.62, '#e5eef3'); sky.addColorStop(0.63, '#7f9a57'); sky.addColorStop(1, '#5c7a3c');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    // облака
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    [[150, 90, 60], [210, 80, 45], [960, 120, 70], [1030, 105, 50], [700, 60, 40]].forEach(([x, y, r]) => { ctx.beginPath(); ctx.ellipse(x, y, r * 1.6, r * 0.55, 0, 0, Math.PI * 2); ctx.fill(); });
    // дальний лес
    ctx.fillStyle = '#6f8b5a';
    ctx.beginPath(); ctx.moveTo(0, 480);
    for (let x = 0; x <= W; x += 40) ctx.lineTo(x, 455 + Math.sin(x * 0.03) * 14 + Math.sin(x * 0.11) * 6);
    ctx.lineTo(W, 480); ctx.closePath(); ctx.fill();

    const ppm = 46; // пикселей на метр (фасад)
    const frontW = 8 * ppm, wallH = 5.6 * ppm, gableH = 3.2 * ppm, plinth = 0.55 * ppm;
    const x0 = 190, yb = 640; // левый нижний угол фасада
    const yTop = yb - wallH, apexX = x0 + frontW / 2, apexY = yTop - gableH;
    const vx = 330, vy = -62; // вектор глубины (боковая стена ~11 м)

    // тень от дома
    ctx.fillStyle = 'rgba(30,40,20,0.28)';
    poly(ctx, [[x0 - 10, yb + 2], [x0 + frontW + vx + 40, yb + vy + 4], [x0 + frontW + vx + 120, yb + vy + 40], [x0 + 60, yb + 40]]); ctx.fill();

    const tex = (wM, hM, seed) => wallTexture({ ...o, ppm: ppm * dpr * 1.0, wPx: Math.ceil(wM * ppm * dpr), hPx: Math.ceil(hM * ppm * dpr), seed });

    // ---- боковая стена (уходит вправо) ----
    const sideLenPx = Math.hypot(vx, vy);
    const sideTex = tex(sideLenPx / ppm, (wallH) / ppm, 11);
    ctx.save();
    ctx.transform(vx / sideLenPx * (sideLenPx / (sideLenPx)), vy / sideLenPx, 0, 1, x0 + frontW, yTop);
    // локальные координаты: x — вдоль стены (0..sideLenPx), y — вниз (0..wallH)
    ctx.beginPath(); ctx.rect(0, 0, sideLenPx, wallH); ctx.clip();
    ctx.drawImage(sideTex, 0, 0, sideLenPx, wallH);
    const sh = ctx.createLinearGradient(0, 0, sideLenPx, 0);
    sh.addColorStop(0, 'rgba(0,0,0,0.30)'); sh.addColorStop(1, 'rgba(0,0,0,0.12)');
    ctx.fillStyle = sh; ctx.fillRect(0, 0, sideLenPx, wallH);
    // цоколь
    ctx.fillStyle = '#9a968f'; ctx.fillRect(0, wallH - plinth, sideLenPx, plinth);
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(0, wallH - plinth, sideLenPx, plinth);
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(0, 0, sideLenPx, 14); // тень от свеса
    // окна и дверь на боковой стене
    const s = sideLenPx / 11;
    windowShape(ctx, s * 1.2, wallH * 0.5, s * 1.5, s * 1.45);
    windowShape(ctx, s * 4.2, wallH - plinth - s * 2.25, s * 1.05, s * 2.25, { door: true, split: false });
    windowShape(ctx, s * 6.6, wallH * 0.5, s * 1.5, s * 1.45);
    windowShape(ctx, s * 1.2, wallH * 0.08, s * 1.5, s * 1.3);
    windowShape(ctx, s * 6.6, wallH * 0.08, s * 1.5, s * 1.3);
    windowShape(ctx, s * 9.0, wallH * 0.3, s * 1.0, s * 1.3, { split: false });
    ctx.restore();

    // ---- фасад с фронтоном ----
    const frontTex = tex(frontW / ppm, (wallH + gableH) / ppm, 5);
    ctx.save();
    poly(ctx, [[x0, yb], [x0, yTop], [apexX, apexY], [x0 + frontW, yTop], [x0 + frontW, yb]]); ctx.clip();
    ctx.drawImage(frontTex, x0, apexY, frontW, wallH + gableH);
    const lg = ctx.createLinearGradient(x0, apexY, x0 + frontW, yb);
    lg.addColorStop(0, 'rgba(255,240,220,0.10)'); lg.addColorStop(1, 'rgba(0,0,0,0.06)');
    ctx.fillStyle = lg; ctx.fillRect(x0, apexY, frontW, wallH + gableH);
    ctx.fillStyle = '#a5a19a'; ctx.fillRect(x0, yb - plinth, frontW, plinth);
    ctx.fillStyle = 'rgba(0,0,0,0.08)'; ctx.fillRect(x0, yb - plinth, frontW, 3);
    // тень под свесом крыши
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    poly(ctx, [[x0, yTop], [apexX, apexY], [x0 + frontW, yTop], [x0 + frontW, yTop + 14], [apexX, apexY + 16], [x0, yTop + 14]]); ctx.fill();
    ctx.restore();
    // окна фасада
    windowShape(ctx, x0 + ppm * 1.1, yb - plinth - ppm * 2.35, ppm * 2.0, ppm * 1.6);
    windowShape(ctx, x0 + frontW - ppm * 3.1, yb - plinth - ppm * 2.35, ppm * 2.0, ppm * 1.6);
    windowShape(ctx, x0 + ppm * 1.4, yTop + ppm * 0.9, ppm * 1.6, ppm * 1.45);
    windowShape(ctx, x0 + frontW - ppm * 3.0, yTop + ppm * 0.9, ppm * 1.6, ppm * 1.45);
    windowShape(ctx, apexX - ppm * 0.7, apexY + gableH * 0.45, ppm * 1.4, ppm * 1.2, { split: false });

    // ---- крыша ----
    const ov = 16; // свес
    const eaveL = [x0 - ov * 2.2, yTop + ov * 0.9], eaveR = [x0 + frontW + ov * 2.2, yTop + ov * 0.9];
    const apex = [apexX, apexY - ov];
    // правый скат, видимый сбоку
    const roofG = ctx.createLinearGradient(apex[0], apex[1], eaveR[0] + vx, eaveR[1] + vy);
    roofG.addColorStop(0, '#4a3f3b'); roofG.addColorStop(1, '#2e2725');
    ctx.fillStyle = roofG;
    poly(ctx, [apex, eaveR, [eaveR[0] + vx + 20, eaveR[1] + vy - 4], [apex[0] + vx + 20, apex[1] + vy - 4]]); ctx.fill();
    // волны металлочерепицы
    ctx.save();
    poly(ctx, [apex, eaveR, [eaveR[0] + vx + 20, eaveR[1] + vy - 4], [apex[0] + vx + 20, apex[1] + vy - 4]]); ctx.clip();
    ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 2;
    for (let t = 0.06; t < 1; t += 0.085) {
      const ax = apex[0] + (eaveR[0] - apex[0]) * t, ay = apex[1] + (eaveR[1] - apex[1]) * t;
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ax + vx + 20, ay + vy - 4); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.06)'; ctx.lineWidth = 1;
    for (let k = 0.04; k < 1; k += 0.045) {
      const bx = apex[0] + (vx + 20) * k, by = apex[1] + (vy - 4) * k;
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + eaveR[0] - apex[0], by + eaveR[1] - apex[1]); ctx.stroke();
    }
    ctx.restore();
    // конёк
    ctx.strokeStyle = '#26201e'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(apex[0], apex[1]); ctx.lineTo(apex[0] + vx + 20, apex[1] + vy - 4); ctx.stroke();
    // фронтонная доска (ветровая планка)
    ctx.strokeStyle = '#3a312e'; ctx.lineWidth = 9; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(eaveL[0], eaveL[1]); ctx.lineTo(apex[0], apex[1]); ctx.lineTo(eaveR[0], eaveR[1]); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(eaveL[0], eaveL[1] - 4); ctx.lineTo(apex[0], apex[1] - 4); ctx.lineTo(eaveR[0], eaveR[1] - 4); ctx.stroke();
    // водосток вдоль боковой стены
    ctx.strokeStyle = '#3a312e'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(eaveR[0], eaveR[1] + 2); ctx.lineTo(eaveR[0] + vx + 20, eaveR[1] + vy - 2); ctx.stroke();

    // ---- зелень ----
    const bush = (x, y, r, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x, y, r * 1.3, r, 0, 0, Math.PI * 2); ctx.fill(); };
    bush(x0 + 20, yb + 6, 26, '#4f6e33'); bush(x0 + 60, yb + 10, 20, '#5d7f3c');
    bush(x0 + frontW - 30, yb + 8, 24, '#4f6e33');
    bush(x0 + frontW + vx * 0.85, yb + vy * 0.85 + 6, 22, '#577838');
    // дерево справа
    ctx.fillStyle = '#5a4434'; ctx.fillRect(1085, 420, 14, 230);
    [[1092, 380, 80, '#4c6b30'], [1050, 430, 60, '#577a37'], [1135, 430, 58, '#456428'], [1092, 320, 58, '#5d8240']].forEach(([x, y, r, c]) => bush(x, y, r, c));
    // дорожка
    ctx.fillStyle = 'rgba(200,190,175,0.9)';
    poly(ctx, [[x0 + frontW + vx * 0.38 - 10, yb + vy * 0.38 + 2], [x0 + frontW + vx * 0.38 + 40, yb + vy * 0.38 + 2], [x0 + frontW + vx * 0.38 + 120, H], [x0 + frontW + vx * 0.38 - 40, H]]); ctx.fill();
    ctx.restore();
  }

  /* ---------- Сцена «стена крупно» ---------- */
  function drawWall(ctx, o) {
    const dpr = o.dpr || 1;
    const across = o.series.id === 'klinker' ? 5.2 : (o.series.id === 'rigel' ? 3.3 : 3.6);
    const ppm = W / ((o.series.brick_w + 11) / 1000 * across);
    const t = wallTexture({ ...o, ppm: ppm * dpr, wPx: W * dpr, hPx: H * dpr, seed: 3 });
    ctx.drawImage(t, 0, 0, W, H);
    // боковой свет
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, 'rgba(255,236,210,0.16)'); g.addColorStop(0.5, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.28)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const v = ctx.createRadialGradient(W * 0.4, H * 0.35, H * 0.2, W * 0.5, H * 0.5, W * 0.75);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.3)');
    ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
  }

  window.Bricks = {
    loadRelief,
    get relief() { return reliefImg; },
    W, H, wallTexture,
    render(canvas, scene, o) {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (canvas.width !== W * dpr) { canvas.width = W * dpr; canvas.height = H * dpr; }
      const ctx = canvas.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      (scene === 'wall' ? drawWall : drawHouse)(ctx, { ...o, dpr });
    }
  };
})();
