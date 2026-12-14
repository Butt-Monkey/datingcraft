// Скриншоты всех страниц на всех ширинах + автоматические замечания:
// горизонтальный скролл, мелкие тач-цели (<44px), поля ввода с шрифтом <16px
// (iOS зумит страницу), ошибки в консоли.
// Запуск: node shots.mjs [base-url] [--pages=index,apply] [--widths=390,1440] [--full]
// Без base-url поднимает локальный сервер. Картинки и report.json — в tools/out/shots/.
import { chromium } from 'playwright-core';
import { mkdir, writeFile } from 'node:fs/promises';
import { serve } from './serve.mjs';

const args = process.argv.slice(2);
const opt = k => (args.find(a => a.startsWith(`--${k}=`)) || '').split('=')[1];
let base = args.find(a => !a.startsWith('--'));
let server;
if (!base) { server = await serve(5190); base = 'http://127.0.0.1:5190/'; }
const PAGES = (opt('pages') || 'index,apply,status,packs,map,faq,404').split(',');
const WIDTHS = (opt('widths') || '320,360,375,390,414,768,1024,1280,1440,1920,2560').split(',').map(Number);
const FULL = args.includes('--full');
const OUT = new URL('./out/shots/', import.meta.url);
await mkdir(OUT, { recursive: true });

const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const report = [];
for (const w of WIDTHS) {
  const h = w < 768 ? 800 : w < 1280 ? 1024 : 900;
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: w < 1024, isMobile: w < 768 });
  for (const p of PAGES) {
    const page = await ctx.newPage();
    const errors = [];
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', e => errors.push(String(e)));
    const url = base + (p === 'index' ? '' : p === '404' ? 'nope-' + w : p + '.html');
    try { await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 }); } catch (e) { errors.push('goto: ' + e.message.split('\n')[0]); }
    await page.waitForTimeout(600);
    // проезжаем страницу, чтобы сработали появления при прокрутке (.reveal), и возвращаемся наверх
    await page.evaluate(async () => {
      for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight * 0.6) { scrollTo(0, y); await new Promise(r => setTimeout(r, 120)); }
      document.querySelectorAll('.reveal').forEach(el => el.classList.add('in'));
      scrollTo(0, 0); await new Promise(r => setTimeout(r, 400));
    });
    const info = await page.evaluate(() => {
      const de = document.documentElement;
      const vis = el => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
      const small = [...document.querySelectorAll('a[href], button, input:not([type=hidden]):not(.hp), select, textarea, summary, label:has(input)')]
        .filter(vis).filter(el => !el.closest('[hidden],[inert],.mmenu'))
        .map(el => { const r = el.getBoundingClientRect(); return { t: (el.innerText || el.getAttribute('aria-label') || el.name || el.tagName).trim().slice(0, 30), w: Math.round(r.width), h: Math.round(r.height) }; })
        .filter(r => r.h < 44 || r.w < 44);
      const tinyInputs = [...document.querySelectorAll('input:not(.hp), textarea, select')].filter(vis)
        .filter(el => parseFloat(getComputedStyle(el).fontSize) < 16).map(el => el.name || el.id);
      const wide = [...document.querySelectorAll('body *')].filter(el => { const r = el.getBoundingClientRect(); return r.right > de.clientWidth + 1 && vis(el) && getComputedStyle(el).position !== 'fixed'; })
        .slice(0, 5).map(el => el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.split(' ')[0] : ''));
      return { overflowX: de.scrollWidth > de.clientWidth, scrollW: de.scrollWidth, height: de.scrollHeight, small, tinyInputs, wide, title: document.title };
    });
    const file = `${p}-${w}.png`;
    await page.screenshot({ path: new URL(file, OUT).pathname.replace(/^\/([A-Za-z]:)/, '$1'), fullPage: FULL || w <= 1440 });
    report.push({ page: p, width: w, file, errors, ...info });
    const flags = [info.overflowX && 'OVERFLOW-X', info.small.length && `small:${info.small.length}`, info.tinyInputs.length && 'input<16px', errors.length && `errors:${errors.length}`].filter(Boolean);
    console.log(`${p.padEnd(7)} ${String(w).padStart(4)}  ${flags.join(' ') || 'ok'}`);
    await page.close();
  }
  await ctx.close();
}
await writeFile(new URL('report.json', OUT), JSON.stringify(report, null, 1));
await browser.close();
server?.close();
