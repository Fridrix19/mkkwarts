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

function mount(container, cb) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  container.appendChild(renderer.domElement);
  renderer.domElement.style.touchAction = 'none';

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
    const dist = size * 1.55 + 4;
    const ty = (PLINTH + h.H + h.roofH) * 0.38;
    const dirs = { front: [0, 0.18, 1], right: [1, 0.18, 0], back: [0, 0.18, -1], left: [-1, 0.18, 0], iso: [0.8, 0.3, 1] };
    const d = new THREE.Vector3(...(dirs[viewName] || dirs.iso)).normalize().multiplyScalar(dist);
    const target = new THREE.Vector3(0, ty, 0);
    controls.minDistance = size * 0.8 + 2; controls.maxDistance = dist * 2.2;
    if (instant) { camera.position.copy(target).add(d); controls.target.copy(target); controls.update(); return; }
    anim = { t: 0, from: camera.position.clone(), to: target.clone().add(d), tFrom: controls.target.clone(), tTo: target };
  }
  let anim = null;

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
    const id = hitOpening();
    if (!id) return;
    const op = house.openings.find(o => o.id === id);
    const lp = wallLocalHit(op.wall);
    if (!lp) return;
    drag = { op, dx: lp.x - op.x, dy: lp.y - op.y, start: { x: op.x, y: op.y }, moved: false };
    controls.enabled = false;
    el.setPointerCapture(e.pointerId);
    select(id, true);
  });
  el.addEventListener('pointermove', e => {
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
    } else if (downAt && Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) < 5) {
      setNdc(e); if (!hitOpening() && selected) select(null, true);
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
      if (first || (opts && opts.reframe)) frame((opts && opts.view) || 'iso', first);
      if (first) { resize(); loop(); }
    },
    setMaterial(o) {
      const key = JSON.stringify([o.palette, o.series && o.series.id, o.mortar, (o.grads || []).map(g => g.color)]);
      if (key === texKey) return; texKey = key;
      const ppm = 220;
      const c = window.Bricks.wallTexture({ ...o, ppm, wPx: 3 * ppm, hPx: 2 * ppm, seed: 5, tile: true });
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = renderer.capabilities.getMaxAnisotropy();
      t.repeat.set(1 / c.metersW, 1 / c.metersH);
      if (brickMat.map) brickMat.map.dispose();
      brickMat.map = t; brickMat.needsUpdate = true;
    },
    view(name) { frame(name); },
    select(id) { select(id, false); },
    rebuild() { build(); },
    snapshot() { renderer.render(scene, camera); return renderer.domElement.toDataURL('image/jpeg', 0.85); },
    dispose() { running = false; renderer.dispose(); },
  };
}

function supported() {
  try { const c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); } catch (e) { return false; }
}

window.House3D = { mount, supported };
window.dispatchEvent(new Event('house3d-ready'));
