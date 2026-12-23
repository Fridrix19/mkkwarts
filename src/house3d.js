/* 3D-конструктор дома (Three.js). Собирается в assets/js/house3d.min.js:
   npx esbuild src/house3d.js --bundle --minify --format=iife --outfile=assets/js/house3d.min.js
   Модель дома (размеры, проёмы, проверки) — в assets/js/house-model.js (window.HouseModel). */
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

const HM = () => window.HouseModel;
// Развёртка кирпича: лицо стены — (x, y); торцы и откосы — горизонтальные ряды, как на углу настоящей кладки.
const brickUV = {
  generateTopUV(g, v, a, b, c) {
    return [a, b, c].map(i => new THREE.Vector2(v[i * 3], v[i * 3 + 1]));
  },
  generateSideWallUV(g, v, a, b, c, d) {
    const P = [a, b, c, d].map(i => [v[i * 3], v[i * 3 + 1], v[i * 3 + 2]]);
    const vertical = Math.abs(P[0][1] - P[1][1]) > Math.abs(P[0][0] - P[1][0]);
    // на углу ряд продолжается с лица стены за угол без шва
    return P.map(p => vertical ? new THREE.Vector2(p[0] + (p[0] > 0.5 ? 1 : -1) * (D - p[2]), p[1]) : new THREE.Vector2(p[0], p[1] + p[2]));
  },
};
const D = 0.3;          // толщина облицованной стены, м
const PLINTH = 0.35;    // высота цоколя, м
const OVER = 0.45;      // свес крыши, м

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/* Жесты не должны «ловить» страницу: одним пальцем вверх-вниз листается сайт, вбок крутится модель,
   двумя пальцами — масштаб. Колесо мыши приближает только после клика по модели (или с Ctrl). */
function pageFriendly(el) {
  let active = false, full = false;
  const apply = () => { el.style.touchAction = full ? 'none' : 'pan-y'; };
  apply();
  el.addEventListener('pointerdown', () => { active = true; });
  el.addEventListener('pointerleave', () => { active = false; });
  el.addEventListener('wheel', e => { if (!active && !full && !e.ctrlKey) e.stopImmediatePropagation(); }, { capture: true });
  const two = e => { if (e.touches.length > 1) e.preventDefault(); };
  el.addEventListener('touchstart', two, { passive: false }); el.addEventListener('touchmove', two, { passive: false });
  return { setFull(v) { full = v; apply(); } };
}

