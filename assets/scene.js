// Voxel objects made of ORIGINAL Minecraft textures (and the Discord mark at the end of the page).
// Every opaque pixel is one cube. Switching items makes the cubes fly from one picture into the next
// (the heart literally rebuilds itself into a poppy). Free 360° rotation with inertia, mouse parallax,
// and in the hero the part of the object below «Как попасть» is drawn as a block outline.
import * as THREE from './vendor/three.module.min.js';

const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const phone = matchMedia('(max-width: 760px), (max-aspect-ratio: 4/5) and (max-width: 1024px)');
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const smooth = (v) => v * v * (3 - 2 * v);
const easeIO = (v) => (v < .5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2);
const easeSine = (v) => -(Math.cos(Math.PI * v) - 1) / 2;
const SIZE = 16;

let aimX = 0, aimY = 0;
addEventListener('pointermove', (e) => {
  if (e.pointerType === 'touch') return;
  aimX = clamp(e.clientX / innerWidth) * 2 - 1;
  aimY = clamp(e.clientY / innerHeight) * 2 - 1;
}, { passive: true });
document.documentElement.addEventListener('pointerleave', () => { aimX = 0; aimY = 0; });

/* ---------- pixels → voxels ---------- */
function loadImage(src) {
  return new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = src; });
}
function readPixels(img) {
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
  return { w: c.width, h: c.height, d: g.getImageData(0, 0, c.width, c.height).data };
}
// the Discord mark, rasterised onto a small pixel grid so it lives in the same voxel world
function discordPixels(cols = 26) {
  const P = 'M60.1 4.9A58.5 58.5 0 0 0 45.6.4a40.8 40.8 0 0 0-2 3.8 54 54 0 0 0-16.2 0A37.4 37.4 0 0 0 25.5.4 58.4 58.4 0 0 0 10.9 4.9C1.6 18.7-1 32.2.3 45.5a58.8 58.8 0 0 0 17.8 9 42 42 0 0 0 3.6-5.9 38.7 38.7 0 0 1-5.6-2.7l1.4-1.1a42 42 0 0 0 35.9 0l1.4 1.1a36.3 36.3 0 0 1-5.6 2.7 47.2 47.2 0 0 0 3.6 5.9 58.6 58.6 0 0 0 17.8-9c1.5-15.3-2.5-28.7-10.5-40.6ZM23.7 37.4c-3.5 0-6.4-3.2-6.4-7.2s2.8-7.2 6.4-7.2 6.5 3.3 6.4 7.2c0 4-2.8 7.2-6.4 7.2Zm23.6 0c-3.5 0-6.4-3.2-6.4-7.2s2.8-7.2 6.4-7.2 6.5 3.3 6.4 7.2c0 4-2.8 7.2-6.4 7.2Z';
  const rows = Math.round(cols * 55 / 71), k = cols / 71, SS = 4;
  const c = document.createElement('canvas'); c.width = cols * SS; c.height = rows * SS;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.scale(k * SS, k * SS); g.fill(new Path2D(P));
  const big = g.getImageData(0, 0, c.width, c.height).data;
  const d = new Uint8ClampedArray(cols * rows * 4);
  const shade = [[0x6b, 0x77, 0xf5], [0x58, 0x65, 0xf2], [0x47, 0x52, 0xc4]];
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    let a = 0;
    for (let j = 0; j < SS; j++) for (let i = 0; i < SS; i++) a += big[((y * SS + j) * c.width + x * SS + i) * 4 + 3];
    if (a / (SS * SS) < 128) continue;
    const t = y / rows < .3 ? 0 : y / rows > .78 ? 2 : 1, o = (y * cols + x) * 4;
    d[o] = shade[t][0]; d[o + 1] = shade[t][1]; d[o + 2] = shade[t][2]; d[o + 3] = 255;
  }
  return { w: cols, h: rows, d };
}

