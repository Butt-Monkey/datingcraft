"""Единые шапка, телефонное меню, нижняя панель и подвал для всех страниц сайта.

Запуск из папки website:  python -I tools/partials.py
Правится только этот файл, страницы обновляются сами (куски между маркерами <!--@top--> … <!--/@top--> и т.п.).
"""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DISCORD = "https://discord.gg/dhGdzAnNj5"
TG = "https://t.me/datingcraft"

# страница: (префикс ссылок, какой пункт меню текущий, кнопка в шапке, нижняя панель)
PAGES = {
    "index.html": ("", "home", "apply", True),
    "faq.html": ("", "faq", "apply", True),
    "packs.html": ("", "packs", "apply", False),
    "404.html": ("/", "", "apply", True),
    "apply.html": ("", "apply", "status", False),
    "status.html": ("", "status", "apply", False),
    "map.html": ("", "map", "apply", False),
}

SYMBOLS = """<svg class="symbols" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <symbol id="i-go" viewBox="0 0 24 24"><path d="M7 17 17 7M9 7h8v8"/></symbol>
  <symbol id="i-right" viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></symbol>
  <symbol id="i-left" viewBox="0 0 24 24"><path d="M19 12H5M11 6l-6 6 6 6"/></symbol>
  <symbol id="i-down" viewBox="0 0 24 24"><path d="M12 5v14M6 13l6 6 6-6"/></symbol>
  <symbol id="i-copy" viewBox="0 0 24 24"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></symbol>
  <symbol id="i-plus" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></symbol>
  <symbol id="i-check" viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5"/></symbol>
  <symbol id="i-dc" viewBox="0 0 71 55"><path d="M60.1 4.9A58.5 58.5 0 0 0 45.6.4a40.8 40.8 0 0 0-2 3.8 54 54 0 0 0-16.2 0A37.4 37.4 0 0 0 25.5.4 58.4 58.4 0 0 0 10.9 4.9C1.6 18.7-1 32.2.3 45.5a58.8 58.8 0 0 0 17.8 9 42 42 0 0 0 3.6-5.9 38.7 38.7 0 0 1-5.6-2.7l1.4-1.1a42 42 0 0 0 35.9 0l1.4 1.1a36.3 36.3 0 0 1-5.6 2.7 47.2 47.2 0 0 0 3.6 5.9 58.6 58.6 0 0 0 17.8-9c1.5-15.3-2.5-28.7-10.5-40.6ZM23.7 37.4c-3.5 0-6.4-3.2-6.4-7.2s2.8-7.2 6.4-7.2 6.5 3.3 6.4 7.2c0 4-2.8 7.2-6.4 7.2Zm23.6 0c-3.5 0-6.4-3.2-6.4-7.2s2.8-7.2 6.4-7.2 6.5 3.3 6.4 7.2c0 4-2.8 7.2-6.4 7.2Z"/></symbol>
  <symbol id="i-tg" viewBox="0 0 24 24"><path d="M21.4 4.3 2.9 11.4c-1 .4-1 1.6 0 1.9l4.6 1.5 1.8 5.6c.2.7 1.1.9 1.6.4l2.6-2.5 4.9 3.6c.6.4 1.4.1 1.6-.6l3.3-15.5c.2-.9-.6-1.6-1.5-1.3ZM9.6 14.5l8.6-7.6-6.9 8.8-.3 3-1.4-4.2Z"/></symbol>
</svg>"""


def icon(name, cls="ico"):
    return f'<svg class="{cls}" aria-hidden="true"><use href="#i-{name}"/></svg>'


