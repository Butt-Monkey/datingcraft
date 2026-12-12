// Hero object: an original Minecraft item texture extruded pixel by pixel, the way the game draws an item in hand.
// Cookie, cake, poppy = «друзья, своя компания или любовь» from the headline.
// Sticky stage over hero + «Как попасть»: below the edge of the next section the item is drawn as its block outline.
import * as THREE from './vendor/three.module.min.js';

const stage = document.getElementById('stage');
if (stage) init();

function init() {
  const canvas = stage.querySelector('canvas');
  const ground = stage.querySelector('.ground');
  const grab = stage.querySelector('.grab');
  const fallback = stage.querySelector('.fallback');
  const hero = document.querySelector('.hero');
  const join = document.querySelector('.join');
  const titleEl = document.getElementById('scene-title');
  const hearts = Array.from(document.querySelectorAll('.hearts img'));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const phone = matchMedia('(max-width: 760px), (max-aspect-ratio: 4/5) and (max-width: 1024px)');

  const ITEMS = [
    { src: 'assets/mc/cookie.png', name: 'Дружба' },
    { src: 'assets/mc/cake.png', name: 'Компания' },
    { src: 'assets/mc/poppy.png', name: 'Любовь' },
  ];
  const HEART = 'assets/mc/heart.png', EMPTY = 'assets/mc/heart_empty.png';

  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const smooth = (v) => v * v * (3 - 2 * v);

  /* ---------- state ---------- */
  let index = 0, target = 0, switching = false, switchStart = 0;
  let aimX = 0, aimY = 0, mouseX = 0, mouseY = 0;
  let dragX = 0, dragY = 0, angX = 0, angY = 0, pointer = null, px0 = 0, py0 = 0, dx0 = 0, dy0 = 0;
  let turn = 0, turnNow = 0;
  let viewW = 0, viewH = 0, dpr = 1, clock = 0, last = 0, frame = 0, visible = true, lastTouch = performance.now();
  let renderer = null, scene, camera, items = [];

  /* ---------- controls (work even without WebGL) ---------- */
  function select(next) {
    target = (next + ITEMS.length) % ITEMS.length;
    titleEl.textContent = ITEMS[target].name;
    hearts.forEach((h, i) => { h.src = i <= target ? HEART : EMPTY; });
    if (fallback) fallback.src = ITEMS[target].src;
    if (!renderer || reduce.matches) { index = target; switching = false; }
    else { switchStart = performance.now(); switching = true; }
    wake();
  }
  document.getElementById('scene-prev').addEventListener('click', () => { lastTouch = performance.now(); select(target - 1); });
  document.getElementById('scene-next').addEventListener('click', () => { lastTouch = performance.now(); select(target + 1); });

  window.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch' || pointer !== null) return;
    aimX = clamp(e.clientX / innerWidth) * 2 - 1;
    aimY = clamp(e.clientY / innerHeight) * 2 - 1;
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { aimX = 0; aimY = 0; });

  grab.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    pointer = e.pointerId; px0 = e.clientX; py0 = e.clientY; dx0 = dragX; dy0 = dragY;
    grab.setPointerCapture(e.pointerId); lastTouch = performance.now();
  });
  grab.addEventListener('pointermove', (e) => {
    if (e.pointerId !== pointer) return;
    const k = 4.4 / Math.max(320, viewW);
    dragX = dx0 + (e.clientX - px0) * k;
    dragY = clamp(dy0 + (e.clientY - py0) * k, -1.1, 1.1);
    lastTouch = performance.now();
  });
  const endDrag = (e) => {
    if (e.pointerId !== pointer) return;
    pointer = null;
    if (grab.hasPointerCapture(e.pointerId)) grab.releasePointerCapture(e.pointerId);
  };
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((t) => grab.addEventListener(t, endDrag));

  // hovering a step turns the object a little, like the accordion in a studio site
  document.querySelectorAll('.steps li[data-turn]').forEach((li) => {
    li.addEventListener('pointerenter', () => { turn = Number(li.dataset.turn) * .9; });
    li.addEventListener('focusin', () => { turn = Number(li.dataset.turn) * .9; });
  });

  /* ---------- geometry from pixels ---------- */
  function loadImage(src) {
    return new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = src; });
  }
  function pixels(img) {
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
    return { w: img.width, h: img.height, d: g.getImageData(0, 0, img.width, img.height).data };
  }
  function extrude({ w, h, d }) {
    const pos = [], nor = [], col = [];
    const solid = (x, y) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] > 127;
    const color = new THREE.Color();
    const Z = .5;
    function quad(a, b, c, e, n, rgb) {
      for (const p of [a, b, c, a, c, e]) { pos.push(...p); nor.push(...n); col.push(rgb.r, rgb.g, rgb.b); }
    }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (!solid(x, y)) continue;
      const i = (y * w + x) * 4;
      color.setRGB(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255, THREE.SRGBColorSpace);
      const x0 = x - w / 2, x1 = x0 + 1, y1 = h / 2 - y, y0 = y1 - 1;
      quad([x0, y0, Z], [x1, y0, Z], [x1, y1, Z], [x0, y1, Z], [0, 0, 1], color);
      quad([x1, y0, -Z], [x0, y0, -Z], [x0, y1, -Z], [x1, y1, -Z], [0, 0, -1], color);
      if (!solid(x - 1, y)) quad([x0, y0, -Z], [x0, y0, Z], [x0, y1, Z], [x0, y1, -Z], [-1, 0, 0], color);
      if (!solid(x + 1, y)) quad([x1, y0, Z], [x1, y0, -Z], [x1, y1, -Z], [x1, y1, Z], [1, 0, 0], color);
      if (!solid(x, y - 1)) quad([x0, y1, Z], [x1, y1, Z], [x1, y1, -Z], [x0, y1, -Z], [0, 1, 0], color);
      if (!solid(x, y + 1)) quad([x0, y0, -Z], [x1, y0, -Z], [x1, y0, Z], [x0, y0, Z], [0, -1, 0], color);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.computeBoundingBox();
    const c = new THREE.Vector3(); g.boundingBox.getCenter(c); g.translate(-c.x, -c.y, 0);
    return g;
  }

  const solidMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .92, metalness: 0 });
  const lineMat = new THREE.LineBasicMaterial({ color: 0xf1ebe3, transparent: true, opacity: .7 });
  const hideMat = new THREE.MeshBasicMaterial({ colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });

  function build(pix) {
    const geo = extrude(pix);
    const group = new THREE.Group();
    const solid = new THREE.Mesh(geo, solidMat);
    const occluder = new THREE.Mesh(geo, hideMat);
    const outline = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 30), lineMat);
    group.add(solid, occluder, outline);
    group.visible = false;
    scene.add(group);
    return { group, solid, occluder, outline };
  }

  /* ---------- renderer ---------- */
  async function start() {
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch (e) { renderer = null; }
    if (!renderer) { stage.classList.add('no3d'); return; }
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setClearColor(0x000000, 0);
    renderer.autoClear = false;
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(26, 1, 1, 400);
    scene.add(new THREE.HemisphereLight(0xfff3e8, 0x2b211d, 2.2));
    const key = new THREE.DirectionalLight(0xffe6cc, 2.6); key.position.set(-6, 9, 10); scene.add(key);
    const rim = new THREE.DirectionalLight(0xe48593, 2.2); rim.position.set(8, -2, -7); scene.add(rim);
    const fill = new THREE.DirectionalLight(0xfff3e8, .6); fill.position.set(6, 2, 8); scene.add(fill);
    try {
      const imgs = await Promise.all(ITEMS.map((it) => loadImage(it.src)));
      items = imgs.map((im) => build(pixels(im)));
    } catch (e) { renderer = null; stage.classList.add('no3d'); return; }
    layout();
    wake();
  }

  function layout() {
    if (!renderer) return;
    const w = Math.max(1, Math.round(stage.clientWidth)), h = Math.max(1, Math.round(stage.clientHeight));
    const ratio = Math.min(devicePixelRatio || 1, 2, Math.sqrt(2.6e6 / (w * h)));
    if (w === viewW && h === viewH && ratio === dpr) return;
    viewW = w; viewH = h; dpr = ratio;
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const t = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const fitH = phone.matches ? .74 : .56, fitW = phone.matches ? .66 : .62;
    camera.position.set(0, 0, Math.max(16 / (fitH * t), 16 / (fitW * camera.aspect * t)));
    camera.updateProjectionMatrix();
  }
  window.addEventListener('stage-moved', () => { viewW = 0; layout(); wake(); });
  if ('ResizeObserver' in window) new ResizeObserver(() => { layout(); wake(); }).observe(stage);
  else window.addEventListener('resize', () => { layout(); wake(); });

  /* ---------- loop ---------- */
  function wake() { if (!frame && !document.hidden) frame = requestAnimationFrame(tick); }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((es) => { visible = es[0].isIntersecting; if (visible) wake(); }, { rootMargin: '80px' }).observe(stage);
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) { cancelAnimationFrame(frame); frame = 0; } else { last = 0; wake(); } });
  window.addEventListener('scroll', wake, { passive: true });

  function tick(now) {
    frame = 0;
    if (!renderer || !items.length || document.hidden) return;
    const still = reduce.matches;
    const dt = last ? Math.min(48, now - last) : 16.7; last = now;
    if (!still) clock += dt * .001;

    // the edge of «Как попасть» inside the stage, in CSS px from the top of the stage
    const sr = stage.getBoundingClientRect();
    const edge = phone.matches || !join ? viewH : Math.round(clamp(join.getBoundingClientRect().top - sr.top, 0, viewH));
    const progress = smooth(clamp(1 - edge / viewH));
    const heroScroll = phone.matches && hero ? clamp(-hero.getBoundingClientRect().top / Math.max(1, hero.offsetHeight)) : 0;

    // slow auto-advance while nobody touches it and the hero is on screen
    if (!still && !switching && progress < .05 && now - lastTouch > 7000 && now - switchStart > 6500) select(target + 1);

    const ease = still ? 1 : 1 - Math.exp(-dt * .005);
    const dragEase = still ? 1 : 1 - Math.exp(-dt * .012);
    mouseX += (aimX - mouseX) * ease; mouseY += (aimY - mouseY) * ease;
    angX += (dragX - angX) * dragEase; angY += (dragY - angY) * dragEase;
    turnNow += (turn - turnNow) * ease;

    let scale = 1, spin = 0;
    if (switching) {
      const u = clamp((now - switchStart) / 820);
      if (u < .43) { const q = smooth(u / .43); scale = 1 - q * .996; spin = q * 1.2; }
      else { index = target; const q = smooth((u - .43) / .57); scale = .004 + q * .996; spin = (q - 1) * 1.2; }
      if (u >= 1) { index = target; switching = false; }
    }

    const a = still ? 0 : 1;
    const rx = angY + a * (.09 * Math.sin(clock * .5) + mouseY * .16) + progress * .42 + heroScroll * .5;
    const ry = angX - .42 + a * (.22 * Math.sin(clock * .33 + .4) + mouseX * .42) + progress * 2.6 + turnNow * progress + heroScroll * 1.2 + spin;
    const rz = a * .035 * Math.sin(clock * .41) - progress * .16 + spin * .3;
    const lift = a * .35 * Math.sin(clock * .8);

    items.forEach((it, i) => {
      const on = i === index;
      it.group.visible = on;
      if (!on) return;
      it.group.rotation.set(rx, ry, rz, 'YXZ');
      it.group.scale.setScalar(scale * (1 - progress * .12));
      it.group.position.set(0, (phone.matches ? .2 : .9) + lift, 0);
    });
    if (ground) ground.style.opacity = String((1 - progress) * scale * .9);

    renderer.setScissorTest(false);
    renderer.clear();
    renderer.setScissorTest(true);
    const it = items[index];
    if (edge > 0) {            // above the edge: the real item
      it.solid.visible = true; it.occluder.visible = false; it.outline.visible = false;
      renderer.setScissor(0, viewH - edge, viewW, edge);
      renderer.render(scene, camera);
    }
    if (edge < viewH) {        // below it: the outline you see when you look at a block
      it.solid.visible = false; it.occluder.visible = true; it.outline.visible = true;
      renderer.setScissor(0, 0, viewW, viewH - edge);
      renderer.render(scene, camera);
    }

    if (visible && (!still || switching)) frame = requestAnimationFrame(tick);
  }

  start();
}
