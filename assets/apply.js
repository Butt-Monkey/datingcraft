(function () {
  'use strict';
  /* Applications go through the 87craft relay: Yandex function (reachable from RU) → GitHub Actions → Discord card.
     The function only allows macannews.ru for CORS, so we post as a no-cors simple request: it is processed,
     but the reply is opaque. Fields are mapped onto its schema; «grade: Dating Craft» marks our cards. */
  var RELAY = 'https://functions.yandexcloud.net/d4e06f6ljufv9mbn9qth';
  /* Fallback for VPN users (Yandex drops many VPN addresses): Cloudflare Worker relay/dc-worker
     forwards to the same function and returns its real answer with CORS. */
  var FALLBACK = 'https://datingcraft-apply.jeffreyepsteinkin.workers.dev';
  var ERR = { nickname: 'Сервер не принял ник: только латиница, цифры и _', age: 'Сервер не принял возраст',
              callname: 'Выбери, что ищешь', rate: 'Слишком много заявок подряд. Попробуй минут через 10', json: 'Заявка дошла в странном виде' };
  var LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var form = $('#apply'), go = $('#go'), ferr = $('.ferr'), KEY = 'dc-apply-draft';

  /* ---------- draft: nothing typed is ever lost ---------- */
  function read() {
    return {
      nick: form.nick.value.trim(), discord: form.discord.value.trim().replace(/^@/, ''),
      age: form.age.value.trim(), want: $$('input[name=want]:checked').map(function (i) { return i.value; }),
      about: form.about.value.trim(), from: form.from.value.trim(), site: form.site.value
    };
  }
  try {
    var d = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (d) {
      ['nick', 'discord', 'age', 'about', 'from'].forEach(function (k) { if (d[k]) form[k].value = d[k]; });
      (d.want || []).forEach(function (v) { var i = $('input[name=want][value="' + v + '"]'); if (i) i.checked = true; });
    }
  } catch (e) {}
  function save() { try { var v = read(); delete v.site; localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) {} }

  /* ---------- validation ---------- */
  var rules = {
    nick: function (v) { return !v.nick ? 'Напиши ник, с которым зайдёшь на сервер' : !/^[A-Za-z0-9_]{3,16}$/.test(v.nick) ? 'От 3 до 16 символов: латиница, цифры и _' : ''; },
    discord: function (v) { return !v.discord ? 'Без Discord ответ не дойдёт' : !/^[a-z0-9_.]{2,32}$/i.test(v.discord) ? 'Имя пользователя Discord: латиница, цифры, точка и _' : ''; },
    age: function (v) { var n = +v.age; return !v.age ? 'Укажи возраст' : !(n >= 7 && n <= 99) ? 'Число от 7 до 99' : ''; },
    want: function (v) { return v.want.length ? '' : 'Выбери хотя бы один вариант'; },
    about: function (v) { return v.about.length < 20 ? 'Хотя бы пару предложений, от 20 символов' : ''; }
  };
  function check(name, v, show) {
    var msg = rules[name](v), box = $('[data-for="' + name + '"]'), f = box.closest('.f');
    if (show || f.classList.contains('bad')) { box.textContent = msg; f.classList.toggle('bad', !!msg); }
    return !msg;
  }
  form.addEventListener('input', function (e) {
    save();
    var n = e.target.name; if (rules[n]) check(n, read(), false);
    if (n === 'about') $('#aboutN').textContent = form.about.value.length;
    ferr.hidden = true;
  });
  form.addEventListener('focusout', function (e) { var n = e.target.name; if (rules[n] && e.target.value) check(n, read(), true); });
  form.age.addEventListener('input', function () { form.age.value = form.age.value.replace(/\D/g, ''); });
  $('#aboutN').textContent = form.about.value.length;

  /* ---------- states: idle → loading → success | error ---------- */
  function fail(html) { ferr.innerHTML = html; ferr.hidden = false; go.classList.remove('busy'); $('.t', go).textContent = 'Отправить ещё раз'; }
  function success(v) {
    try { localStorage.removeItem(KEY); } catch (e) {}
    $('#doneNick').textContent = v.nick + '.';
    form.hidden = true; var done = $('#done'); done.hidden = false;
    window.scrollTo(0, 0); done.focus({ preventScroll: true });
  }
  var fallback = ' Если не получится, напиши нам в <a href="https://discord.gg/dhGdzAnNj5" target="_blank" rel="noopener">Discord</a>.';

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var v = read(), ok = true, first = null;
    Object.keys(rules).forEach(function (k) { if (!check(k, v, true)) { ok = false; first = first || k; } });
    if (!ok) { var el = form.querySelector('[name="' + first + '"]'); el.focus(); el.closest('.f').scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
    if (v.site) return success(v);                      /* bot filled the honeypot: pretend */
    go.classList.add('busy'); $('.t', go).textContent = 'Отправляем…'; ferr.hidden = true;

    if (!RELAY) {
      if (LOCAL) return setTimeout(function () { success(v); }, 900);
      return fail('Приём заявок подключаем прямо сейчас. Твои ответы сохранены на этом устройстве, загляни чуть позже.' + fallback);
    }
    var payload = {
      nickname: v.nick, discord: v.discord, age: v.age, grade: 'Dating Craft', site: '',
      callname: v.want.join(', ').slice(0, 60),
      plans: (v.about + (v.from ? '\n\nОткуда узнал: ' + v.from : '')).slice(0, 300)
    };
    function post(url, mode, ms) {
      var ctl = 'AbortController' in window ? new AbortController() : null;
      var to = setTimeout(function () { if (ctl) ctl.abort(); }, ms);
      return fetch(url, { method: 'POST', mode: mode, headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(payload), signal: ctl ? ctl.signal : undefined })
        .then(function (r) { clearTimeout(to); return r; }, function (e) { clearTimeout(to); throw e; });
    }
    function viaFallback() {
      if (!FALLBACK) return fail('Нет связи с сервером заявок. Если включён VPN, выключи его на минуту и отправь ещё раз. Ответы сохранены.' + fallback);
      post(FALLBACK, 'cors', 20000)
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { r: r, j: j }; }); })
        .then(function (x) {
          if (x.r.ok && x.j.ok) return success(v);
          fail((ERR[x.j.error] || 'Сервер заявок ответил ошибкой') + '. Ответы сохранены, попробуй ещё раз.' + fallback);
        })
        .catch(function () { fail('Нет связи с сервером заявок. Проверь интернет, ответы сохранены.' + fallback); });
    }
    /* 1) Yandex directly: works from Russia without VPN. Opaque reply, so «resolved» = delivered.
       2) Network error (VPN, blocked) → Cloudflare fallback with a real answer. */
    post(RELAY, 'no-cors', 8000).then(function () { success(v); }, viaFallback);
  });

  /* ---------- copy IP on success screen ---------- */
  var toast = $('.toast'), tt;
  $$('[data-copy]').forEach(function (b) {
    b.addEventListener('click', function () {
      var t = b.getAttribute('data-copy'), p = navigator.clipboard && window.isSecureContext ? navigator.clipboard.writeText(t) : Promise.reject();
      p.then(function () { toast.textContent = 'Адрес скопирован. Вставь его в «Сетевой игре»'; }, function () { toast.textContent = 'Адрес: ' + t; })
        .then(function () { toast.classList.add('on'); clearTimeout(tt); tt = setTimeout(function () { toast.classList.remove('on'); }, 2600); });
    });
  });
})();
