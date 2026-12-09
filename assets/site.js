(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* ---------- copy IP (success / error) ---------- */
  var toast = $('.toast'), tt;
  function copy(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    return new Promise(function (ok, no) {
      var t = document.createElement('textarea'); t.value = text; t.style.position = 'fixed'; t.style.opacity = '0';
      document.body.appendChild(t); t.select();
      try { document.execCommand('copy') ? ok() : no(); } catch (e) { no(e); } finally { t.remove(); }
    });
  }
  function say(msg, ms) { toast.textContent = msg; toast.classList.add('on'); clearTimeout(tt); tt = setTimeout(function () { toast.classList.remove('on'); }, ms); }
  $$('[data-copy]').forEach(function (b) {
    var act = $('.act', b), label = act ? act.textContent : b.textContent;
    b.addEventListener('click', function () {
      copy(b.getAttribute('data-copy')).then(function () {
        b.classList.add('done'); (act || b).textContent = 'Скопировано';
        say('Адрес скопирован. Вставь его в «Сетевой игре»', 2600);
        setTimeout(function () { b.classList.remove('done'); (act || b).textContent = label; }, 2600);
      }, function () { say('Не вышло скопировать. Адрес: 91.122.60.124', 4000); });
    });
  });

  /* ---------- live status: loading / ok / empty / offline / error ---------- */
  function plural(n, a, b, c) { var m = n % 10, h = n % 100; return m === 1 && h !== 11 ? a : m >= 2 && m <= 4 && (h < 10 || h >= 20) ? b : c; }
  $$('[data-status]').forEach(function (st) {
    var txt = $('.txt', st), ctl = 'AbortController' in window ? new AbortController() : null;
    var to = setTimeout(function () { if (ctl) ctl.abort(); }, 7000);
    fetch('https://api.mcsrvstat.us/3/91.122.60.124', ctl ? { signal: ctl.signal } : {}).then(function (r) { return r.json(); }).then(function (j) {
      clearTimeout(to);
      if (!j.online) { st.dataset.s = 'err'; txt.textContent = 'Сервер перезапускается. Загляни через пару минут'; return; }
      var n = (j.players && j.players.online) || 0;
      st.dataset.s = 'ok';
      txt.textContent = n ? 'Онлайн · сейчас ' + n + ' ' + plural(n, 'игрок', 'игрока', 'игроков') : 'Онлайн · сейчас тихо, будь первым';
    }).catch(function () { clearTimeout(to); st.dataset.s = 'err'; txt.textContent = 'Не получилось проверить онлайн. Адрес рабочий, заходи'; });
  });

  /* ---------- header + menu ---------- */
  var top = $('#top'), burger = $('.burger');
  burger.addEventListener('click', function () { var o = document.body.classList.toggle('menu-open'); burger.setAttribute('aria-expanded', o); });
  $$('.nav a').forEach(function (a) { a.addEventListener('click', function () { document.body.classList.remove('menu-open'); burger.setAttribute('aria-expanded', 'false'); }); });

  /* ---------- statement: words light up as you scroll ---------- */
  var words = [];
  $$('[data-words]').forEach(function (p) {
    var out = [];
    Array.prototype.slice.call(p.childNodes).forEach(function (n) {
      var pink = n.nodeType === 1, text = n.textContent;
      text.split(/(\s+)/).forEach(function (t) { if (!t) return; out.push(/^\s+$/.test(t) ? t : '<span class="w' + (pink ? ' pink' : '') + '">' + t + '</span>'); });
    });
    p.innerHTML = out.join('');
    words = words.concat($$('.w', p));
  });
  var stmt = $('[data-words]');
  function onScroll() {
    top.classList.toggle('solid', window.scrollY > 24);
    if (!stmt) return;
    var r = stmt.getBoundingClientRect(), vh = window.innerHeight;
    var p = Math.max(0, Math.min(1, (vh * .85 - r.top) / (r.height + vh * .35)));
    var k = Math.round(p * words.length);
    for (var i = 0; i < words.length; i++) words[i].classList.toggle('on', i < k);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  onScroll();

  /* ---------- reveal ---------- */
  if ('IntersectionObserver' in window) {
    var rv = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); rv.unobserve(e.target); } }); }, { rootMargin: '0px 0px -8% 0px' });
    $$('.reveal').forEach(function (el) { rv.observe(el); });
  } else $$('.reveal').forEach(function (el) { el.classList.add('in'); });
})();