function voxelize({ w, h, d }) {
  const solid = (x, y) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] > 127;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (solid(x, y)) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  const s = SIZE / Math.max(x1 - x0 + 1, y1 - y0 + 1);
  const cx = (x0 + x1 + 1) / 2, cy = (y0 + y1 + 1) / 2;
  const list = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!solid(x, y)) continue;
    const i = (y * w + x) * 4;
    list.push({ x: (x + .5 - cx) * s, y: (cy - y - .5) * s, s, c: new THREE.Color().setRGB(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255, THREE.SRGBColorSpace) });
  }
  // outline geometry (exposed faces only, so the edges follow the silhouette and the steps)
  const pos = [];
  const Z = s / 2;
  const quad = (a, b, c, e) => { for (const p of [a, b, c, a, c, e]) pos.push(...p); };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!solid(x, y)) continue;
    const X0 = (x - cx) * s, X1 = X0 + s, Y1 = (cy - y) * s, Y0 = Y1 - s;
    quad([X0, Y0, Z], [X1, Y0, Z], [X1, Y1, Z], [X0, Y1, Z]);
    quad([X1, Y0, -Z], [X0, Y0, -Z], [X0, Y1, -Z], [X1, Y1, -Z]);
    if (!solid(x - 1, y)) quad([X0, Y0, -Z], [X0, Y0, Z], [X0, Y1, Z], [X0, Y1, -Z]);
    if (!solid(x + 1, y)) quad([X1, Y0, Z], [X1, Y0, -Z], [X1, Y1, -Z], [X1, Y1, Z]);
    if (!solid(x, y - 1)) quad([X0, Y1, Z], [X1, Y1, Z], [X1, Y1, -Z], [X0, Y1, -Z]);
    if (!solid(x, y + 1)) quad([X0, Y0, -Z], [X1, Y0, -Z], [X1, Y0, Z], [X0, Y0, Z]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return { list, faces: g, edges: new THREE.EdgesGeometry(g, 30) };
}

