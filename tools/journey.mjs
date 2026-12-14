// Кадры прокрутки главной на телефоне: видно, как сердце едет и собирается в мак.
// node journey.mjs [url] [ширина] [высота]  → out/journey-<w>.png (кадры склеены в ряд)
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';

const url = process.argv[2] || 'http://127.0.0.1:5180/';
const w = +(process.argv[3] || 375), h = +(process.argv[4] || 812);
const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
mkdirSync(new URL('./out/', import.meta.url), { recursive: true });
const b = await chromium.launch({ executablePath: edge, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: w < 768, hasTouch: w < 768 });
await p.goto(url, { waitUntil: 'networkidle' });
await p.waitForTimeout(1500);
const stops = (process.argv[5] || '0,0.15,0.3,0.45,0.6,0.8,1.0,1.3').split(',').map(Number);
const shots = [];
for (const k of stops) {
  await p.evaluate((y) => scrollTo(0, y), Math.round(k * h));
  await p.waitForTimeout(1400);
  shots.push(await p.screenshot());
}
await b.close();
// склейка без внешних библиотек: отдаём кадры в страницу и рисуем на canvas
const b2 = await chromium.launch({ executablePath: edge });
const q = await b2.newPage({ viewport: { width: 200, height: 200 } });
const data = await q.evaluate(async ([imgs, w, h]) => {
  const c = document.createElement('canvas'); c.width = imgs.length * (w + 12); c.height = h;
  const g = c.getContext('2d'); g.fillStyle = '#555'; g.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i < imgs.length; i++) {
    const im = new Image(); im.src = 'data:image/png;base64,' + imgs[i]; await im.decode();
    g.drawImage(im, i * (w + 12), 0);
  }
  return c.toDataURL('image/png').split(',')[1];
}, [shots.map((s) => s.toString('base64')), w, h]);
const { writeFileSync } = await import('node:fs');
const out = new URL(`./out/journey-${w}.png`, import.meta.url);
writeFileSync(out, Buffer.from(data, 'base64'));
await b2.close();
console.log('ok', out.pathname);
