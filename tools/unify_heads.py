"""Один раз привести страницы к общему виду: head (CSP, OG по странице), skip-link, подвал.
Запуск из папки website: python -I tools/unify_heads.py"""
import re

CSP = ("default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; font-src 'self'; "
       "connect-src 'self' https://functions.yandexcloud.net https://*.workers.dev https://butt-monkey.github.io; "
       "frame-src https://*.workers.dev http://mc.datingcraft.ru:8187 http://mc.datingcraft.ru:8100; "
       "object-src 'none'; base-uri 'none'; form-action 'self'")
PAGES = {
    'index.html': ('', 'index', 'Dating Craft · сервер знакомств в Майнкрафте', 'Друзья, своя компания или любовь. Сервер написан с нуля, спавн открыт всем.'),
    'packs.html': ('packs.html', 'packs', 'Сборки модов · Dating Craft', 'Голосовой чат или полная сборка с FPS и удобствами. Minecraft 1.21.11, Fabric.'),
    'faq.html': ('faq.html', 'faq', 'Вопросы о Dating Craft', 'Как зайти, бесплатно ли, есть ли голосовой чат и безопасно ли знакомиться.'),
    'map.html': ('map.html', 'map', 'Живая карта · Dating Craft', 'Остров-спавн и большой мир сверху и в 3D, игроки в реальном времени.'),
}
FOOT = '''<footer class="foot">
  <div class="wrap foot-bottom">
    <span>Dating Craft, 2026</span>
    <span>Адрес сервера: datingcraft.ru</span>
    <a href="status.html">Статус заявки</a>
    <a href="faq.html">Вопросы</a>
    <a href="privacy.html">Данные</a>
    <a href="https://t.me/datingcraft" target="_blank" rel="noopener">Telegram-канал</a>
    <span class="sp">Не связан с Mojang и Microsoft</span>
  </div>
</footer>'''

for f, (path, og, title, desc) in PAGES.items():
    s = open(f, encoding='utf-8').read()
    # убрать старые og/twitter/иконки/манифест — вставим единым блоком
    s = re.sub(r'<meta (property="og:[^"]+"|name="twitter:[^"]+")[^>]*>\n', '', s)
    s = re.sub(r'<link rel="(icon|apple-touch-icon|manifest)"[^>]*>\n', '', s)
    s = re.sub(r'<meta (http-equiv="Content-Security-Policy"|name="referrer"|name="color-scheme")[^>]*>\n', '', s)
    url = 'https://datingcraft.ru/' + path
    block = f'''<meta property="og:type" content="website">
<meta property="og:site_name" content="Dating Craft">
<meta property="og:locale" content="ru_RU">
<meta property="og:url" content="{url}">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{desc}">
<meta property="og:image" content="https://datingcraft.ru/assets/og/{og}.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="assets/icons/favicon-32.png?v=2" type="image/png" sizes="32x32">
<link rel="icon" href="assets/icons/favicon.svg?v=2" type="image/svg+xml" sizes="any">
<link rel="apple-touch-icon" href="assets/icons/apple-touch-icon.png">
<link rel="manifest" href="site.webmanifest">
<meta name="color-scheme" content="dark">
'''
    s = s.replace('<meta name="theme-color" content="#141312">\n', '<meta name="theme-color" content="#141312">\n' + block, 1)
    s = s.replace('<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n',
                  '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n'
                  f'<meta http-equiv="Content-Security-Policy" content="{CSP}">\n'
                  '<meta name="referrer" content="strict-origin-when-cross-origin">\n', 1)
    s = re.sub(r'(<body[^>]*>\n)(?!<a class="skip")', r'\1<a class="skip" href="#main">К содержимому</a>\n', s, count=1)
    s = re.sub(r'<footer class="foot">.*?</footer>', FOOT, s, flags=re.S)
    # внутренние страницы: в шапке главное действие — заявка
    s = s.replace('<a class="btn btn-line btn-sm" href="./">На главную</a>', '<a class="btn btn-main btn-sm" href="apply.html">Подать заявку</a>')
    s = s.replace('<main style="padding-top:72px">', '<main class="page" id="main">')
    s = re.sub(r'<main(?![^>]*id=)([^>]*)>', r'<main\1 id="main">', s, count=1)
    open(f, 'w', encoding='utf-8', newline='\n').write(s)
    print(f, 'ok')
