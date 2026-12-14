// Доступность (axe-core) для всех страниц на телефоне и десктопе.
// Запуск: node check.mjs [base-url]   — без адреса проверяет локальную папку.
// Падает (код 1), если есть нарушения уровня serious/critical.
import { chromium } from 'playwright-core';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { serve } from './serve.mjs';

const require = createRequire(import.meta.url);
const AXE = await readFile(require.resolve('axe-core/axe.min.js'), 'utf8');
let base = process.argv[2], server;
if (!base) { server = await serve(5191); base = 'http://127.0.0.1:5191/'; }
const PAGES = ['', 'apply.html', 'status.html', 'packs.html', 'map.html', 'faq.html', 'privacy.html', 'nope-404'];
const browser = await chromium.launch({ channel: 'msedge', headless: true });
let bad = 0;
for (const [w, h] of [[390, 800], [1440, 900]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, bypassCSP: true });
  for (const p of PAGES) {
    const page = await ctx.newPage();
    const r = await page.goto(base + p, { waitUntil: 'load' }).catch(() => null);
    if (!r || (r.status() === 404 && p !== 'nope-404')) { console.log(`${w} ${p || 'index'}: нет страницы`); await page.close(); continue; }
    await page.waitForTimeout(500);
    await page.evaluate(() => document.querySelectorAll('.reveal').forEach(el => el.classList.add('in')));
    await page.waitForTimeout(800);  // дождаться конца анимаций появления, иначе контраст считается по полупрозрачному
    await page.addScriptTag({ content: AXE });
    const res = await page.evaluate(() => window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] }));
    const v = res.violations;
    const serious = v.filter(x => x.impact === 'serious' || x.impact === 'critical');
    bad += serious.length;
    console.log(`${w} ${(p || 'index').padEnd(12)} нарушений: ${v.length} (серьёзных ${serious.length})`);
    for (const x of v) console.log(`   [${x.impact}] ${x.id}: ${x.help} — ${x.nodes.slice(0, 3).map(n => n.target.join(' ')).join(' | ')}`);
    await page.close();
  }
  await ctx.close();
}
await browser.close();
server?.close();
process.exit(bad ? 1 : 0);
