// Разовая проверка: что под пальцем в центре сердца, кадры шагов/правил и карты на телефоне.
import { chromium } from 'playwright-core';
const base = process.argv[2] || 'http://127.0.0.1:5180/';
const b = await chromium.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });
await p.goto(base, { waitUntil: 'networkidle' }); await p.waitForTimeout(1500);
const hit = await p.evaluate(() => {
  const r = document.querySelector('.art-space').getBoundingClientRect();
  const el = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  const d = document.querySelector('#dc-stage');
  return { heart: el && el.className, dcTouch: getComputedStyle(d).touchAction };
});
console.log(JSON.stringify(hit));
const out = (n) => new URL(`./out/${n}.png`, import.meta.url).pathname.slice(1);
await p.evaluate(() => document.querySelector('#join .steps').scrollIntoView({ block: 'start' })); await p.evaluate(() => scrollBy(0, -80)); await p.waitForTimeout(1200);
await p.screenshot({ path: out('c-steps') });
await p.evaluate(() => document.querySelector('#rules').scrollIntoView()); await p.waitForTimeout(800);
await p.screenshot({ path: out('c-rules') });
await p.goto(base + 'map.html', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(1500);
await p.screenshot({ path: out('c-map') });
await p.click('.menu-btn'); await p.waitForTimeout(700);
await p.screenshot({ path: out('c-mapmenu') });
const d = await b.newPage({ viewport: { width: 1280, height: 800 } });
await d.goto(base + 'map.html', { waitUntil: 'domcontentloaded' }); await d.waitForTimeout(1200);
await d.screenshot({ path: out('c-mapdesk'), clip: { x: 0, y: 0, width: 1280, height: 120 } });
await d.goto(base, { waitUntil: 'networkidle' });
await d.evaluate(() => document.querySelector('#join .steps').scrollIntoView({ block: 'center' })); await d.waitForTimeout(1200);
await d.screenshot({ path: out('c-stepsdesk') });
await b.close();
