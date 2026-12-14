/* Статус заявки по коду. Данные: зашифрованное зеркало (assets/dc.js → DC.lookup). */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var form = $('#lookup'), input = $('#code'), btn = $('#check'), err = $('#code-err');
  var res = $('#result'), last = 0;
  var DISCORD = 'https://discord.gg/dhGdzAnNj5';

  function el(tag, cls, text, attrs) {
    var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text;
    for (var k in attrs || {}) e.setAttribute(k, attrs[k]);
    return e;
  }
  function when(iso) {
    var d = new Date(iso); if (isNaN(d)) return '';
    return d.toLocaleString('ru-RU', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
  }
  function localApp(code) { return DC.apps().filter(function (a) { return a.code === code; })[0]; }
  function queued(code) { return DC.outbox().filter(function (a) { return a.code === code; })[0]; }

  function render(code, kind, data) {
    data = data || {};
    var T = {
      pending:  ['heart', 'На рассмотрении', 'Модераторы читают заявки каждый день. Обычно отвечаем в течение суток. Пока ждёшь, спавн открыт: заходи на datingcraft.ru.'],
      approved: ['heart', 'Одобрена', 'Мир выживания открыт. Заходи на сервер, а если уже был в игре — перезайди.'],
      rejected: ['heart_empty', 'Пока нет', 'Эту заявку модераторы не одобрили. Можно подать новую: расскажи о себе чуть подробнее.'],
      travel:   ['heart', 'Заявка в пути', 'Ты отправил её только что. Модераторы увидят её через пару минут, тогда здесь появится статус.'],
      outbox:   ['heart_empty', 'Ещё не отправлена', 'Заявка ждёт связи на этом устройстве. Можно отправить прямо сейчас.'],
      missing:  ['heart_empty', 'Не нашли такую заявку', 'Проверь код: он вида DC-XXXXX-XXXXX. Если отправил заявку только что, подожди пару минут и проверь снова.'],
      offline:  ['heart_empty', 'Не получилось проверить', 'Сервер статусов не ответил. Проверь интернет и попробуй через минуту. Если включён VPN, попробуй без него, и наоборот.'],
      old:      ['heart_empty', 'Браузер не умеет проверять', 'Для расшифровки статуса нужен браузер посвежее. Спроси модераторов в Discord, код у тебя есть.']
    }[kind];
    res.hidden = false;
    res.dataset.kind = kind;
    $('.result-head img', res).src = 'assets/mc/' + T[0] + '.svg';
    $('#rCode').textContent = code + (data.nick ? ' · ' + data.nick : '') + (data.updated && kind !== 'pending' ? ' · ' + when(data.updated) : '');
    $('#rTitle').textContent = T[1];
    $('#rText').textContent = T[2];
    var c = $('#rComment'); c.hidden = !data.comment; $('#rCommentT').textContent = data.comment || '';
    var cta = $('#rCta'); cta.textContent = '';
    if (kind === 'approved' || kind === 'pending' || kind === 'travel') {
      var ip = el('button', 'btn ' + (kind === 'approved' ? 'btn-main' : 'btn-line') + ' ipbtn', '', { type: 'button', 'data-copy': 'datingcraft.ru' });
      ip.appendChild(el('span', 'v', 'datingcraft.ru')); cta.appendChild(ip);
      window.DCcopy && window.DCcopy(ip);
    }
    if (kind === 'rejected' || kind === 'missing') cta.appendChild(el('a', 'btn btn-main', 'Подать новую заявку', { href: 'apply.html' }));
    if (kind === 'outbox') cta.appendChild(el('a', 'btn btn-main', 'Отправить сейчас', { href: 'apply.html#outbox' }));
    if (kind === 'offline' || kind === 'travel' || kind === 'missing') {
      var again = el('button', 'btn btn-line', 'Проверить ещё раз', { type: 'button' });
      again.addEventListener('click', function () { check(code); }); cta.appendChild(again);
    }
    cta.appendChild(el('a', 'btn btn-line', 'Discord', { href: DISCORD, target: '_blank', rel: 'noopener' }));
    if (kind === 'approved') document.documentElement.classList.add('yay');
    res.focus({ preventScroll: true });
    res.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  function check(raw) {
    var code = DC.normCode(raw);
    if (!code) { err.textContent = 'Код вида DC-XXXXX-XXXXX: буквы и цифры, без О, I, 0 и 1'; input.closest('.f').classList.add('bad'); input.setAttribute('aria-invalid', 'true'); return; }
    err.textContent = ''; input.closest('.f').classList.remove('bad'); input.setAttribute('aria-invalid', 'false');
    input.value = code;
    if (Date.now() - last < 1500) return; last = Date.now();
    if (location.hash !== '#' + code) history.replaceState(null, '', '#' + code);
    if (queued(code)) return render(code, 'outbox');
    btn.classList.add('busy'); btn.disabled = true; $('.t', btn).textContent = 'Проверяем…';
    DC.lookup(code).then(function (r) {
      var mine = localApp(code);
      if (r.found) return render(code, r.status === 'approved' || r.status === 'rejected' ? r.status : 'pending', r);
      render(code, mine && Date.now() - mine.t < 20 * 60 * 1000 ? 'travel' : 'missing', mine);
    }, function (e) {
      render(code, e && e.message === 'crypto' ? 'old' : 'offline');
    }).then(function () { btn.classList.remove('busy'); btn.disabled = false; $('.t', btn).textContent = 'Проверить'; });
  }

  form.addEventListener('submit', function (e) { e.preventDefault(); check(input.value); });
  input.addEventListener('input', function () { input.closest('.f').classList.remove('bad'); err.textContent = ''; });

  /* заявки с этого устройства — одним нажатием */
  var apps = DC.apps().concat(DC.outbox().map(function (a) { return { code: a.code, nick: a.nick, t: a.t, q: 1 }; }));
  if (apps.length) {
    var ul = $('.mine-list'), seen = {};
    apps.forEach(function (a) {
      if (seen[a.code]) return; seen[a.code] = 1;
      var li = el('li'), b = el('button', 'mine-b', '', { type: 'button' });
      b.appendChild(el('span', 'mine-c', a.code)); b.appendChild(el('span', 'mine-n', a.nick + (a.q ? ' · ждёт связи' : '')));
      b.addEventListener('click', function () { input.value = a.code; check(a.code); });
      li.appendChild(b); ul.appendChild(li);
    });
    $('#mine').hidden = false;
  }
  var h = decodeURIComponent(location.hash.slice(1)) || new URLSearchParams(location.search).get('code');
  if (h) { input.value = h; check(h); }
  else if (apps.length === 1) { input.value = apps[0].code; }
})();