/* ---------- one view = one canvas ---------- */
export function createView(stage, { sources, edgeFn = null, morphFn = null, follow = null, fit = .56, fitPhone = .74, onSelect = null, autoEvery = 0, lift = .9, lazy = false }) {
  const canvas = stage.querySelector('canvas');
  const grab = stage.querySelector('.grab') || stage;
  const ground = stage.querySelector('.ground');
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); }
  catch (e) { stage.classList.add('no3d'); return null; }
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x000000, 0);
  renderer.autoClear = false;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(26, 1, 1, 500);
  // neutral white light like the game: the face toward you shows the texture's true colours,
  // top/sides fall off in steps the way Minecraft shades a held item
  scene.add(new THREE.AmbientLight(0xffffff, Math.PI * .52));
  const key = new THREE.DirectionalLight(0xffffff, Math.PI * .5); key.position.set(-3, 5, 9); scene.add(key);
  const back = new THREE.DirectionalLight(0xffffff, Math.PI * .28); back.position.set(3, 4, -9); scene.add(back);

  const root = new THREE.Group(); scene.add(root);
  let items = [], mesh = null, outlines = [];
  const lineMat = new THREE.LineBasicMaterial({ color: 0xf1ebe3, transparent: true, opacity: .7 });
  const hideMat = new THREE.MeshBasicMaterial({ colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  const dummy = new THREE.Object3D();

  // state
  let index = 0, target = 0, morph = null, scrollPairs = null, lastM = -1, mNow = 0, viewW = 0, viewH = 0, dpr = 1, clock = 0, last = 0, frame = 0, visible = true;
  let mouseX = 0, mouseY = 0, lastTouch = performance.now(), lastSwitch = performance.now();
  const qUser = new THREE.Quaternion(), qNow = new THREE.Quaternion(), qAuto = new THREE.Quaternion(), tmpQ = new THREE.Quaternion();
  const eul = new THREE.Euler(0, 0, 0, 'YXZ'), AX = new THREE.Vector3(1, 0, 0), AY = new THREE.Vector3(0, 1, 0);
  let pointer = null, lx = 0, ly = 0, vx = 0, vy = 0, lt = 0;

  /* drag = trackball around the screen axes, so it flips fully up/down and sideways, with inertia */
  function spinBy(dx, dy) {
    tmpQ.setFromAxisAngle(AY, dx); qUser.premultiply(tmpQ);
    tmpQ.setFromAxisAngle(AX, dy); qUser.premultiply(tmpQ);
  }
  grab.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    pointer = e.pointerId; lx = e.clientX; ly = e.clientY; lt = performance.now(); vx = vy = 0;
    grab.setPointerCapture(e.pointerId); lastTouch = lt; wake();
  });
  grab.addEventListener('pointermove', (e) => {
    if (e.pointerId !== pointer) return;
    const k = 5.2 / Math.max(320, viewW), now = performance.now(), dt = Math.max(8, now - lt);
    const dx = (e.clientX - lx) * k, dy = (e.clientY - ly) * k;
    spinBy(dx, dy);
    vx = vx * .5 + (dx / dt) * .5; vy = vy * .5 + (dy / dt) * .5;
    lx = e.clientX; ly = e.clientY; lt = now; lastTouch = now; wake();
  });
  const end = (e) => { if (e.pointerId !== pointer) return; pointer = null; if (grab.hasPointerCapture(e.pointerId)) grab.releasePointerCapture(e.pointerId); };
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((t) => { grab.addEventListener(t, end); });

  function setInstance(i, x, y, z, s, c) {
    dummy.position.set(x, y, z); dummy.scale.setScalar(Math.max(.0001, s)); dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix); mesh.setColorAt(i, c);
  }
  function showStatic(k) {
    const L = items[k].list;
    mesh.count = L.length;
    L.forEach((v, i) => { setInstance(i, v.x, v.y, 0, v.s, v.c); });
    mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true;
  }
  // pair cubes top-to-bottom: the top of the heart becomes the petals, its tip becomes the stem
  function plan(a, b) {
    const A = items[a].list.slice().sort((p, q) => q.y - p.y || p.x - q.x);
    const B = items[b].list.slice().sort((p, q) => q.y - p.y || p.x - q.x);
    const N = Math.max(A.length, B.length), pairs = [];
    for (let i = 0; i < N; i++) {
      const f = A[Math.floor(i * A.length / N)], t = B[Math.floor(i * B.length / N)];
      pairs.push({ f, t, delay: (1 - (f.y + SIZE / 2) / SIZE) * .34 + Math.random() * .08, arc: (Math.random() * .7 + .3) * (Math.random() < .5 ? -1 : 1) * 3.2, col: new THREE.Color() });
    }
    return pairs;
  }

  function select(next) {
    if (!items.length || morph) return;
    target = (next + items.length) % items.length;
    lastSwitch = performance.now();
    if (onSelect) onSelect(target);
    if (reduce.matches || target === index) { index = target; morph = null; showStatic(index); wake(); return; }
    morph = { from: index, to: target, start: performance.now(), pairs: plan(index, target) };
    mesh.count = morph.pairs.length;
    wake();
  }

  async function start() {
    try {
      const pix = await Promise.all(sources.map((s) => (typeof s === 'function' ? s() : loadImage(s).then(readPixels))));
      items = pix.map(voxelize);
    } catch (e) { stage.classList.add('no3d'); return; }
    const maxN = Math.max(...items.map((it) => it.list.length)) * 1;
    mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial(), maxN);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.setColorAt(0, new THREE.Color());
    root.add(mesh);
    outlines = items.map((it) => {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(it.faces, hideMat), new THREE.LineSegments(it.edges, lineMat));
      g.visible = false; root.add(g); return g;
    });
    if (morphFn && items.length > 1) { scrollPairs = plan(0, 1); mesh.count = scrollPairs.length; }
    else showStatic(0);
    stage.classList.add('ready');
    layout(); wake();
  }

  function layout() {
    const w = Math.max(1, Math.round(stage.clientWidth)), h = Math.max(1, Math.round(stage.clientHeight));
    const ratio = Math.min(devicePixelRatio || 1, 2, Math.sqrt(2.6e6 / (w * h)));
    if (w === viewW && h === viewH && ratio === dpr) return;
    viewW = w; viewH = h; dpr = ratio;
    renderer.setPixelRatio(dpr); renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const t = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const fh = phone.matches ? fitPhone : fit;
    camera.position.set(0, 0, Math.max(SIZE / (fh * t), SIZE / (Math.min(.9, fh * 1.12) * camera.aspect * t)));
    camera.updateProjectionMatrix();
  }
  addEventListener('stage-moved', () => { viewW = 0; layout(); wake(); });
  if ('ResizeObserver' in window) new ResizeObserver(() => { layout(); wake(); }).observe(stage);
  if ('IntersectionObserver' in window) new IntersectionObserver((es) => { visible = es[0].isIntersecting; if (visible) wake(); }, { rootMargin: '80px' }).observe(stage);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { cancelAnimationFrame(frame); frame = 0; } else { last = 0; wake(); } });
  addEventListener('scroll', wake, { passive: true });

  function wake() { if (!frame && !document.hidden) frame = requestAnimationFrame(tick); }

  function tick(now) {
    frame = 0;
    if (!mesh || document.hidden) return;
    const still = reduce.matches;
    const dt = last ? Math.min(48, now - last) : 16.7; last = now;
    if (!still) clock += dt * .001;

    const edge = edgeFn ? edgeFn(viewH) : viewH;
    const progress = edgeFn ? smooth(clamp(1 - edge / viewH)) : 0;
    const r = stage.getBoundingClientRect();
    const through = clamp(1 - (r.top + r.height / 2) / innerHeight); // 0 → 1 as the stage crosses the screen

    if (autoEvery && !still && !morph && progress < .05 && now - lastTouch > 7000 && now - lastSwitch > autoEvery) select(target + 1);

    // inertia after a fling
    if (pointer === null && (Math.abs(vx) > 1e-5 || Math.abs(vy) > 1e-5)) {
      spinBy(vx * dt, vy * dt);
      const k = Math.exp(-dt * .0035); vx *= k; vy *= k;
    }
    qNow.slerp(qUser, still ? 1 : 1 - Math.exp(-dt * .014));
    const ease = still ? 1 : 1 - Math.exp(-dt * .005);
    mouseX += (aimX - mouseX) * ease; mouseY += (aimY - mouseY) * ease;

    let spin = 0;
    if (scrollPairs) {
      // the heart rebuilds itself into a poppy as you scroll, and back when you scroll up
      // damped, so a flick of the wheel still plays as one soft motion
      const goal = clamp(morphFn());
      if (follow) follow(mNow);
      mNow += (goal - mNow) * (still ? 1 : 1 - Math.exp(-dt * .0045));
      if (Math.abs(goal - mNow) < 1e-4) mNow = goal;
      const m = mNow;
      index = m < .5 ? 0 : 1;
      if (Math.abs(m - lastM) > 1e-5) {
        lastM = m;
        scrollPairs.forEach((p, i) => {
          const u = easeSine(clamp((m - p.delay) / .58));
          const lift = Math.sin(u * Math.PI);
          p.col.copy(p.f.c).lerp(p.t.c, u);
          setInstance(i, p.f.x + (p.t.x - p.f.x) * u, p.f.y + (p.t.y - p.f.y) * u + lift * .6, lift * p.arc, (p.f.s + (p.t.s - p.f.s) * u) * (1 - lift * .1), p.col);
        });
        mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true;
      }
    }
    if (morph) {
      const T = clamp((now - morph.start) / 1500);
      spin = Math.sin(T * Math.PI) * .9;
      morph.pairs.forEach((p, i) => {
        const u = easeIO(clamp((T - p.delay) / .6));
        const z = Math.sin(u * Math.PI) * p.arc;
        const s = p.f.s + (p.t.s - p.f.s) * u;
        p.col.copy(p.f.c).lerp(p.t.c, u);
        setInstance(i, p.f.x + (p.t.x - p.f.x) * u, p.f.y + (p.t.y - p.f.y) * u + Math.sin(u * Math.PI) * 1.5, z, s * (1 - Math.sin(u * Math.PI) * .25), p.col);
      });
      mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true;
      if (T >= 1) { index = morph.to; morph = null; showStatic(index); }
    }

    const a = still ? 0 : 1;
    const turnP = scrollPairs ? smooth(mNow) : progress; // the heart turns once while it becomes a poppy
    eul.set(
      a * (.09 * Math.sin(clock * .5) + mouseY * .16) + Math.sin(turnP * Math.PI) * .3 + (edgeFn || scrollPairs ? 0 : (through - .5) * .5),
      -.42 + a * (.22 * Math.sin(clock * .33 + .4) + mouseX * .42) + turnP * Math.PI * 2 + (edgeFn || scrollPairs ? 0 : (through - .5) * 1.6) + spin,
      a * .035 * Math.sin(clock * .41) - Math.sin(turnP * Math.PI) * .12,
    );
    qAuto.setFromEuler(eul);
    root.quaternion.copy(qNow).multiply(qAuto);
    root.scale.setScalar(1 - progress * .12);
    root.position.set(0, (phone.matches ? 0 : lift) + a * .35 * Math.sin(clock * .8), 0);
    if (ground) ground.style.opacity = String((1 - progress) * .9);

    renderer.setScissorTest(false); renderer.clear(); renderer.setScissorTest(true);
    if (edge > 0) {
      mesh.visible = true; outlines.forEach((o) => { o.visible = false; });
      renderer.setScissor(0, viewH - edge, viewW, edge); renderer.render(scene, camera);
    }
    if (edge < viewH) {
      mesh.visible = false; outlines.forEach((o, i) => { o.visible = i === (morph ? morph.to : index); });
      renderer.setScissor(0, 0, viewW, viewH - edge); renderer.render(scene, camera);
    }
    const moving = !still || morph || pointer !== null || Math.abs(vx) > 1e-5 || Math.abs(vy) > 1e-5;
    if (visible && moving) frame = requestAnimationFrame(tick);
  }

  const boot = () => start();
  if (lazy && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((es) => { if (es[0].isIntersecting) { io.disconnect(); boot(); } }, { rootMargin: '600px' });
    io.observe(stage);
  } else if (document.readyState === 'complete') setTimeout(boot, 60);
  else addEventListener('load', () => setTimeout(boot, 60), { once: true });
  return { select: (n) => { lastTouch = performance.now(); select(n); }, next: () => { lastTouch = performance.now(); select(target + 1); }, prev: () => { lastTouch = performance.now(); select(target - 1); } };
}

