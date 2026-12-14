(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  if (/[?&]og\b/.test(location.search)) document.documentElement.classList.add('og');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var phone = window.matchMedia('(max-width: 760px), (max-aspect-ratio: 4/5) and (max-width: 1024px)');

  /* ---------- copy the server address (success / error) ---------- */
  var toast = $('.toast'), tt;
  function copy(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    return new Promise(function (ok, no) {
      var t = document.createElement('textarea'); t.value = text; t.style.position = 'fixed'; t.style.opacity = '0';
      document.body.appendChild(t); t.select();
      try { document.execCommand('copy') ? ok() : no(); } catch (e) { no(e); } finally { t.remove(); }
    });
  }
  function say(msg, ms) {
    if (!toast) return;
    toast.textContent = msg; toast.classList.add('on'); clearTimeout(tt);
    tt = setTimeout(function () { toast.classList.remove('on'); }, ms);
  }
  /* кнопка копирования: подпись меняется на «Скопировано», тост подсказывает, что дальше */
  function bindCopy(b) {
    if (b._copy) return; b._copy = 1;
    var v = $('.v', b) || b;
    b.addEventListener('click', function () {
      var text = b.getAttribute('data-copy'), label = v.textContent;
      copy(text).then(function () {
        b.classList.add('done'); v.textContent = 'Скопировано';
        say(b.getAttribute('data-msg') || 'Адрес скопирован. Вставь его в «Сетевой игре»', 2600);
        clearTimeout(b._t); b._t = setTimeout(function () { b.classList.remove('done'); v.textContent = label; }, 2000);
      }, function () { say('Не вышло скопировать: ' + text, 5000); });
    });
  }
  window.DCcopy = bindCopy;
  $$('[data-copy]').forEach(bindCopy);

  /* страницу нельзя встроить в чужой сайт (GitHub Pages не даёт поставить X-Frame-Options) */
  if (window.top !== window.self) { try { window.top.location = window.self.location.href; } catch (e) { document.body.textContent = ''; } }

  /* ---------- header ---------- */
  var top = $('#top');
  function onScroll() { if (top && !top.classList.contains('fixed-solid')) top.classList.toggle('solid', window.scrollY > 24); }
  if (top && top.classList.contains('solid')) top.classList.add('fixed-solid');
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------- phone menu ---------- */
  var menu = $('#mmenu'), menuBtn = $('.menu-btn');
  function setMenu(open) {
    if (!menu) return;
    menu.classList.toggle('open', open);
    menu.inert = !open;
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
    document.body.classList.toggle('locked', open);
    if (top) top.classList.toggle('solid', open || window.scrollY > 24);
    if (window.DCdock) window.DCdock();
  }
  if (menu && menuBtn) {
    menuBtn.addEventListener('click', function () { setMenu(menuBtn.getAttribute('aria-expanded') !== 'true'); });
    $$('a', menu).forEach(function (a) { a.addEventListener('click', function () { setMenu(false); }); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && menu.classList.contains('open')) { setMenu(false); menuBtn.focus(); } });
    phone.addEventListener('change', function () { setMenu(false); });
  }

  /* ---------- нижняя панель на телефоне: одна кнопка «Подать заявку» под большим пальцем ----------
     Появляется, когда кнопки первого экрана ушли, и прячется у финального блока и подвала,
     где своя кнопка уже на виду. */
  var dock = $('#dock');
  if (dock && 'IntersectionObserver' in window) {
    var seen = [], scrolled = false;
    var showDock = function () {
      var on = scrolled && seen.length === 0 && !document.body.classList.contains('locked');
      dock.classList.toggle('on', on); dock.inert = !on;
    };
    var dio = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        var i = seen.indexOf(e.target);
        if (e.isIntersecting && i < 0) seen.push(e.target);
        if (!e.isIntersecting && i >= 0) seen.splice(i, 1);
      });
      showDock();
    });
    $$('.intro .cta, .final, .foot, .lost .cta').forEach(function (el) { dio.observe(el); });
    var onDockScroll = function () { var s = window.scrollY > 160; if (s !== scrolled) { scrolled = s; showDock(); } };
    window.addEventListener('scroll', onDockScroll, { passive: true });
    onDockScroll();
    window.DCdock = showDock;
  }

  /* ---------- пасхалки ---------- */
  /* 1. Пять кликов по сердцу в логотипе — дождь из пиксельных сердец (без анимаций — просто тост). */
  var logoHeart = $('.logo .beat'), clicks = 0, ct;
  function rain() {
    say('Ты нашёл секрет. Сердец хватит на всех', 3200);
    if (reduce.matches) return;
    var box = document.createElement('div'); box.className = 'rain'; box.setAttribute('aria-hidden', 'true');
    for (var i = 0; i < 28; i++) {
      var h = document.createElement('img'); h.src = 'assets/mc/heart.svg'; h.alt = ''; h.className = 'px';
      h.style.left = Math.random() * 100 + 'vw'; h.style.animationDelay = Math.random() * 1.2 + 's';
      h.style.setProperty('--s', (14 + Math.random() * 22).toFixed(0) + 'px'); h.style.setProperty('--r', (Math.random() * 60 - 30).toFixed(0) + 'deg');
      box.appendChild(h);
    }
    document.body.appendChild(box); setTimeout(function () { box.remove(); }, 4200);
  }
  var home = /\/(index\.html)?$/.test(location.pathname);
  if (logoHeart && home) logoHeart.closest('a').addEventListener('click', function (e) {
    e.preventDefault(); window.scrollTo({ top: 0, behavior: reduce.matches ? 'auto' : 'smooth' }); clearTimeout(ct); ct = setTimeout(function () { clicks = 0; }, 1600);
    if (++clicks === 5) { clicks = 0; rain(); }
  });
  /* 2. Набери на клавиатуре «love» или «люблю» — тоже сердца. */
  var typed = '';
  document.addEventListener('keydown', function (e) {
    if (e.target.closest && e.target.closest('input, textarea')) return;
    typed = (typed + (e.key || '')).slice(-5).toLowerCase();
    if (/love$|люблю$/.test(typed)) { typed = ''; rain(); }
  });
  /* 3. Для тех, кто открыл консоль. */
  try { console.log('%c♥ Dating Craft', 'color:#e48593;font:600 20px Onest,sans-serif', '\nЗаглянул под капот? Сайт без фреймворков, исходники: github.com/Butt-Monkey/datingcraft'); } catch (e) {}
})();