def build(page):
    p, cur, cta, dock = PAGES[page]
    home = p or "./"
    join = "#join" if page == "index.html" else f"{p}./#join".replace("/./", "/").replace("./#", "./#")
    if p == "/":
        join = "/#join"

    def link(key, href, text, extra=""):
        aria = ' aria-current="page"' if cur == key else ""
        return f'<a href="{href}"{aria}{extra}>{text}</a>'

    ext = ' target="_blank" rel="noopener"'
    nav = "\n      ".join([
        link("join", join, "Как попасть"),
        link("map", f"{p}map.html", "Карта"),
        link("packs", f"{p}packs.html", "Сборки"),
        link("faq", f"{p}faq.html", "Вопросы"),
        link("dc", DISCORD, "Discord", ext),
    ])
    if cta == "status":
        top_cta = f'<a class="btn btn-line btn-sm top-cta" href="{p}status.html">Статус заявки</a>'
    else:
        top_cta = f'<a class="btn btn-main btn-sm top-cta" href="{p}apply.html">Подать заявку</a>'
    solid = "" if page == "index.html" else " solid"

    header = f"""<header class="top{solid}" id="top">
  <div class="wrap">
    <a class="logo" href="{home}" aria-label="Dating Craft, на главную"><span class="beat"><img class="px" src="{p}assets/mc/heart.svg" width="18" height="18" alt=""></span>Dating Craft</a>
    <nav class="nav" aria-label="Разделы">
      {nav}
    </nav>
    {top_cta}
    <button class="menu-btn" type="button" aria-label="Открыть меню" aria-controls="mmenu" aria-expanded="false"><span></span><span></span></button>
  </div>
</header>"""
    if page == "map.html":
        mnav = "\n    ".join([link("join", join, "Как попасть"), link("packs", f"{p}packs.html", "Сборки"), link("dc", DISCORD, "Discord", ext)])
        header = f"""<header class="mapbar" id="top">
  <a class="logo" href="{home}" aria-label="Dating Craft, на главную"><span class="beat"><img class="px" src="{p}assets/mc/heart.svg" width="18" height="18" alt=""></span>Dating Craft</a>
  <div class="seg" role="tablist" aria-label="Вид карты">
    <button type="button" role="tab" data-m="flat" aria-selected="true">Плоская</button>
    <button type="button" role="tab" data-m="3d" aria-selected="false">3D</button>
  </div>
  <span class="sp"></span>
  <nav class="nav" aria-label="Разделы">
    {mnav}
  </nav>
  <a class="btn btn-line btn-sm direct" id="direct" href="#" target="_blank" rel="noopener" title="Та же карта на всю вкладку">На весь экран</a>
  {top_cta}
  <button class="menu-btn" type="button" aria-label="Открыть меню" aria-controls="mmenu" aria-expanded="false"><span></span><span></span></button>
</header>"""
    top = f"""<!--@top-->
<a class="skip" href="#main">К содержимому</a>
{SYMBOLS}
{header}
<nav class="mmenu" id="mmenu" aria-label="Меню" inert>
  <div class="mmenu-in">
    <ul class="mm-main">
      <li>{link("join", join, "Как попасть")}</li>
      <li>{link("map", f"{p}map.html", "Живая карта")}</li>
      <li>{link("packs", f"{p}packs.html", "Сборки модов")}</li>
      <li>{link("faq", f"{p}faq.html", "Частые вопросы")}</li>
      <li>{link("status", f"{p}status.html", "Статус заявки")}</li>
    </ul>
    <ul class="mm-soc">
      <li><a href="{DISCORD}"{ext}>{icon("dc", "ico dc")}Discord</a></li>
      <li><a href="{TG}"{ext}>{icon("tg", "ico")}Telegram</a></li>
    </ul>
    <div class="mm-foot">
      <button class="ip" type="button" data-copy="datingcraft.ru" aria-label="Скопировать адрес сервера datingcraft.ru"><span class="ip-l">Адрес сервера</span><span class="v">datingcraft.ru</span>{icon("copy")}</button>
      <a class="btn btn-main" href="{p}apply.html">Подать заявку {icon("right", "ico ico-right")}</a>
    </div>
  </div>
</nav>
<!--/@top-->"""

    dock_html = f"""<!--@dock-->
<div class="dock" id="dock" inert><a class="btn btn-main" href="{p}apply.html">Подать заявку {icon("right", "ico ico-right")}</a></div>
<!--/@dock-->""" if dock else "<!--@dock--><!--/@dock-->"

    foot = f"""<!--@foot-->
<footer class="foot">
  <div class="wrap">
    <div class="foot-top">
      <div class="foot-brand">
        <a class="logo" href="{home}"><span class="beat"><img class="px" src="{p}assets/mc/heart.svg" width="18" height="18" alt=""></span>Dating Craft</a>
        <button class="ip" type="button" data-copy="datingcraft.ru" aria-label="Скопировать адрес сервера datingcraft.ru"><span class="v">datingcraft.ru</span>{icon("copy")}</button>
      </div>
      <nav class="foot-cols" aria-label="Подвал">
        <div><h2>Сервер</h2><ul>
          <li>{link("join", join, "Как попасть")}</li>
          <li>{link("map", f"{p}map.html", "Живая карта")}</li>
          <li>{link("packs", f"{p}packs.html", "Сборки модов")}</li>
          <li>{link("faq", f"{p}faq.html", "Частые вопросы")}</li>
        </ul></div>
        <div><h2>Заявка</h2><ul>
          <li>{link("apply", f"{p}apply.html", "Подать заявку")}</li>
          <li>{link("status", f"{p}status.html", "Статус заявки")}</li>
        </ul></div>
        <div><h2>Общение</h2><ul>
          <li><a href="{DISCORD}"{ext}>Discord</a></li>
          <li><a href="{TG}"{ext}>Telegram</a></li>
        </ul></div>
      </nav>
    </div>
    <div class="foot-bottom">
      <span>© 2026 Dating Craft</span>
      <span class="sp">Не связан с Mojang и Microsoft</span>
    </div>
  </div>
</footer>
<!--/@foot-->"""
    return top, dock_html, foot