function mount(container, cb) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = canvasTex(4, 256, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#8fb8db'); g.addColorStop(0.55, '#d8e6ef'); g.addColorStop(1, '#eef2ef');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
  });
  scene.fog = new THREE.Fog(0xdfe8ec, 45, 110);

  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 400);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.dampingFactor = 0.08;
  controls.enablePan = false;
  controls.maxPolarAngle = Math.PI / 2 - 0.04;
  controls.minPolarAngle = 0.15;
  controls.rotateSpeed = 0.7;
  const gestures = pageFriendly(renderer.domElement);

  scene.add(new THREE.HemisphereLight(0xe4eef8, 0x5f7046, 1.25));
  const sun = new THREE.DirectionalLight(0xfff3e2, 2.3);
  sun.position.set(14, 22, 16);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18, near: 1, far: 70 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  scene.add(sun);

  // земля
  const grassTex = canvasTex(256, 256, (x, w, h) => {
    x.fillStyle = '#76904f'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 5000; i++) { x.fillStyle = `rgba(${40 + Math.random() * 60 | 0},${80 + Math.random() * 60 | 0},${30 + Math.random() * 30 | 0},0.35)`; x.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
  });
  grassTex.wrapS = grassTex.wrapT = THREE.RepeatWrapping; grassTex.repeat.set(40, 40);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(120, 64), new THREE.MeshStandardMaterial({ map: grassTex, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

  // материалы
  const brickMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92 });
  const plasterMat = new THREE.MeshStandardMaterial({ color: 0xe8e2d8, roughness: 0.95 });
  const plinthMat = new THREE.MeshStandardMaterial({ color: 0x9c9890, roughness: 0.95 });
  const roofTex = canvasTex(64, 256, (x, w, h) => {
    x.fillStyle = '#3d3431'; x.fillRect(0, 0, w, h);
    const g = x.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, 'rgba(255,255,255,0.10)'); g.addColorStop(0.5, 'rgba(0,0,0,0.0)'); g.addColorStop(1, 'rgba(0,0,0,0.35)');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 64) { x.fillStyle = 'rgba(0,0,0,0.35)'; x.fillRect(0, y, w, 6); x.fillStyle = 'rgba(255,255,255,0.06)'; x.fillRect(0, y + 6, w, 3); }
  });
  roofTex.wrapS = roofTex.wrapT = THREE.RepeatWrapping;
  const roofMat = new THREE.MeshStandardMaterial({ map: roofTex, roughness: 0.55, metalness: 0.25 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x352d2a, roughness: 0.6 });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0xf3f1ec, roughness: 0.5 });
  const frameSel = new THREE.MeshStandardMaterial({ color: 0xd4603a, roughness: 0.5, emissive: 0x5a1a08 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x2b3d4f, roughness: 0.08, metalness: 0.7 });
  const doorMat = new THREE.MeshStandardMaterial({ color: 0x4a3226, roughness: 0.7 });
  const gateMat = new THREE.MeshStandardMaterial({ color: 0x6c6a66, roughness: 0.55, metalness: 0.3 });
  const sillMat = new THREE.MeshStandardMaterial({ color: 0xd8d5cf, roughness: 0.4, metalness: 0.4 });

  const houseGroup = new THREE.Group(); scene.add(houseGroup);
  let house = null, selected = null, wallGroups = {}, openingMeshes = [];

  function wallTransform(h, wall) {
    const g = new THREE.Group();
    if (wall === 'front') { g.position.set(-h.L / 2, PLINTH, h.W / 2 - D); }
    if (wall === 'back') { g.position.set(h.L / 2, PLINTH, -h.W / 2 + D); g.rotation.y = Math.PI; }
    if (wall === 'right') { g.position.set(h.L / 2 - D, PLINTH, h.W / 2); g.rotation.y = Math.PI / 2; }
    if (wall === 'left') { g.position.set(-h.L / 2 + D, PLINTH, -h.W / 2); g.rotation.y = -Math.PI / 2; }
    return g;
  }

  function box(w, h, d, mat, x, y, z, shadow = true) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z); m.castShadow = shadow; m.receiveShadow = true; return m;
  }

  function openingVisual(op) {
    const g = new THREE.Group();
    const f = op.type === 'gate' ? 0.06 : 0.07; // профиль рамы
    const z = D - 0.09;
    const mat = op.id === selected ? frameSel : frameMat;
    const cx = op.x + op.w / 2, cy = op.y + op.h / 2;
    // откосы (внутренняя «коробка» проёма)
    const rev = new THREE.MeshStandardMaterial({ color: 0xcfc9bf, roughness: 0.9 });
    g.add(box(op.w, 0.02, D, rev, cx, op.y + op.h - 0.01, D / 2, false));
    g.add(box(0.02, op.h, D, rev, op.x + 0.01, cy, D / 2, false));
    g.add(box(0.02, op.h, D, rev, op.x + op.w - 0.01, cy, D / 2, false));
    // заполнение
    if (op.type === 'door') {
      g.add(box(op.w - 2 * f, op.h - f, 0.05, doorMat, cx, op.y + (op.h - f) / 2, z - 0.02));
      g.add(box(0.04, 0.18, 0.05, sillMat, op.x + op.w - f - 0.12, op.y + op.h * 0.48, z + 0.03));
      g.add(box(op.w * 0.35, op.h * 0.3, 0.02, glassMat, cx, op.y + op.h * 0.72, z + 0.01));
    } else if (op.type === 'gate') {
      g.add(box(op.w - 2 * f, op.h - f, 0.05, gateMat, cx, op.y + (op.h - f) / 2, z - 0.02));
      for (let i = 1; i < 6; i++) g.add(box(op.w - 2 * f, 0.015, 0.02, trimMat, cx, op.y + (op.h - f) * i / 6, z + 0.015, false));
    } else {
      g.add(box(op.w - 2 * f, op.h - 2 * f, 0.02, glassMat, cx, cy, z - 0.02, false));
      // импосты
      if (op.w > 0.9) g.add(box(f * 0.8, op.h - 2 * f, 0.06, mat, cx, cy, z));
      if (op.type === 'panoramic' && op.w > 1.8) { g.add(box(f * 0.8, op.h - 2 * f, 0.06, mat, op.x + op.w / 4, cy, z)); g.add(box(f * 0.8, op.h - 2 * f, 0.06, mat, op.x + op.w * 3 / 4, cy, z)); }
      // отлив
      g.add(box(op.w + 0.08, 0.025, 0.14, sillMat, cx, op.y - 0.01, D + 0.04));
    }
    // рама
    g.add(box(op.w, f, 0.07, mat, cx, op.y + op.h - f / 2, z));
    g.add(box(f, op.h, 0.07, mat, op.x + f / 2, cy, z));
    g.add(box(f, op.h, 0.07, mat, op.x + op.w - f / 2, cy, z));
    if (op.type !== 'door' && op.type !== 'gate') g.add(box(op.w, f, 0.07, mat, cx, op.y + f / 2, z));
    g.userData.opId = op.id;
    g.traverse(o => { o.userData.opId = op.id; });
    return g;
  }

  function buildWall(h, wall) {
    const len = HM().wallLen(h, wall);
    const g = wallTransform(h, wall);
    // торцевые стены встают между фасадной и задней (углы закрывают длинные стены — без мерцания)
    const side = wall === 'left' || wall === 'right';
    const x0 = side ? D : 0, x1 = side ? len - D : len;
    const shape = new THREE.Shape();
    shape.moveTo(x0, 0); shape.lineTo(x1, 0); shape.lineTo(x1, h.H); shape.lineTo(x0, h.H); shape.closePath();
    h.openings.filter(o => o.wall === wall).forEach(o => {
      const p = new THREE.Path();
      p.moveTo(o.x, o.y); p.lineTo(o.x, o.y + o.h); p.lineTo(o.x + o.w, o.y + o.h); p.lineTo(o.x + o.w, o.y); p.closePath();
      shape.holes.push(p);
    });
    const geo = new THREE.ExtrudeGeometry(shape, { depth: D, bevelEnabled: false, UVGenerator: brickUV });
    const mesh = new THREE.Mesh(geo, brickMat);
    mesh.castShadow = mesh.receiveShadow = true; mesh.userData.wall = wall;
    g.add(mesh);
    // фронтон на торцевых стенах
    if ((wall === 'left' || wall === 'right') && h.roofH > 0) {
      const t = new THREE.Shape();
      t.moveTo(0, h.H); t.lineTo(len, h.H); t.lineTo(len / 2, h.H + h.roofH); t.closePath();
      const gm = new THREE.Mesh(new THREE.ExtrudeGeometry(t, { depth: D, bevelEnabled: false, UVGenerator: brickUV }), h.gables ? brickMat : plasterMat);
      gm.castShadow = gm.receiveShadow = true; gm.userData.wall = wall;
      g.add(gm);
    }
    h.openings.filter(o => o.wall === wall).forEach(o => { const v = openingVisual(o); g.add(v); openingMeshes.push(v); });
    g.userData.wall = wall;
    return g;
  }

  function buildRoof(h) {
    const g = new THREE.Group();
    const top = PLINTH + h.H;
    const half = h.W / 2 + OVER;
    const slope = h.roofH / (h.W / 2);
    const drop = OVER * slope;
    const len = Math.hypot(half, h.roofH + drop);
    const ang = Math.atan2(h.roofH + drop, half);
    const L = h.L + 2 * OVER;
    const th = 0.09;
    for (const s of [1, -1]) {
      const geo = new THREE.BoxGeometry(L, th, len);
      const uv = geo.attributes.uv; // ребра металлочерепицы: повтор по длине и по скату
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * L / 0.35, uv.getY(i) * len / 0.35);
      const m = new THREE.Mesh(geo, roofMat);
      m.castShadow = m.receiveShadow = true;
      m.rotation.x = s * ang;
      m.position.set(0, top + h.roofH - (h.roofH + drop) / 2 + th, s * half / 2);
      g.add(m);
    }
    // конёк
    g.add(box(L, 0.12, 0.28, trimMat, 0, top + h.roofH + th + 0.04, 0));
    // ветровые планки по фронтонам
    for (const sx of [1, -1]) for (const s of [1, -1]) {
      const b = box(0.06, 0.22, len, trimMat, sx * (L / 2), top + h.roofH - (h.roofH + drop) / 2 + th - 0.04, s * half / 2);
      b.rotation.x = s * ang; g.add(b);
    }
    // водостоки вдоль длинных сторон
    for (const s of [1, -1]) {
      const gut = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, L, 12), trimMat);
      gut.rotation.z = Math.PI / 2; gut.position.set(0, top - drop + 0.02, s * (half + 0.02)); gut.castShadow = true; g.add(gut);
    }
    return g;
  }

  function build() {
    houseGroup.clear(); wallGroups = {}; openingMeshes = [];
    const h = house;
    houseGroup.add(box(h.L + 0.06, PLINTH, h.W + 0.06, plinthMat, 0, PLINTH / 2, 0));
    for (const w of HM().WALLS) { const g = buildWall(h, w.id); wallGroups[w.id] = g; houseGroup.add(g); }
    // перекрытие сверху, чтобы через окна не просвечивало небо
    houseGroup.add(box(h.L - 0.02, 0.05, h.W - 0.02, plasterMat, 0, PLINTH + h.H - 0.02, 0, false));
    houseGroup.add(buildRoof(h));
    const floor = box(h.L - 2 * D, 0.02, h.W - 2 * D, new THREE.MeshStandardMaterial({ color: 0x4a403a }), 0, PLINTH, 0, false);
    houseGroup.add(floor);
    houseGroup.updateMatrixWorld(true);
  }

  // ---- камера ----
  let fitted = false;
  function frame(viewName, instant) {
    const h = house;
    const size = Math.max(h.L, h.W, h.H + h.roofH + PLINTH);
    const dist = (size * 1.35 + 3.5) * Math.max(1, 1.4 / camera.aspect);
    const ty = (PLINTH + h.H + h.roofH) * 0.38;
    const dirs = { front: [0, 0.18, 1], right: [1, 0.18, 0], back: [0, 0.18, -1], left: [-1, 0.18, 0], iso: [0.8, 0.3, 1] };
    const d = new THREE.Vector3(...(dirs[viewName] || dirs.iso)).normalize().multiplyScalar(dist);
    const target = new THREE.Vector3(0, ty, 0);
    lastView = viewName;
    controls.minDistance = Math.hypot(h.L, h.W) / 2 + 0.9; controls.maxDistance = dist * 1.7;
    if (instant) { camera.position.copy(target).add(d); controls.target.copy(target); controls.update(); return; }
    anim = { t: 0, from: camera.position.clone(), to: target.clone().add(d), tFrom: controls.target.clone(), tTo: target };
  }
  let anim = null, lastView = 'iso';
  function zoom(k) {
    const v = camera.position.clone().sub(controls.target);
    const d = Math.max(controls.minDistance, Math.min(controls.maxDistance, v.length() * k));
    anim = { t: 0, from: camera.position.clone(), to: controls.target.clone().add(v.setLength(d)), tFrom: controls.target.clone(), tTo: controls.target.clone() };
  }

  // ---- перетаскивание проёмов ----
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  let drag = null, downAt = null;
  function setNdc(e) {
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
  }
  function hitOpening() {
    const hits = ray.intersectObjects(openingMeshes, true);
    return hits.length ? hits[0].object.userData.opId : null;
  }
  function wallLocalHit(wall) {
    const g = wallGroups[wall];
    const n = new THREE.Vector3(0, 0, 1).applyQuaternion(g.getWorldQuaternion(new THREE.Quaternion()));
    const p = g.localToWorld(new THREE.Vector3(0, 0, D));
    const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(n, p);
    const out = new THREE.Vector3();
    if (!ray.ray.intersectPlane(plane, out)) return null;
    return g.worldToLocal(out);
  }
  const el = renderer.domElement;
  el.addEventListener('pointerdown', e => {
    setNdc(e); downAt = { x: e.clientX, y: e.clientY };
    anim = null;
    const id = hitOpening();
    // пальцем проёмы не двигаем: на телефоне люди крутят дом и случайно сдвигали окна. Касание только выделяет.
    if (!id || e.pointerType === 'touch') return;
    const op = house.openings.find(o => o.id === id);
    const lp = wallLocalHit(op.wall);
    if (!lp) return;
    drag = { op, dx: lp.x - op.x, dy: lp.y - op.y, start: { x: op.x, y: op.y }, moved: false };
    controls.enabled = false;
    el.setPointerCapture(e.pointerId);
    select(id, true);
  });
  el.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return;
    setNdc(e);
    if (!drag) { el.style.cursor = hitOpening() ? 'grab' : ''; return; }
    el.style.cursor = 'grabbing';
    const lp = wallLocalHit(drag.op.wall); if (!lp) return;
    const t = HM().fit(house, { ...drag.op, x: lp.x - drag.dx, y: drag.op.type === 'door' || drag.op.type === 'gate' ? drag.op.y : lp.y - drag.dy });
    if (HM().valid(house, t) && (t.x !== drag.op.x || t.y !== drag.op.y)) {
      drag.op.x = t.x; drag.op.y = t.y; drag.moved = true;
      rebuildWall(drag.op.wall);
      cb.onChange && cb.onChange(drag.op, true);
    }
  });
  const end = e => {
    if (drag) {
      if (drag.moved) cb.onChange && cb.onChange(drag.op, false);
      drag = null; controls.enabled = true; el.style.cursor = '';
    } else if (downAt && e.type === 'pointerup' && Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) < (e.pointerType === 'touch' ? 10 : 5)) {
      setNdc(e); const id = hitOpening();
      if (id && e.pointerType === 'touch') select(id, true); else if (!id && selected) select(null, true);
    }
    downAt = null;
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);

  function rebuildWall(wall) {
    const old = wallGroups[wall];
    openingMeshes = openingMeshes.filter(m => !isChild(m, old));
    houseGroup.remove(old);
    old.traverse(o => { if (o.geometry) o.geometry.dispose(); });
    const g = buildWall(house, wall); wallGroups[wall] = g; houseGroup.add(g); g.updateMatrixWorld(true);
  }
  function isChild(o, root) { while (o) { if (o === root) return true; o = o.parent; } return false; }

  function select(id, fromScene) {
    if (selected === id) return;
    const prev = selected; selected = id;
    const walls = new Set(house.openings.filter(o => o.id === prev || o.id === id).map(o => o.wall));
    walls.forEach(rebuildWall);
    if (fromScene && cb.onSelect) cb.onSelect(id);
  }

  // ---- размер и цикл отрисовки ----
  function resize() {
    const w = container.clientWidth, h = container.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(container);
  let running = true, visible = true;
  new IntersectionObserver(es => { visible = es[0].isIntersecting; }).observe(container);
  function loop() {
    if (!running) return;
    requestAnimationFrame(loop);
    if (!visible) return;
    if (anim) {
      anim.t = Math.min(1, anim.t + 0.045);
      const k = 1 - Math.pow(1 - anim.t, 3);
      camera.position.lerpVectors(anim.from, anim.to, k);
      controls.target.lerpVectors(anim.tFrom, anim.tTo, k);
      if (anim.t >= 1) anim = null;
    }
    controls.update();
    renderer.render(scene, camera);
  }

  let texKey = '';
  return {
    setHouse(h, opts) {
      const first = !house;
      house = h; build();
      if (first) resize();
      if (first || (opts && opts.reframe)) frame((opts && opts.view) || 'iso', first);
      if (first) loop();
    },
    setMaterial(o) {
      const key = JSON.stringify([o.palette, o.series && o.series.id, o.mortar, (o.grads || []).map(g => g.color), !!window.Bricks.relief]);
      if (key === texKey) return; texKey = key;
      const ppm = 280;
      const c = window.Bricks.wallTexture({ ...o, ppm, wPx: 5 * ppm, hPx: 3 * ppm, seed: 5, tile: true });
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = renderer.capabilities.getMaxAnisotropy();
      t.repeat.set(1 / c.metersW, 1 / c.metersH);
      if (brickMat.map) brickMat.map.dispose();
      brickMat.map = t; brickMat.needsUpdate = true;
    },
    view(name) { frame(name); },
    zoom,
    /** Полноэкранный режим на телефоне: все жесты — модели; кадр подгоняем под новый размер. */
    setFull(v) { gestures.setFull(v); setTimeout(() => { resize(); frame(lastView); }, 60); },
    select(id) { select(id, false); },
    rebuild() { build(); },
    snapshot() { renderer.render(scene, camera); return renderer.domElement.toDataURL('image/jpeg', 0.85); },
    dispose() { running = false; renderer.dispose(); },
  };
}

