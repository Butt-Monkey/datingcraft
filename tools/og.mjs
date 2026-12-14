// Картинки для соцсетей (1200×630) для каждой страницы: assets/og/<имя>.png.
// Рисуются из HTML-шаблона ниже в Edge, тем же шрифтом и цветами, что сайт.
// Запуск: node og.mjs   (после правки заголовков страниц)
import { chromium } from 'playwright-core';
import { mkdir } from 'node:fs/promises';
import { serve } from './serve.mjs';

const CARDS = {
  index:  ['Dating Craft', 'Сервер знакомств в Майнкрафте. Друзья, своя компания или любовь.'],
  apply:  ['Заявка', 'Три коротких шага, ответ в Discord и на сайте по коду.'],
  status: ['Статус заявки', 'Введи код и узнай, что решили модераторы.'],
  packs:  ['Сборки модов', 'Голосовой чат или полная: голос, FPS и удобства. 1.21.11.'],
  map:    ['Живая карта', 'Остров-спавн и большой мир, игроки в реальном времени.'],
  faq:    ['Вопросы', 'Как зайти, бесплатно ли и безопасно ли знакомиться.']
};
const server = await serve(5193);
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, bypassCSP: true });
await mkdir(new URL('../assets/og/', import.meta.url), { recursive: true });
for (const [name, [title, sub]] of Object.entries(CARDS)) {
  await page.goto('http://127.0.0.1:5193/404.html');            // страница сайта: тот же адрес для шрифтов и стилей
  await page.setContent(`<!doctype html><html lang="ru"><head><base href="http://127.0.0.1:5193/">
    <link rel="stylesheet" href="assets/site.css"></head><body class="og-card">
    <div class="og-in">
      <div class="og-top"><img class="px" src="assets/mc/heart.svg" alt="">Dating Craft</div>
      <h1>${title}</h1><p>${sub}</p>
      <div class="og-bottom">datingcraft.ru</div>
    </div>
    <img class="og-isl px" src="assets/island.png" alt=""></body></html>`);
  await page.addStyleTag({ content: `
    .og-card { margin: 0; width: 1200px; height: 630px; overflow: hidden; background: #141312; position: relative; }
    .og-in { position: absolute; inset: 64px 72px; display: flex; flex-direction: column; z-index: 2; }
    .og-top { display: flex; align-items: center; gap: 14px; font-size: 30px; font-weight: 600; letter-spacing: -.01em; }
    .og-top img { width: 30px; height: 30px; }
    .og-card h1 { margin-top: auto; font-size: ${title.length > 12 ? 92 : 120}px; line-height: .95; font-weight: 600; letter-spacing: -.055em; max-width: 700px; }
    .og-card p { margin-top: 24px; font-size: 32px; line-height: 1.3; color: #b8b0a6; max-width: 640px; }
    .og-bottom { margin-top: 40px; font-size: 26px; color: #e48593; font-weight: 500; }
    .og-isl { position: absolute; right: -60px; top: 50%; width: 520px; height: 520px; transform: translateY(-50%); border-radius: 28px; opacity: .92; }
    .og-card::after { content: ""; position: absolute; inset: 0; background: linear-gradient(90deg, #141312 52%, rgba(20,19,18,.2) 80%, rgba(20,19,18,0)); z-index: 1; }` });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(200);
  const out = new URL(`../assets/og/${name}.png`, import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
  await page.screenshot({ path: out });
  console.log('og', name);
}
await browser.close();
server.close();
