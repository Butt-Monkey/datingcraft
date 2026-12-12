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
      }, function () { say('Не вышло скопировать. Адрес: datingcraft.ru', 4000); });
    });
  });

  var top = $('#top');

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
