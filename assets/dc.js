/* Dating Craft · общее для заявки и статуса.
   Код заявки, «исходящие» (заявка не теряется без связи), доставка двумя путями, проверка статуса.
   Как всё устроено — docs/ARCHITECTURE.md. */
(function () {
  'use strict';

  /* Куда шлём заявку. 1) Яндекс напрямую: работает в РФ без VPN, но ответ закрыт (no-cors).
     2) Cloudflare Worker → та же функция: работает с VPN, ответ настоящий. */
  var RELAY = 'https://functions.yandexcloud.net/d4e06f6ljufv9mbn9qth';
  var FALLBACK = 'https://datingcraft-apply.jeffreyepsteinkin.workers.dev';
  /* Зашифрованные статусы (GitHub Pages, пишет робот заявок) */
  var MIRROR = 'https://butt-monkey.github.io/datingcraft-status/s/';

  var ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  var OUTBOX = 'dc-outbox', APPS = 'dc-apps';

  function load(k) { try { return JSON.parse(localStorage.getItem(k) || '[]') || []; } catch (e) { return []; } }
  function store(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

  /* ---------- код заявки: DC-XXXXX-XXXXX, 32^10 вариантов ---------- */
  function newCode() {
    var b = new Uint8Array(10), s = '';
    crypto.getRandomValues(b);
    for (var i = 0; i < 10; i++) s += ABC[b[i] & 31];
    return 'DC-' + s.slice(0, 5) + '-' + s.slice(5);
  }
  function normCode(v) {
    var s = String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (s.length === 12 && s.indexOf('DC') === 0) s = s.slice(2);
    if (s.length !== 10) return '';
    for (var i = 0; i < 10; i++) if (ABC.indexOf(s[i]) < 0) return '';
    return 'DC-' + s.slice(0, 5) + '-' + s.slice(5);
  }

  /* ---------- текст для карточки: без управляющих и невидимых символов ---------- */
  function clean(s, max) {
    return String(s || '').replace(/[\u0000-\u0008\u000b-\u001f\u007f​-‏‪-‮⁠-⁤﻿]/g, '').trim().slice(0, max);
  }
  function payload(a) {
    var plans = clean(a.about, 240) + (a.from ? '\n\nОткуда узнал: ' + clean(a.from, 30) : '');
    return {
      nickname: a.nick, discord: a.discord, age: String(a.age), site: '',
      grade: 'DC:' + a.code,                       /* по этой пометке робот узнаёт карточку и код */
      callname: (a.want || []).join(', ').slice(0, 60),
      plans: plans.slice(0, 300)
    };
  }

  function post(url, mode, body, ms) {
    var ctl = 'AbortController' in window ? new AbortController() : null;
    var to = setTimeout(function () { if (ctl) ctl.abort(); }, ms);
    return fetch(url, { method: 'POST', mode: mode, headers: { 'Content-Type': 'text/plain' }, body: body, signal: ctl ? ctl.signal : undefined, keepalive: body.length < 60000 })
      .then(function (r) { clearTimeout(to); return r; }, function (e) { clearTimeout(to); throw e; });
  }

  /* Доставка: resolve('direct' | 'cf') или reject({ kind: 'net' | 'bad', error }) */
  function deliver(a) {
    var body = JSON.stringify(payload(a));
    return post(RELAY, 'no-cors', body, 9000).then(function () { return 'direct'; }, function () {
      return post(FALLBACK, 'cors', body, 20000).then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) {
          if (r.ok && j.ok) return 'cf';
          throw { kind: r.status === 429 || j.error === 'rate' ? 'rate' : 'bad', error: j.error || r.status };
        });
      }, function () { throw { kind: 'net' }; });
    });
  }

  /* ---------- исходящие: всё, что ещё не ушло ---------- */
  function queue(a) { var q = load(OUTBOX).filter(function (x) { return x.code !== a.code; }); q.push(a); store(OUTBOX, q); }
  function unqueue(code) { store(OUTBOX, load(OUTBOX).filter(function (x) { return x.code !== code; })); }
  function remember(a, via) {
    var list = load(APPS).filter(function (x) { return x.code !== a.code; });
    list.unshift({ code: a.code, nick: a.nick, t: a.t || Date.now(), via: via || '' });
    store(APPS, list.slice(0, 5));
  }

  var flushing = false;
  function flush(onDone) {
    var q = load(OUTBOX);
    if (flushing || !q.length || !navigator.onLine) return;
    flushing = true;
    var a = q[0];
    deliver(a).then(function (via) { unqueue(a.code); remember(a, via); flushing = false; if (onDone) onDone(a, true); flush(onDone); },
      function (e) {
        flushing = false;
        if (e && e.kind === 'bad') unqueue(a.code);           /* сервер не принял — повтор не поможет */
        if (onDone) onDone(a, false, e);
      });
  }
  window.addEventListener('online', function () { flush(); });

  /* ---------- статус: PBKDF2 → имя файла и ключ, AES-GCM ---------- */
  var te = new TextEncoder();
  function b64(s) { var bin = atob(s), u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }
  function hex(buf) { return Array.prototype.map.call(new Uint8Array(buf), function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }
  function derive(base, what, bits) {
    return crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: te.encode('datingcraft/status/' + what + '/v1'), iterations: 150000 }, base, bits);
  }
  /* resolve({ found:false }) | ({ found:true, status, comment, nick, updated }); reject — нет связи */
  function lookup(code) {
    if (!window.crypto || !crypto.subtle) return Promise.reject(new Error('crypto'));
    return crypto.subtle.importKey('raw', te.encode(code), 'PBKDF2', false, ['deriveBits']).then(function (base) {
      return Promise.all([derive(base, 'id', 128), derive(base, 'key', 256)]);
    }).then(function (k) {
      var ctl = 'AbortController' in window ? new AbortController() : null;
      setTimeout(function () { if (ctl) ctl.abort(); }, 12000);
      /* У GitHub Pages ответ 404 без CORS: браузер видит его как сетевую ошибку. Поэтому при ошибке
         спрашиваем контрольный ok.json: он открылся — значит, связь есть, а заявки с таким кодом нет. */
      function missingOrOffline() {
        return fetch(MIRROR + '../ok.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) {
          if (r.ok) return { found: false };
          throw new Error('offline');
        });
      }
      return fetch(MIRROR + hex(k[0]) + '.json?t=' + Date.now(), { cache: 'no-store', signal: ctl ? ctl.signal : undefined }).catch(missingOrOffline).then(function (r) {
        if (r.found === false) return r;
        if (r.status === 404) return { found: false };
        if (!r.ok) throw new Error('http ' + r.status);
        return r.json().then(function (j) {
          return crypto.subtle.importKey('raw', k[1], 'AES-GCM', false, ['decrypt']).then(function (key) {
            return crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(j.iv) }, key, b64(j.ct));
          }).then(function (plain) {
            var d = JSON.parse(new TextDecoder().decode(plain));
            return { found: true, status: d.s, comment: d.c || '', nick: d.n || '', updated: d.t || '' };
          });
        });
      });
    });
  }

  window.DC = { newCode: newCode, normCode: normCode, deliver: deliver, queue: queue, unqueue: unqueue, remember: remember,
                flush: flush, lookup: lookup, apps: function () { return load(APPS); }, outbox: function () { return load(OUTBOX); } };

  /* заявка, которая ждала связи, уходит сама на любой странице сайта */
  if (load(OUTBOX).length) setTimeout(function () { flush(); }, 1500);
})();
