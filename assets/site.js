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
  $$('[data-copy]').forEach(function (b) {
    var v = $('.v', b) || b, label = v.textContent;
    b.addEventListener('click', function () {
      copy(b.getAttribute('data-copy')).then(function () {
        b.classList.add('done'); v.textContent = 'Скопировано';
        say('Адрес скопирован. Вставь его в «Сетевой игре»', 2600);
        setTimeout(function () { b.classList.remove('done'); v.textContent = label; }, 2600);
      }, function () { say('Не вышло скопировать. Адрес: datingcraft.ru', 4000); });
    });
  });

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
  }
  if (menu && menuBtn) {
    menuBtn.addEventListener('click', function () { setMenu(menuBtn.getAttribute('aria-expanded') !== 'true'); });
    $$('a', menu).forEach(function (a) { a.addEventListener('click', function () { setMenu(false); }); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && menu.classList.contains('open')) { setMenu(false); menuBtn.focus(); } });
    phone.addEventListener('change', function () { setMenu(false); });
  }

  /* ---------- the stage: sticky beside the text on desktop, inside the hero flow on phones ---------- */
  var stage = $('#stage'), track = $('.scene-track'), slot = $('.art-space');
  function place() {
    if (!stage || !track || !slot) return;
    var host = phone.matches ? slot : track;
    if (stage.parentNode !== host) { host.appendChild(stage); window.dispatchEvent(new Event('stage-moved')); }
  }
  place();
  phone.addEventListener('change', place);

  /* ---------- ten HUD hearts fill up as you reach the end of the page ---------- */
  var bar = $('.hpbar');
  if (bar) {
    var cells = [];
    for (var i = 0; i < 10; i++) { var im = new Image(); im.className = 'px'; im.alt = ''; im.width = 9; im.height = 9; im.src = 'assets/mc/heart_empty.svg'; bar.appendChild(im); cells.push(im); }
    var filled = -1, sec = bar.closest('section');
    var fill = function () {
      var r = sec.getBoundingClientRect(), vh = window.innerHeight;
      var n = reduce.matches ? 10 : Math.round(Math.max(0, Math.min(1, (vh - r.top) / (vh * .75))) * 10);
      if (n === filled) return;
      cells.forEach(function (c, k) {
        var on = k < n;
        if (on && k >= filled && filled >= 0) { c.classList.add('pop'); setTimeout(function () { c.classList.remove('pop'); }, 160); }
        c.src = on ? 'assets/mc/heart.svg' : 'assets/mc/heart_empty.svg';
      });
      filled = n;
    };
    window.addEventListener('scroll', fill, { passive: true });
    window.addEventListener('resize', fill);
    fill();
  }

  /* ---------- rules come alive: the row in the middle of the screen (or under the mouse) lights up ---------- */
  var rules = $$('.rules li');
  if (rules.length && 'IntersectionObserver' in window) {
    var ro = new IntersectionObserver(function (es) {
      es.forEach(function (e) { e.target.classList.toggle('on', e.isIntersecting); });
    }, { rootMargin: '-49% 0px -49% 0px' });
    rules.forEach(function (li) { ro.observe(li); });
  }

  /* ---------- reveals ---------- */
  if (!reduce.matches && 'IntersectionObserver' in window) {
    document.documentElement.classList.add('motion');
    var rv = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); rv.unobserve(e.target); } });
    }, { threshold: .08, rootMargin: '0px 0px -4% 0px' });
    $$('.reveal').forEach(function (el) { rv.observe(el); });
  }
})();
