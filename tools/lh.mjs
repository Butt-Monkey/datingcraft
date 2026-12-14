// Lighthouse для страниц сайта, мобайл и десктоп. Итог — таблица в консоли и out/lh/*.json.
// Запуск: node lh.mjs [base-url] [страницы через запятую]
//   node lh.mjs https://datingcraft.ru/            — живой сайт
//   node lh.mjs                                     — локальная папка (порт 5192)
import { execFile } from 'node:child_process';
import { mkdir, readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { promisify } from 'node:util';
import { serve } from './serve.mjs';

const run = promisify(execFile);
const EDGE = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe'].find(existsSync);
let base = process.argv[2], server;
if (!base) { server = await serve(5192); base = 'http://127.0.0.1:5192/'; }
const pages = (process.argv[3] || ',apply.html,status.html,packs.html,faq.html').split(',');
await mkdir('out/lh', { recursive: true });
const rows = [];
for (const p of pages) for (const mode of ['mobile', 'desktop']) {
  const name = `${(p || 'index').replace('.html', '')}-${mode}`;
  const out = `out/lh/${name}.json`;
  const flags = [base + p, '--quiet', '--output=json', `--output-path=${out}`, `--chrome-path=${EDGE}`,
    '--chrome-flags=--headless=new --no-sandbox', '--only-categories=performance,accessibility,best-practices,seo'];
  if (mode === 'desktop') flags.push('--preset=desktop');
  try { await run(process.execPath, ['node_modules/lighthouse/cli/index.js', ...flags], { maxBuffer: 1 << 26 }); }
  catch (e) { if (!existsSync(out)) { console.log(name, 'ошибка', e.message.split('\n')[0]); continue; } }
  const j = JSON.parse(await readFile(out, 'utf8'));
  const c = j.categories, a = j.audits;
  rows.push({ page: name, perf: Math.round(c.performance.score * 100), a11y: Math.round(c.accessibility.score * 100),
    bp: Math.round(c['best-practices'].score * 100), seo: Math.round(c.seo.score * 100),
    LCP: a['largest-contentful-paint'].displayValue, CLS: a['cumulative-layout-shift'].displayValue,
    TBT: a['total-blocking-time'].displayValue, KB: Math.round(a['total-byte-weight'].numericValue / 1024) });
  console.log(rows.at(-1));
}
console.table(rows);
server?.close();
