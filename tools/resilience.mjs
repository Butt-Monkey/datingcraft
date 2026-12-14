// Устойчивость: страницы без JavaScript и на медленной сети (Slow 3G через DevTools).
// Запуск: node resilience.mjs [адрес]
import { chromium } from 'playwright-core';
import { serve } from './serve.mjs';

let base = process.argv[2], server;
if (!base) { server = await serve(5194); base = 'http://127.0.0.1:5194/'; }
const browser = await chromium.launch({ channel: 'msedge', headless: true });

// 1. Без JavaScript: контент виден, форма показывает все поля и подсказку
const nojs = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 800 } });
for (const p of ['', 'apply.html', 'status.html', 'packs.html', 'faq.html']) {
  const page = await nojs.newPage();
  await page.goto(base + p);
  const r = await page.evaluate(() => ({
    h1: document.querySelector('h1')?.innerText.replace(/\s+/g, ' '),
    visibleText: document.body.innerText.length,
    noscript: !!document.querySelector('noscript'),
    fields: [...document.querySelectorAll('input:not([type=checkbox]):not(#site), textarea')].filter(e => e.offsetParent).length
  }));
  console.log('без JS', (p || 'index').padEnd(12), JSON.stringify(r));
  await page.close();
}
await nojs.close();

// 2. Slow 3G: ~400 кбит/с, задержка 400 мс
const ctx = await browser.newContext({ viewport: { width: 390, height: 800 } });
for (const p of ['', 'apply.html', 'status.html']) {
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 400, downloadThroughput: 400 * 1024 / 8, uploadThroughput: 400 * 1024 / 8 });
  const t0 = Date.now();
  await page.goto(base + p, { waitUntil: 'domcontentloaded', timeout: 60000 });
  const dcl = Date.now() - t0;
  await page.waitForLoadState('load', { timeout: 90000 });
  const load = Date.now() - t0;
  const fcp = await page.evaluate(() => Math.round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime || 0));
  console.log('Slow 3G', (p || 'index').padEnd(12), `первая отрисовка ${fcp} мс, DOM ${dcl} мс, всё загружено ${load} мс`);
  await page.close();
}
await browser.close();
server?.close();
