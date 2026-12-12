// One voxel object travels through the whole page, driven by scroll (works both ways):
//   hero: the vanilla Minecraft heart → rebuilds itself into a poppy by the time «Как попасть» is fully open
//   «Как попасть»: the poppy fades into a rose silhouette in the site's palette
//   it dives under the rules tiles, flies out of them and bursts into the Discord mark (blurple) at the end.
// Every opaque texture pixel is one cube. Drag to spin it 360° with inertia.
import * as THREE from './vendor/three.module.min.js';

const canvas = document.getElementById('world');
if (canvas) init();

function init() {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const phone = matchMedia('(max-width: 760px), (max-aspect-ratio: 4/5) and (max-width: 1024px)');
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const smooth = (v) => v * v * (3 - 2 * v);
  const sine = (v) => -(Math.cos(Math.PI * v) - 1) / 2;
  const lerp = (a, b, t) => a + (b - a) * t;
  const SIZE = 16;
  const $ = (s) => document.querySelector(s);

  /* ---------- pixels ---------- */
  const loadImage = (src) => new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = src; });
  function readPixels(img) {
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
    return { w: c.width, h: c.height, d: g.getImageData(0, 0, c.width, c.height).data };
  }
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
  // rose silhouette = the brand heart colours (#b5566a → #f0a3ae) by the pixel's brightness
  const SIL_DARK = new THREE.Color().setRGB(0xb5 / 255, 0x56 / 255, 0x6a / 255, THREE.SRGBColorSpace);
  const SIL_LIGHT = new THREE.Color().setRGB(0xf0 / 255, 0xa3 / 255, 0xae / 255, THREE.SRGBColorSpace);
  function voxelize({ w, h, d }) {
    const solid = (x, y) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] > 127;
    let x0 = w, y0 = h, x1 = -1, y1 = -1, lmax = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (solid(x, y)) {
      x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
      const i = (y * w + x) * 4; lmax = Math.max(lmax, .2126 * d[i] + .7152 * d[i + 1] + .0722 * d[i + 2]);
    }
    const s = SIZE / Math.max(x1 - x0 + 1, y1 - y0 + 1), cx = (x0 + x1 + 1) / 2, cy = (y0 + y1 + 1) / 2;
    const list = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (!solid(x, y)) continue;
      const i = (y * w + x) * 4, l = (.2126 * d[i] + .7152 * d[i + 1] + .0722 * d[i + 2]) / Math.max(1, lmax);
      list.push({
        x: (x + .5 - cx) * s, y: (cy - y - .5) * s, s,
        c: new THREE.Color().setRGB(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255, THREE.SRGBColorSpace),
        sil: SIL_DARK.clone().lerp(SIL_LIGHT, clamp(l * 1.15)),
      });
    }
    return list;
  }
  // cubes pair top-to-bottom: the top of the heart becomes the petals, its tip the stem
  function plan(A0, B0, burst) {
    const A = A0.slice().sort((p, q) => q.y - p.y || p.x - q.x), B = B0.slice().sort((p, q) => q.y - p.y || p.x - q.x);
    const N = Math.max(A.length, B.length), out = [];
    for (let i = 0; i < N; i++) {
      const f = A[Math.floor(i * A.length / N)], t = B[Math.floor(i * B.length / N)];
      const ang = Math.atan2(f.y, f.x) + (Math.random() - .5) * .8, r = burst ? 7 + Math.random() * 9 : 0;
      out.push({
        f, t, rx: Math.cos(ang) * r, ry: Math.sin(ang) * r,
        delay: (1 - (f.y + SIZE / 2) / SIZE) * .34 + Math.random() * .08,
        arc: (Math.random() * .7 + .3) * (Math.random() < .5 ? -1 : 1) * (burst ? 9 : 3.2),
      });
    }
    return out;
  }

  /* ---------- renderer ---------- */
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); }
  catch (e) { document.documentElement.classList.add('no3d'); return; }
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -3000, 3000); // 1 unit = 1 CSS pixel
  scene.add(new THREE.AmbientLight(0xffffff, Math.PI * .52));
  const key = new THREE.DirectionalLight(0xffffff, Math.PI * .5); key.position.set(-3, 5, 9); scene.add(key);
  const back = new THREE.DirectionalLight(0xffffff, Math.PI * .28); back.position.set(3, 4, -9); scene.add(back);
  const root = new THREE.Group(); scene.add(root);
  const obj = new THREE.Group(); root.add(obj);
  let mesh = null, P01 = null, P12 = null;
  const dummy = new THREE.Object3D(), col = new THREE.Color(), colB = new THREE.Color();

  let vw = 0, vh = 0;
  function resize() {
    vw = innerWidth; vh = innerHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
    renderer.setSize(vw, vh, false);
    camera.left = -vw / 2; camera.right = vw / 2; camera.top = vh / 2; camera.bottom = -vh / 2;
    camera.updateProjectionMatrix();
    wake();
  }
  addEventListener('resize', resize);

  /* ---------- anchors: where the object sits, in viewport px ---------- */
  const join = $('.join'), rules = $('.rules'), dc = $('#dc-stage'), slot = $('.art-space'), joinArt = $('.join-art');
  const rectOf = (el) => el.getBoundingClientRect();
  const fromRect = (r, k, fx = .5) => ({ x: r.left + r.width * fx, y: r.top + r.height / 2, size: Math.min(r.height, r.width) * k });
  const docTop = (el) => el.getBoundingClientRect().top + scrollY;
  function heroA() {
    if (phone.matches && slot) return fromRect(rectOf(slot), .74);
    return { x: vw * .74, y: vh * .48, size: Math.min(vh * .56, vw * .33) };
  }
  function joinA() {
    if (phone.matches && joinArt) return fromRect(rectOf(joinArt), .8);
    return heroA();
  }
  const rulesA = () => (rules ? fromRect(rectOf(rules), phone.matches ? .7 : .78, phone.matches ? .5 : .66) : heroA());
  const dcA = () => (dc ? fromRect(rectOf(dc), .64) : heroA());
  const mix = (a, b, t) => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), size: lerp(a.size, b.size, t) });

  /* ---------- drag (any [data-grab]) ---------- */
  const qUser = new THREE.Quaternion(), qNow = new THREE.Quaternion(), qAuto = new THREE.Quaternion(), tq = new THREE.Quaternion();
  const eul = new THREE.Euler(0, 0, 0, 'YXZ'), AX = new THREE.Vector3(1, 0, 0), AY = new THREE.Vector3(0, 1, 0);
  let pointer = null, lx = 0, ly = 0, lt = 0, vx = 0, vy = 0;
  const spinBy = (dx, dy) => { tq.setFromAxisAngle(AY, dx); qUser.premultiply(tq); tq.setFromAxisAngle(AX, dy); qUser.premultiply(tq); };
  document.querySelectorAll('[data-grab]').forEach((el) => {
    el.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      pointer = e.pointerId; lx = e.clientX; ly = e.clientY; lt = performance.now(); vx = vy = 0;
      el.setPointerCapture(e.pointerId); wake();
    });
    el.addEventListener('pointermove', (e) => {
      if (e.pointerId !== pointer) return;
      const now = performance.now(), dt = Math.max(8, now - lt), k = 5.2 / Math.max(320, size || 320);
      const dx = (e.clientX - lx) * k, dy = (e.clientY - ly) * k;
      spinBy(dx, dy); vx = vx * .5 + dx / dt * .5; vy = vy * .5 + dy / dt * .5;
      lx = e.clientX; ly = e.clientY; lt = now; wake();
    });
    const end = (e) => { if (e.pointerId !== pointer) return; pointer = null; if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId); };
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((t) => el.addEventListener(t, end));
  });
  let aimX = 0, aimY = 0, mouseX = 0, mouseY = 0;
  addEventListener('pointermove', (e) => { if (e.pointerType === 'touch') return; aimX = clamp(e.clientX / innerWidth) * 2 - 1; aimY = clamp(e.clientY / innerHeight) * 2 - 1; }, { passive: true });

  /* ---------- loop ---------- */
  let frame = 0, last = 0, clock = 0, m1 = 0, sil = 0, m2 = 0, size = 0, ready = false;
  function wake() { if (!frame && !document.hidden) frame = requestAnimationFrame(tick); }
  addEventListener('scroll', wake, { passive: true });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { last = 0; wake(); } });

  function place(i, x, y, z, s, c) {
    dummy.position.set(x, y, z); dummy.scale.setScalar(Math.max(.0001, s)); dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix); mesh.setColorAt(i, c);
  }

  function tick(now) {
    frame = 0;
    if (!ready || document.hidden) return;
    const still = reduce.matches;
    const dt = last ? Math.min(48, now - last) : 16.7; last = now;
    if (!still) clock += dt * .001;
    const s = scrollY;

    // scroll keyframes (document px)
    const k1 = Math.max(1, phone.matches && joinArt ? docTop(joinArt) + joinArt.offsetHeight / 2 - vh * .5 : (join ? join.offsetTop - 72 : vh));
    const k3 = Math.max(k1 + 2, rules ? docTop(rules) + rules.offsetHeight / 2 - vh * .5 : k1 + vh);
    const k2 = Math.min(k1 + vh * .4, k1 + (k3 - k1) * .5);
    const k4 = Math.max(k3 + 2, dc ? docTop(dc) + dc.offsetHeight / 2 - vh * .55 : k3 + vh);

    // where it is: hero → «Как попасть» → under the rules → Discord
    let at, swoop = 0;
    if (s <= k2) at = mix(heroA(), joinA(), sine(clamp(s / k1)));
    else if (s <= k3) at = mix(joinA(), rulesA(), sine((s - k2) / (k3 - k2)));
    else if (s <= k4) { const t = (s - k3) / (k4 - k3); at = mix(rulesA(), dcA(), sine(t)); swoop = Math.sin(t * Math.PI); }
    else at = dcA();
    size = at.size;

    // what it is (damped so a flick of the wheel still plays as one soft motion)
    const damp = still ? 1 : 1 - Math.exp(-dt * .0045);
    const g1 = clamp(s / k1), gs = clamp((s - k1) / (k2 - k1)), g2 = clamp((s - k3) / (k4 - k3));
    m1 += (g1 - m1) * damp; sil += (gs - sil) * damp; m2 += (g2 - m2) * damp;
    const settled = Math.abs(g1 - m1) + Math.abs(gs - sil) + Math.abs(g2 - m2) < 1e-4;
    if (settled) { m1 = g1; sil = gs; m2 = g2; }

    if (m2 > 1e-4) {
      mesh.count = P12.length;
      P12.forEach((p, i) => {
        const u = sine(clamp((m2 - p.delay) / .58)), b = Math.sin(u * Math.PI);
        col.copy(p.f.sil).lerp(p.t.c, u);
        place(i, lerp(p.f.x, p.t.x, u) + p.rx * b, lerp(p.f.y, p.t.y, u) + p.ry * b, b * p.arc, lerp(p.f.s, p.t.s, u) * (1 - b * .2), col);
      });
    } else {
      mesh.count = P01.length;
      P01.forEach((p, i) => {
        const u = sine(clamp((m1 - p.delay) / .58)), b = Math.sin(u * Math.PI);
        colB.copy(p.t.c).lerp(p.t.sil, sil);
        col.copy(p.f.c).lerp(colB, u);
        place(i, lerp(p.f.x, p.t.x, u), lerp(p.f.y, p.t.y, u) + b * .6, b * p.arc, lerp(p.f.s, p.t.s, u) * (1 - b * .1), col);
      });
    }
    mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true;

    // rotation: idle sway + mouse + one full turn per transformation + your drag (with inertia)
    if (pointer === null && (Math.abs(vx) + Math.abs(vy) > 1e-5)) { spinBy(vx * dt, vy * dt); const k = Math.exp(-dt * .0035); vx *= k; vy *= k; }
    qNow.slerp(qUser, still ? 1 : 1 - Math.exp(-dt * .014));
    const e = still ? 1 : 1 - Math.exp(-dt * .005);
    mouseX += (aimX - mouseX) * e; mouseY += (aimY - mouseY) * e;
    const a = still ? 0 : 1, turn = smooth(m1) + smooth(m2);
    eul.set(
      a * (.09 * Math.sin(clock * .5) + mouseY * .16) + Math.sin(smooth(m1) * Math.PI) * .3 + swoop * .5,
      -.42 + a * (.22 * Math.sin(clock * .33 + .4) + mouseX * .42) + turn * Math.PI * 2,
      a * .035 * Math.sin(clock * .41) - swoop * .35,
    );
    qAuto.setFromEuler(eul);
    obj.quaternion.copy(qNow).multiply(qAuto);
    root.position.set(at.x - vw / 2 + swoop * vw * (phone.matches ? .04 : -.06), vh / 2 - at.y - swoop * vh * .06 + a * size * .012 * Math.sin(clock * .8), 0);
    root.scale.setScalar(at.size / SIZE * (1 + swoop * .15));

    renderer.render(scene, camera);
    const moving = !still || !settled || pointer !== null || Math.abs(vx) + Math.abs(vy) > 1e-5;
    if (moving) frame = requestAnimationFrame(tick);
  }

  async function start() {
    try {
      const [heart, poppy] = await Promise.all(['assets/mc/heart_tex.png', 'assets/mc/poppy.png'].map((s) => loadImage(s).then(readPixels)));
      const H = voxelize(heart), Pp = voxelize(poppy), D = voxelize(discordPixels(26));
      P01 = plan(H, Pp, false); P12 = plan(Pp, D, true);
      const maxN = Math.max(P01.length, P12.length);
      mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial(), maxN);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.setColorAt(0, new THREE.Color());
      mesh.frustumCulled = false;
      obj.add(mesh);
    } catch (e) { document.documentElement.classList.add('no3d'); return; }
    resize(); ready = true; wake();
  }
  // after the page has painted, so the first screen is not blocked by WebGL setup
  if (document.readyState === 'complete') setTimeout(start, 60);
  else addEventListener('load', () => setTimeout(start, 60), { once: true });
}
