// Voxel objects drawn from ORIGINAL Minecraft textures, driven by scroll (works the same both ways).
//   hero → «Как попасть»: the vanilla heart rebuilds itself into a poppy (one cube per texture pixel)
//   middle of «Как попасть»: the whole poppy slowly melts into its block outline, which slides under
//   the background of «Карта и сборки» (nothing is drawn while it is hidden)
//   Discord block: the outline rises from under that block's background and rebuilds itself into the Discord mark.
// ?film = deterministic frame stepping for recording a video of the scroll (window.__film.step(ms)).
import * as THREE from './vendor/three.module.min.js';

const canvas = document.getElementById('world');
if (canvas) init();

function init() {
  const FILM = /[?&]film\b/.test(location.search);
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
  // one cube per opaque pixel, centred, the bigger side scaled to SIZE; plus the outline of the whole shape
  function voxelize({ w, h, d }) {
    const solid = (x, y) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] > 127;
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (solid(x, y)) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    const s = SIZE / Math.max(x1 - x0 + 1, y1 - y0 + 1), cx = (x0 + x1 + 1) / 2, cy = (y0 + y1 + 1) / 2;
    const list = [], pos = [], Z = s / 2;
    const quad = (a, b, c, e) => { for (const p of [a, b, c, a, c, e]) pos.push(...p); };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (!solid(x, y)) continue;
      const i = (y * w + x) * 4;
      list.push({ x: (x + .5 - cx) * s, y: (cy - y - .5) * s, s, c: new THREE.Color().setRGB(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255, THREE.SRGBColorSpace) });
      const X0 = (x - cx) * s, X1 = X0 + s, Y1 = (cy - y) * s, Y0 = Y1 - s;
      quad([X0, Y0, Z], [X1, Y0, Z], [X1, Y1, Z], [X0, Y1, Z]);
      quad([X1, Y0, -Z], [X0, Y0, -Z], [X0, Y1, -Z], [X1, Y1, -Z]);
      if (!solid(x - 1, y)) quad([X0, Y0, -Z], [X0, Y0, Z], [X0, Y1, Z], [X0, Y1, -Z]);
      if (!solid(x + 1, y)) quad([X1, Y0, Z], [X1, Y0, -Z], [X1, Y1, -Z], [X1, Y1, Z]);
      if (!solid(x, y - 1)) quad([X0, Y1, Z], [X1, Y1, Z], [X1, Y1, -Z], [X0, Y1, -Z]);
      if (!solid(x, y + 1)) quad([X0, Y0, -Z], [X1, Y0, -Z], [X1, Y0, Z], [X0, Y0, Z]);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    return { list, faces: g, edges: new THREE.EdgesGeometry(g, 30) };
  }
  // heart → poppy pairs: sorted top to bottom, the top of the heart becomes the petals, its tip the stem
  function plan(A0, B0, soft = false) {
    const A = A0.slice().sort((p, q) => q.y - p.y || p.x - q.x), B = B0.slice().sort((p, q) => q.y - p.y || p.x - q.x);
    const N = Math.max(A.length, B.length), out = [];
    for (let i = 0; i < N; i++) {
      const f = A[Math.floor(i * A.length / N)], t = B[Math.floor(i * B.length / N)];
      out.push({ f, t, delay: (1 - (f.y + SIZE / 2) / SIZE) * .22 + Math.random() * .06, arc: (Math.random() * .6 + .2) * (Math.random() < .5 ? -1 : 1) * (soft ? 1.6 : 2.4),
        melt: Math.random() * .4 });
    }
    return out;
  }

  /* ---------- renderer ---------- */
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: FILM }); }
  catch (e) { document.documentElement.classList.add('no3d'); return; }
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x000000, 0);
  renderer.autoClear = false;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(24, 1, 10, 20000); // 1 unit = 1 CSS px at z = 0
  scene.add(new THREE.AmbientLight(0xffffff, Math.PI * .52));
  const key = new THREE.DirectionalLight(0xffffff, Math.PI * .5); key.position.set(-3, 5, 9); scene.add(key);
  const back = new THREE.DirectionalLight(0xffffff, Math.PI * .28); back.position.set(3, 4, -9); scene.add(back);
  const dummy = new THREE.Object3D(), col = new THREE.Color();
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);

  // the travelling object (heart → poppy → outline)
  const hRoot = new THREE.Group(), hObj = new THREE.Group(); hRoot.add(hObj); scene.add(hRoot);
  let hMesh = null, P = null, outline = null;
  const lineMat = new THREE.LineBasicMaterial({ color: 0xf1ebe3, transparent: true, opacity: 0 });
  const hideMat = new THREE.MeshBasicMaterial({ colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  // the Discord mark
  const dRoot = new THREE.Group(), dObj = new THREE.Group(); dRoot.add(dObj); scene.add(dRoot);
  let dMesh = null, P2 = null, outline2 = null;
  const lineMat2 = new THREE.LineBasicMaterial({ color: 0xf1ebe3, transparent: true, opacity: 0 });
  const BG = new THREE.Color().setRGB(0x14 / 255, 0x13 / 255, 0x12 / 255, THREE.SRGBColorSpace);

  let vw = 0, vh = 0;
  function resize() {
    vw = innerWidth; vh = innerHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
    renderer.setSize(vw, vh, false);
    camera.aspect = vw / vh;
    camera.position.set(0, 0, (vh / 2) / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    camera.updateProjectionMatrix();
    wake();
  }
  addEventListener('resize', resize);

  /* ---------- anchors (viewport px) ---------- */
  const join = $('.join'), need = $('#need'), finalSec = $('.final'), dc = $('#dc-stage'), slot = $('.art-space'), joinArt = $('.join-art');
  const rectOf = (el) => el.getBoundingClientRect();
  const fromRect = (r, k) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2, size: Math.min(r.height, r.width) * k });
  const docTop = (el) => el.getBoundingClientRect().top + scrollY;
  const heroA = () => (phone.matches && slot ? fromRect(rectOf(slot), .74) : { x: vw * .74, y: vh * .48, size: Math.min(vh * .56, vw * .33) });
  const joinA = () => heroA();
  const mix = (a, b, t) => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), size: lerp(a.size, b.size, t) });

  /* ---------- drag: [data-grab="dc"] spins Discord, any other [data-grab] spins the heart ---------- */
  const AX = new THREE.Vector3(1, 0, 0), AY = new THREE.Vector3(0, 1, 0), tq = new THREE.Quaternion();
  const spinner = () => ({ user: new THREE.Quaternion(), now: new THREE.Quaternion(), auto: new THREE.Quaternion(), vx: 0, vy: 0 });
  const SH = spinner(), SD = spinner();
  const eul = new THREE.Euler(0, 0, 0, 'YXZ');
  let pointer = null, drag = null, lx = 0, ly = 0, lt = 0;
  const spinBy = (sp, dx, dy) => { tq.setFromAxisAngle(AY, dx); sp.user.premultiply(tq); tq.setFromAxisAngle(AX, dy); sp.user.premultiply(tq); };
  document.querySelectorAll('[data-grab]').forEach((el) => {
    const sp = el.dataset.grab === 'dc' ? SD : SH;
    el.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      pointer = e.pointerId; drag = sp; lx = e.clientX; ly = e.clientY; lt = performance.now(); sp.vx = sp.vy = 0;
      el.setPointerCapture(e.pointerId); wake();
    });
    el.addEventListener('pointermove', (e) => {
      if (e.pointerId !== pointer) return;
      const now = performance.now(), dt = Math.max(8, now - lt), k = 5.2 / 360;
      const dx = (e.clientX - lx) * k, dy = (e.clientY - ly) * k;
      spinBy(sp, dx, dy); sp.vx = sp.vx * .5 + dx / dt * .5; sp.vy = sp.vy * .5 + dy / dt * .5;
      lx = e.clientX; ly = e.clientY; lt = now; wake();
    });
    const end = (e) => { if (e.pointerId !== pointer) return; pointer = null; drag = null; if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId); };
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((t) => el.addEventListener(t, end));
  });
  let aimX = 0, aimY = 0, mouseX = 0, mouseY = 0;
  addEventListener('pointermove', (e) => { if (e.pointerType === 'touch') return; aimX = clamp(e.clientX / innerWidth) * 2 - 1; aimY = clamp(e.clientY / innerHeight) * 2 - 1; }, { passive: true });

  function settleSpin(sp, dt, still) {
    if (drag !== sp && Math.abs(sp.vx) + Math.abs(sp.vy) > 1e-5) { spinBy(sp, sp.vx * dt, sp.vy * dt); const k = Math.exp(-dt * .0035); sp.vx *= k; sp.vy *= k; }
    sp.now.slerp(sp.user, still ? 1 : 1 - Math.exp(-dt * .016));
    return Math.abs(sp.vx) + Math.abs(sp.vy) > 1e-5 || sp.now.angleTo(sp.user) > 1e-4;
  }

  /* ---------- loop ---------- */
  let frame = 0, last = 0, clock = 0, m1 = 0, mo = 0, md = 0, ready = false;
  function wake() { if (FILM) return; if (!frame && !document.hidden) frame = requestAnimationFrame(tick); }
  addEventListener('scroll', wake, { passive: true });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { last = 0; wake(); } });
  function place(mesh, i, x, y, z, s, c) {
    dummy.position.set(x, y, z); dummy.scale.setScalar(Math.max(.0001, s)); dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix); mesh.setColorAt(i, c);
  }

  function tick(now) {
    frame = 0;
    if (!ready || (document.hidden && !FILM)) return;
    const still = reduce.matches && !FILM;
    const dt = last ? Math.min(48, now - last) : 16.7; last = now;
    if (!still) clock += dt * .001;
    const s = scrollY;

    // keyframes (document px)
    const k1 = phone.matches ? Math.max(160, (slot ? docTop(slot) : vh * .3) - 40) : Math.max(1, join ? join.offsetTop - 72 : vh);
    const m1End = k1 * .8;                                  // the poppy is whole a little before «Как попасть» is fully open
    const oS = k1 + vh * .3, oE = oS + vh * .5;             // still whole in the middle of «Как попасть», then melts slowly into the outline
    const dS = oE - vh * .12, dE = dS + vh * .5;            // the outline slides under «Карта и сборки»
    const needTop = need ? rectOf(need).top : vh * 2;
    const finalTop = finalSec ? rectOf(finalSec).top : vh;
    const kE = finalSec ? docTop(finalSec) - vh * .92 : 1e9;
    const dcr = dc ? rectOf(dc) : { top: vh * 2, height: 1, left: 0, width: 1 };
    const k4 = dc ? docTop(dc) + dc.offsetHeight / 2 - vh * .55 : kE + vh;

    // targets; the follow is quick enough to keep up when you scroll back, but still soft
    const g1 = clamp(s / m1End), go = phone.matches ? 0 : clamp((s - oS) / (oE - oS));
    const gd = clamp((s - kE) / Math.max(1, k4 - kE));
    const damp = still ? 1 : 1 - Math.exp(-dt * .011);
    m1 += (g1 - m1) * damp; mo += (go - mo) * damp; md += (gd - md) * damp;
    const settled = Math.abs(g1 - m1) + Math.abs(go - mo) + Math.abs(gd - md) < 1e-4;
    if (settled) { m1 = g1; mo = go; md = gd; }

    const a = still ? 0 : 1;
    const e = still ? 1 : 1 - Math.exp(-dt * .005);
    mouseX += (aimX - mouseX) * e; mouseY += (aimY - mouseY) * e;
    let spinning = settleSpin(SH, dt, still);
    spinning = settleSpin(SD, dt, still) || spinning;

    renderer.setScissorTest(false); renderer.clear();
    let drew = false;

    /* heart → poppy → outline → under the background */
    let at = phone.matches ? heroA() : s <= dS ? heroA() : null;
    if (!at) { const j0 = joinA(), t = sine(clamp((s - dS) / (dE - dS))); at = { x: j0.x, y: lerp(j0.y, needTop + j0.size * .9, t), size: j0.size }; }
    const clipBottom = Math.min(vh, needTop);
    const heartVisible = clipBottom > at.y - at.size * .8 && clipBottom > 0;
    if (heartVisible) {
      hMesh.count = P.length;
      P.forEach((p, i) => {
        const u = sine(clamp((m1 - p.delay) / .58)), b = Math.sin(u * Math.PI);
        const melt = sine(clamp((mo - .2 - p.melt * .35) / .65));        // the outline shows first, then the cubes dim and shrink inside it                // all cubes dim and shrink together, slightly out of step
        col.copy(p.f.c).lerp(p.t.c, u).lerp(BG, melt * .55);
        place(hMesh, i, lerp(p.f.x, p.t.x, u), lerp(p.f.y, p.t.y, u) + b * .6, b * p.arc, lerp(p.f.s, p.t.s, u) * (1 - b * .1) * (1 - melt), col);
      });
      hMesh.instanceMatrix.needsUpdate = true; hMesh.instanceColor.needsUpdate = true;
      hMesh.visible = mo < .999;
      lineMat.opacity = .72 * sine(clamp(mo / .45));
      outline.visible = mo > .001;

      eul.set(
        a * (.09 * Math.sin(clock * .5) + mouseY * .16) + Math.sin(smooth(m1) * Math.PI) * .3,
        -.42 + a * (.22 * Math.sin(clock * .33 + .4) + mouseX * .42) + Math.sin(clamp(m1) * Math.PI) * .7,  // a soft turn away and back, never edge-on
        a * .035 * Math.sin(clock * .41),
      );
      SH.auto.setFromEuler(eul);
      hObj.quaternion.copy(SH.now).multiply(SH.auto);
      hRoot.position.set(at.x - vw / 2, vh / 2 - at.y + a * at.size * .012 * Math.sin(clock * .8), 0);
      hRoot.scale.setScalar(at.size / SIZE);
      hRoot.visible = true; dRoot.visible = false;
      renderer.setScissorTest(true); renderer.setScissor(0, vh - clipBottom, vw, clipBottom);
      renderer.render(scene, camera);
      drew = true;
    }

    /* Discord block: the poppy outline rises from under the background and rebuilds itself into Discord */
    const dcVisible = !phone.matches ? md > .001 && finalTop < vh : md > .001 && finalTop < vh;
    if (dcVisible) {
      const d0 = fromRect(dcr, .64), t = sine(clamp(md / .45));
      const sz = d0.size;
      const at2 = { x: d0.x, y: lerp(finalTop - sz * .85, d0.y, t) };
      const mb = clamp((md - .3) / .55);                          // rebuild starts once it is out from under the edge
      P2.forEach((p, i) => {
        const u = sine(clamp((mb - p.delay) / .55)), b = Math.sin(u * Math.PI);
        const grow = sine(clamp((mb - p.delay * .5) / .3));
        col.copy(p.f.c).lerp(p.t.c, u);
        place(dMesh, i, lerp(p.f.x, p.t.x, u), lerp(p.f.y, p.t.y, u) + b * .5, b * p.arc, lerp(p.f.s, p.t.s, u) * grow, col);
      });
      dMesh.instanceMatrix.needsUpdate = true; dMesh.instanceColor.needsUpdate = true;
      lineMat2.opacity = .72 * (1 - sine(clamp((mb - .05) / .4)));
      outline2.visible = lineMat2.opacity > .002;
      dMesh.visible = mb > .001;
      eul.set(
        a * (.08 * Math.sin(clock * .47 + 1) + mouseY * .14),
        -.3 + a * (.2 * Math.sin(clock * .3 + 2) + mouseX * .36) + Math.sin(clamp(mb) * Math.PI) * .6 + .3 * sine(clamp(mb)),
        a * .03 * Math.sin(clock * .39 + 1),
      );
      SD.auto.setFromEuler(eul);
      dObj.quaternion.copy(SD.now).multiply(SD.auto);
      dRoot.position.set(at2.x - vw / 2, vh / 2 - at2.y + a * sz * .012 * Math.sin(clock * .7 + 1), 0);
      dRoot.scale.setScalar(sz / SIZE);
      hRoot.visible = false; dRoot.visible = true;
      const top = Math.max(0, finalTop);
      renderer.setScissorTest(true); renderer.setScissor(0, 0, vw, vh - top);
      renderer.render(scene, camera);
      drew = true;
    }

    const moving = !still || !settled || pointer !== null || spinning;
    if (!FILM && moving && (drew || !settled)) frame = requestAnimationFrame(tick);
  }

  async function start() {
    try {
      const [heart, poppy] = await Promise.all(['assets/mc/heart_tex.png', 'assets/mc/poppy.png'].map((x) => loadImage(x).then(readPixels)));
      const H = voxelize(heart), Pp = voxelize(poppy), Dv = voxelize(discordPixels(26));
      P = plan(H.list, Pp.list);
      hMesh = new THREE.InstancedMesh(boxGeo, new THREE.MeshLambertMaterial(), P.length);
      hMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); hMesh.setColorAt(0, new THREE.Color()); hMesh.frustumCulled = false;
      outline = new THREE.Group();
      outline.add(new THREE.Mesh(Pp.faces, hideMat), new THREE.LineSegments(Pp.edges, lineMat));
      hObj.add(hMesh, outline);
      // Discord phase: the same poppy (as an outline) rebuilds into the Discord mark
      P2 = plan(Pp.list, Dv.list, true);
      dMesh = new THREE.InstancedMesh(boxGeo, new THREE.MeshLambertMaterial(), P2.length);
      dMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); dMesh.setColorAt(0, new THREE.Color()); dMesh.frustumCulled = false;
      dMesh.count = P2.length;
      outline2 = new THREE.Group();
      outline2.add(new THREE.Mesh(Pp.faces, hideMat), new THREE.LineSegments(Pp.edges, lineMat2));
      dObj.add(dMesh, outline2);
    } catch (e) { document.documentElement.classList.add('no3d'); return; }
    resize(); ready = true; wake();
  }

  if (FILM) {
    let t = 0;
    window.__film = { ready: () => ready, step: (ms) => { t += ms; tick(t); } };
    start();
  } else if (document.readyState === 'complete') setTimeout(start, 60);
  else addEventListener('load', () => setTimeout(start, 60), { once: true });
}