/* ---------- один кирпич и лист на сетке ---------- */
const hash = (x, y, s) => { const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };
function noise(x, y, s) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const rgb = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };

function mountBrick(container, opts) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
  container.appendChild(renderer.domElement);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(28, 1, 0.1, 200);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.enablePan = false; controls.rotateSpeed = 0.8;
  pageFriendly(renderer.domElement);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x7a6c60, 1.7));
  const key = new THREE.DirectionalLight(0xfff1df, 4); key.position.set(-7, 5, 3.2); scene.add(key); // скользящий свет: рельеф читается
  const rim = new THREE.DirectionalLight(0xdfe9ff, 0.9); rim.position.set(6, -2, 5); scene.add(rim);

  const root = new THREE.Group(); scene.add(root);
  let data = null, mode = 'one', bend = 0, parts = [], width = 2.4, touched = false;
  const still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  renderer.domElement.addEventListener('pointerdown', () => { touched = true; });

  let grain = null, waiting = !!opts.relief; // первый показ — сразу с рельефом
  if (opts.relief) { const im = new Image(); im.onload = () => { grain = im; readHeights(); waiting = false; if (data) { resize(); build(true); } };
    im.onerror = () => { waiting = false; if (data) { resize(); build(true); } }; im.src = opts.relief; }

  // Высоты берём с того же снимка: тёмные складки — впадины, светлое — выступы.
  let H = null; const HW = 256, HH = 69;
  function readHeights() {
    const c = document.createElement('canvas'); c.width = HW; c.height = HH; const x = c.getContext('2d', { willReadFrequently: true });
    x.imageSmoothingQuality = 'high'; x.drawImage(grain, 0, 0, HW, HH);
    const d = x.getImageData(0, 0, HW, HH).data, a = new Float32Array(HW * HH); H = new Float32Array(HW * HH);
    for (let i = 0; i < a.length; i++) a[i] = d[i * 4] / 255;
    for (let y = 0; y < HH; y++) for (let q = 0; q < HW; q++) { // сглаживаем зерно, оставляем складки
      let sum = 0, n = 0;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const yy = y + dy, xx = q + dx; if (yy >= 0 && yy < HH && xx >= 0 && xx < HW) { sum += a[yy * HW + xx]; n++; } }
      H[y * HW + q] = sum / n;
    }
  }
  const heightAt = (u, v) => H ? H[Math.min(HH - 1, Math.max(0, Math.round((1 - v) * (HH - 1)))) * HW + Math.min(HW - 1, Math.max(0, Math.round(u * (HW - 1))))] : 0.5;

  /** Цвет кирпича: оттенки палитры перетекают друг в друга, впадины темнее, сверху — снимок настоящего зерна. */
  function texture(seed, wCm, hCm, px) {
    const w = px, h = Math.max(16, Math.round(px * hCm / wCm)), sw = 128, sh = Math.max(8, Math.round(128 * hCm / wCm));
    const pal = data.palette.length ? data.palette : [{ c: '#8a5a44', w: 1 }];
    const tot = pal.reduce((s, p) => s + (p.w || 1), 0);
    const pick = r => { let t = r * tot; for (const p of pal) { t -= p.w || 1; if (t <= 0) return rgb(p.c); } return rgb(pal[0].c); };
    const A = pick(hash(seed, 1, 2)), B = pick(hash(seed, 7, 4));
    const small = document.createElement('canvas'); small.width = sw; small.height = sh;
    const sx = small.getContext('2d'), id = sx.createImageData(sw, sh);
    const g = (data.grads || []).length ? rgb(data.grads[seed % data.grads.length].color) : null;
    for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
      const cx = x / sw * wCm, cy = (1 - y / sh) * hCm, i = (y * sw + x) * 4;
      const m = Math.max(0, Math.min(1, noise(cx * 0.35, cy * 0.5, seed + 20) * 1.5 - 0.35)) * 0.8;
      const shade = 0.96 + 0.16 * noise(cx * 0.8, cy * 1.2, seed + 11);
      let gk = 0;
      if (g) gk = Math.max(0, Math.min(0.9, 1.15 - x / sw * 2 + noise(cx * 0.6, cy * 0.8, seed + 40) * 0.5));
      for (let c = 0; c < 3; c++) { let v = A[c] + (B[c] - A[c]) * m; v += ((g ? g[c] : v) - v) * gk; id.data[i + c] = Math.min(255, v * shade); }
      id.data[i + 3] = 255;
    }
    sx.putImageData(id, 0, 0);
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
    x.imageSmoothingQuality = 'high'; x.drawImage(small, 0, 0, w, h);
    if (grain) { x.globalCompositeOperation = 'overlay'; x.globalAlpha = 0.85; x.drawImage(grain, 0, 0, w, h); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    return t;
  }
  let bump = null;
  function bumpTex() {
    if (!grain) return null;
    if (!bump) { bump = new THREE.Texture(grain); bump.needsUpdate = true; }
    return bump;
  }

  function brickMesh(w, h, x0, y0, seed, mat, nx) {
    const T = 0.045;
    const geo = new THREE.BoxGeometry(w, h, T, nx, Math.max(4, Math.round(nx * h / w)), 1);
    const p = geo.attributes.position, uv = geo.attributes.uv;
    const fx = seed % 2, fy = seed % 3 === 1; // соседние кирпичи листа не повторяют друг друга
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i);
      const u = fx ? x / w + 0.5 : 0.5 - x / w, v = fy ? 0.5 - y / h : y / h + 0.5; uv.setXY(i, u, v);
      if (p.getZ(i) > 0) {
        const cx = (x + w / 2) * 10, cy = (y + h / 2) * 10;
        const edge = Math.min(w / 2 - Math.abs(x), h / 2 - Math.abs(y)) * 10;       // к краю кирпич тоньше и неровный
        const chip = Math.min(1, 0.35 + edge / (0.25 + 0.5 * noise(cx * 1.3, cy * 1.3, seed + 60)));
        p.setZ(i, T / 2 + (0.02 + 0.07 * (heightAt(u, v) - 0.3)) * chip - 0.012 * (1 - chip));
      }
      p.setX(i, p.getX(i) + x0); p.setY(i, y + y0);
    }
    const m = new THREE.Mesh(geo, mat); m.userData.base = p.array.slice(); root.add(m); parts.push(m);
  }

  function clear() { parts.forEach(m => { m.geometry.dispose(); if (m.material.map) m.material.map.dispose(); m.material.dispose(); }); root.clear(); parts = []; }

  function build(reframe) {
    clear();
    const bw = (data.series.brick_w || 240) / 100, bh = (data.series.brick_h || 71) / 100, j = 0.11;
    const mat = (seed, px) => new THREE.MeshStandardMaterial({ map: texture(seed, bw * 10, bh * 10, px), bumpMap: bumpTex(), bumpScale: 2.2, roughness: 0.62, metalness: 0.02 });
    if (mode === 'one') { width = bw; brickMesh(bw, bh, 0, 0, 3, mat(3, 1024), 260); } else {
      const rows = Math.max(4, Math.min(8, Math.round(4.2 / (bh + j)))), cols = 3;
      const mats = [1, 2, 3, 4, 5, 6].map(s => mat(s, 512));
      width = cols * (bw + j) + bw / 2;
      const H = rows * (bh + j);
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const seed = 1 + (r * 5 + c * 2) % 6;
        brickMesh(bw, bh, -width / 2 + bw / 2 + c * (bw + j) + (r % 2 ? bw / 2 : 0) + j / 2, -H / 2 + (r + 0.5) * (bh + j), seed, mats[seed - 1], 46);
      }
      const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d');
      x.fillStyle = '#efe8da'; x.fillRect(0, 0, 64, 13); x.fillRect(0, 0, 13, 64); x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(13, 11, 51, 2); x.fillRect(11, 13, 2, 51);
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
      const mw = width - 0.06, mh = H - 0.04; t.repeat.set(Math.round(mw / 0.06), Math.round(mh / 0.06));
      const geo = new THREE.PlaneGeometry(mw, mh, 90, 1); geo.translate(0, 0, -0.026);
      const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: t, transparent: true, side: THREE.DoubleSide, roughness: 0.9 }));
      mesh.userData.base = geo.attributes.position.array.slice(); root.add(mesh); parts.push(mesh);
    }
    applyBend(); if (reframe) frame();
  }
  function applyBend() {
    const ang = bend * (mode === 'one' ? 1.5 : 2.4), k = ang / width;
    for (const m of parts) {
      const p = m.geometry.attributes.position, b = m.userData.base;
      for (let i = 0; i < p.count; i++) {
        const x = b[i * 3], z = b[i * 3 + 2];
        if (k < 1e-4) p.setXYZ(i, x, b[i * 3 + 1], z);
        else { const R = 1 / k, a = x * k; p.setXYZ(i, (R + z) * Math.sin(a), b[i * 3 + 1], (R + z) * Math.cos(a) - R * (1 + Math.cos(ang / 2)) / 2); }
      }
      p.needsUpdate = true; m.geometry.computeVertexNormals(); m.geometry.computeBoundingSphere();
    }
  }
  function frame() {
    const h = mode === 'one' ? 1.2 : 4.6;
    const d = Math.max(width / camera.aspect, h) * 0.5 / Math.tan(14 * Math.PI / 180) * (mode === 'one' ? 1.26 : 1.18);
    controls.minDistance = mode === 'one' ? 1.7 : 3; controls.maxDistance = d * 1.5;
    camera.position.set(-0.32, 0.3, 1).setLength(d); controls.target.set(0, 0, 0); controls.update();
  }
  function resize() {
    const w = container.clientWidth, h = container.clientHeight; if (!w || !h) return;
    const was = camera.aspect; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    if (data && Math.abs(was - camera.aspect) > 0.05) frame();
  }
  new ResizeObserver(resize).observe(container);
  let visible = true; new IntersectionObserver(es => { visible = es[0].isIntersecting; }).observe(container);
  (function loop(t) {
    requestAnimationFrame(loop); if (!visible || !data) return;
    if (!still) { const to = touched ? 0 : Math.sin((t || 0) / 1700) * 0.28; root.rotation.y += (to - root.rotation.y) * 0.06; }
    controls.update(); renderer.render(scene, camera);
    if (opts.onReady && parts.length) { opts.onReady(); opts.onReady = null; }
  })(0);
  return {
    set(o) { const first = !data; data = o; if (waiting) return; if (first) resize(); build(first); },
    mode(m) { mode = m; if (!waiting) build(true); },
    bend(v) { bend = v; touched = true; if (!waiting) applyBend(); },
  };
}

function supported() {
  try { const c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); } catch (e) { return false; }
}

window.House3D = { mount, mountBrick, supported };
window.dispatchEvent(new Event('house3d-ready'));
