// Снимок открытого телефонного меню и нижней панели: node menu.mjs [url]
import { chromium } from 'playwright-core';
const url = process.argv[2] || 'http://127.0.0.1:5180/faq.html';
const b = await chromium.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe' });
const p = await b.newPage({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });
await p.goto(url, { waitUntil: 'networkidle' });
await p.evaluate(() => scrollTo(0, 500)); await p.waitForTimeout(900);
await p.screenshot({ path: new URL('./out/dock.png', import.meta.url).pathname.slice(1) });
await p.click('.menu-btn'); await p.waitForTimeout(900);
await p.screenshot({ path: new URL('./out/menu.png', import.meta.url).pathname.slice(1) });
await b.close();
console.log('ok');