/* ---------- hero: Minecraft heart → poppy on scroll ----------
   Компьютер: сцена липнет справа от текста, сердце собирается в мак к «Как попасть».
   Телефон: объект плывёт вместе с прокруткой из середины первого экрана к месту над «Как попасть»
   (.land), уменьшается и по пути пересобирается в мак — фон, который сопровождает спуск по сайту. */
const heroStage = document.getElementById('stage');
if (heroStage) {
  const join = document.querySelector('.join');
  const journey = document.querySelector('.journey');
  const slot = document.querySelector('.art-space');
  const land = document.querySelector('.land');
  let A = null, B = null, endY = 1, lastT = '';
  const docBox = (el) => { const r = el.getBoundingClientRect(), j = journey.getBoundingClientRect(); return { x: r.left - j.left + r.width / 2, y: r.top - j.top + r.height / 2, h: r.height, top: r.top + scrollY }; };
  const measure = () => {
    if (!phone.matches || !slot || !land || !journey) { A = B = null; heroStage.style.transform = ''; return; }
    A = docBox(slot); B = docBox(land);
    A.s = Math.min(A.h * .9, slot.getBoundingClientRect().width * .8);
    A.w = heroStage.offsetWidth; A.hh = heroStage.offsetHeight; lastT = '';
    endY = Math.max(1, B.top + B.h / 2 - innerHeight * .42);
  };
  addEventListener('resize', measure);
  addEventListener('load', measure);
  if (document.fonts) document.fonts.ready.then(measure);
  phone.addEventListener('change', measure);
  if (document.readyState === "complete") requestAnimationFrame(measure);
  createView(heroStage, {
    sources: ['assets/mc/heart_tex.png', 'assets/mc/poppy.png'],
    fitPhone: .8,
    morphFn: () => {
      if (A) return scrollY / endY;
      const end = join ? join.offsetTop - 72 : innerHeight;
      return scrollY / Math.max(1, end);
    },
    follow: (m) => {
      if (!A) return;
      const t = smooth(clamp(m));
      const w = A.w, h = A.hh, obj = h * .8;
      // по горизонтали уходит вправо раньше, чем опускается: так меньше перекрывает текст
      // и быстро уменьшается: к середине пути уже почти размером с мак
      const tx = 1 - Math.pow(1 - clamp(m * 1.4), 3);
      const ts = 1 - Math.pow(1 - clamp(m * 1.2), 2.4);
      const x = A.x + (B.x - A.x) * tx, y = A.y + (B.y - A.y) * t;
      const size = A.s + (B.h - A.s) * ts;
      const tr = `translate3d(${(x - w / 2).toFixed(1)}px, ${(y - h / 2).toFixed(1)}px, 0) scale(${(size / obj).toFixed(3)})`;
      if (tr !== lastT) { lastT = tr; heroStage.style.transform = tr; }
    },
  });
}

/* ---------- Discord mark at the end ---------- */
const dcStage = document.getElementById('dc-stage');
if (dcStage) createView(dcStage, { sources: [() => discordPixels(26)], fit: .62, fitPhone: .66, lift: 0, lazy: true });