def put(s, tag, html, fallback):
    pat = re.compile(rf"<!--@{tag}-->.*?<!--/@{tag}-->", re.S)
    if pat.search(s):
        return pat.sub(lambda m: html, s, count=1)
    return fallback(s, html)


def first_time_top(s, html):
    # снимаем старые skip, символы, шапку и меню
    s = re.sub(r'<a class="skip".*?</a>\s*', "", s, count=1, flags=re.S)
    s = re.sub(r'<svg class="symbols".*?</svg>\s*', "", s, count=1, flags=re.S)
    s = re.sub(r'<header class="(top|mapbar).*?</header>\s*', "", s, count=1, flags=re.S)
    s = re.sub(r'<nav class="mmenu".*?</nav>\s*', "", s, count=1, flags=re.S)
    return re.sub(r"(<body[^>]*>\n?)", lambda m: m.group(1) + html + "\n", s, count=1)


def first_time_foot(s, html):
    if "<footer" in s:
        return re.sub(r"<footer.*?</footer>", lambda m: html, s, count=1, flags=re.S)
    return s.replace("</main>", "</main>\n" + html, 1)


def first_time_dock(s, html):
    return s.replace("<!--/@foot-->", "<!--/@foot-->\n" + html, 1)


def main():
    for page in PAGES:
        f = ROOT / page
        s = f.read_text(encoding="utf-8")
        top, dock, foot = build(page)
        s = put(s, "top", top, first_time_top)
        if page == "map.html":  # карта на весь экран: без подвала и нижней панели
            f.write_text(s, encoding="utf-8", newline="")
            print("ok", page)
            continue
        s = put(s, "foot", foot, first_time_foot)
        s = put(s, "dock", dock, first_time_dock)
        if 'class="toast"' not in s:
            s = s.replace("<!--/@dock-->", '<!--/@dock-->\n<div class="toast" role="status" aria-live="polite"></div>', 1)
        f.write_text(s, encoding="utf-8", newline="")
        print("ok", page)


if __name__ == "__main__":
    sys.exit(main())
