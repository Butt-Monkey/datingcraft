# Инструменты

Всё ставится локально в `website/tools/` (dev-зависимости, `npm install` внутри `tools`). Глобально ничего не ставили,
на сервер ARke тоже ничего. Ничего из этого не публикуется на сайт (`_config.yml` исключает `tools/` и `docs/`).

| Инструмент | Версия | Зачем | Откуда |
|---|---|---|---|
| playwright-core | 1.x | скриншоты, OG-картинки, проверки в Edge без скачивания браузеров | npm, Microsoft |
| axe-core | 4.x | доступность (`node check.mjs`) | npm, Deque |
| html-validate | 9.x | валидность HTML (`npm run lint:html`) | npm |
| stylelint + config-standard | 16 / 38 | CSS (`npm run lint:css`) | npm |
| @biomejs/biome | 2.x | JS-линтер (`npm run lint:js`) | npm |
| lighthouse | 12.x | скорость, доступность, SEO (`node lh.mjs [адрес]`) | npm, Google |
| gitleaks | 8.30.1 | поиск секретов в истории git | GitHub release `gitleaks/gitleaks`, сверен sha256 из `checksums.txt`, лежит в `Y:\AI\datingcraft\.tools\gitleaks\` |

`npm audit` (14.12.2026): 32 замечания (22 moderate, 10 high), **все — зависимости Lighthouse**
(puppeteer-core, proxy-agent/basic-ftp, @sentry, @opentelemetry, zod). Они касаются скачивания браузеров, FTP-прокси
и разбора больших данных — мы этим не пользуемся (Lighthouse запускает уже установленный Edge и открывает только наш сайт).
На сайт ничего из этого не попадает. `npm audit fix --force` не запускали: он откатывает Lighthouse на старую мажорную версию.
Проверять после `npm update` в `tools/`.

## Скрипты в `tools/`

| Команда (из `website/tools`) | Что делает |
|---|---|
| `node serve.mjs` | сайт локально на http://127.0.0.1:5180/ как на GitHub Pages (gzip, 404.html) |
| `node shots.mjs [адрес] [--pages=index,apply] [--widths=390,1440]` | скриншоты на 11 ширинах + отчёт о мелких кнопках, горизонтальном скролле, мелких полях → `out/shots/` |
| `node check.mjs [адрес]` | axe на всех страницах, телефон и десктоп |
| `node lh.mjs [адрес] [страницы]` | Lighthouse мобайл/десктоп, таблица и `out/lh/*.json` |
| `node og.mjs` | картинки для соцсетей `assets/og/*.png` |
| `bash deploy.sh "сообщение"` | публикация (из папки `website`: `bash tools/deploy.sh`) |
| `bash rollback.sh [тег]` | откат |
| `..\..\.tools\gitleaks\gitleaks.exe git ..` | проверка на секреты |

## Что не ставили и почему

- **playwright-mcp, chrome-devtools-mcp** — в Claude Code уже есть встроенный браузер и Playwright через скрипты; MCP-серверы дали бы то же самое ещё одним процессом.
- **pa11y** — тянет свой Chromium (~150 МБ); axe-core делает те же проверки в уже установленном Edge.
- **testssl.sh** — TLS отдаёт GitHub Pages (Fastly), мы его не настраиваем; проверка заголовков и сертификата — в `REPORT.md`.
- **Скилл frontend-design / анти-слоп** — в проекте уже стоят скиллы `unslop`, `web-quality-audit`, `accessibility`, `performance`, `seo`, `core-web-vitals` (`.claude/skills`), ими и пользовались.

## Навыки против «нейрослопа» (15.12)

Проверены звёзды, лицензия и содержимое; поставлены копией в `Y:/AI/datingcraft/.claude/skills`, ничего не запускают сами.

| Навык | Источник | Лицензия | Зачем |
|---|---|---|---|
| impeccable | github.com/pbakaus/impeccable (~126 тыс. звёзд) | Apache-2.0 | правила «пола качества»: без надзаголовков, градиентного текста, глифов вместо иконок, одинаковых анимаций секций; разбор по эвристикам Нильсена |
| frontend-design | github.com/anthropics/skills | см. LICENSE.txt | направление визуала, а не шаблон |
| web-interface-guidelines | github.com/vercel-labs/web-interface-guidelines | MIT | мелочи интерфейса: фокус, формы, касания, движение |
| stop-slop | github.com/hardikpandya/stop-slop (~20 тыс.) | MIT | текст без штампов ИИ |

Бинарник движка impeccable не скачивался, скрипты «живого режима» удалены: используются только правила.
Для проверки сделаны `tools/journey.mjs` (кадры пути сердца на телефоне) и `tools/menu.mjs` (меню и нижняя панель).
