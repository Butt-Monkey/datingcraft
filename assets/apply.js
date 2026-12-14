/* Заявка: три шага, черновик на устройстве, отправка через DC (assets/dc.js). */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var form = $('#apply'), go = $('#go'), back = $('#back'), ferr = $('.ferr'), saved = $('.saved');
  var steps = $$('.step', form), step = 1, KEY = 'dc-apply-draft', started = Date.now(), sending = false;
  var DISCORD = ' Если не выйдет, напиши нам в <a href="https://discord.gg/dhGdzAnNj5" target="_blank" rel="noopener">Discord</a>.';
  document.documentElement.classList.add('js-steps');

  /* ---------- черновик: ничего набранного не теряется ---------- */
  function read() {
    return {
      nick: form.nick.value.trim(), discord: form.discord.value.trim().replace(/^@+/, ''),
      age: form.age.value.trim(), want: $$('input[name=want]:checked').map(function (i) { return i.value; }),
      about: form.about.value.trim(), from: form.from.value.trim()
    };
  }
  try {
    var d = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (d) {
      ['nick', 'discord', 'age', 'about', 'from'].forEach(function (k) { if (d[k]) form[k].value = d[k]; });
      (d.want || []).forEach(function (v) { $$('input[name=want]').forEach(function (i) { if (i.value === v) i.checked = true; }); });
      if (d.nick || d.about) saved.textContent = 'Черновик восстановлен';
    }
  } catch (e) {}
  var st;
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(read())); } catch (e) { return; }
    clearTimeout(st); saved.textContent = ''; st = setTimeout(function () { saved.textContent = 'Черновик сохранён на этом устройстве'; }, 700);
  }

  /* ---------- проверка полей ---------- */
  var rules = {
    nick: function (v) { return !v.nick ? 'Напиши ник, с которым зайдёшь на сервер' : !/^[A-Za-z0-9_]{3,16}$/.test(v.nick) ? 'От 3 до 16 знаков: латиница, цифры и _' : ''; },
    age: function (v) { var n = +v.age; return !v.age ? 'Сколько тебе лет?' : !(n >= 7 && n <= 99) ? 'Число от 7 до 99' : ''; },
    want: function (v) { return v.want.length ? '' : 'Отметь хотя бы один вариант'; },
    about: function (v) { return v.about.length < 20 ? 'Ещё немного: хотя бы пара предложений (от 20 знаков)' : ''; },
    discord: function (v) { return !v.discord ? 'Без Discord ответ не дойдёт' : !/^[a-z0-9_.]{2,32}$/i.test(v.discord) ? 'Имя пользователя Discord: латиница, цифры, точка и _' : ''; }
  };
  var byStep = { 1: ['nick', 'age'], 2: ['want', 'about'], 3: ['discord'] };
  function check(name, v, show) {
    var msg = rules[name](v), box = $('[data-for="' + name + '"]'), f = box.closest('.f');
    var input = name === 'want' ? null : form[name];
    if (show || f.classList.contains('bad')) {
      box.textContent = msg; f.classList.toggle('bad', !!msg);
      if (input) input.setAttribute('aria-invalid', msg ? 'true' : 'false');
    }
    return !msg;
  }
  form.addEventListener('input', function (e) {
    save();
    var n = e.target.name; if (rules[n]) check(n, read(), false);
    if (n === 'about') $('#aboutN').textContent = form.about.value.length;
    if (n === 'age') form.age.value = form.age.value.replace(/\D/g, '');
    if (n === 'nick') form.nick.value = form.nick.value.replace(/\s/g, '');
    ferr.hidden = true;
  });
  form.addEventListener('focusout', function (e) { var n = e.target.name; if (rules[n] && n !== 'want' && e.target.value) check(n, read(), true); });
  $('#aboutN').textContent = form.about.value.length;

  /* ---------- шаги ---------- */
  function show(n, focus) {
    step = n;
    steps.forEach(function (s) { var on = +s.dataset.step === n; s.classList.toggle('on', on); s.disabled = false; s.setAttribute('aria-hidden', on ? 'false' : 'true'); s.inert = !on; });
    $$('.progress img').forEach(function (h) { h.src = 'assets/mc/' + (+h.dataset.h <= n ? 'heart' : 'heart_empty') + '.svg'; h.classList.toggle('pop', +h.dataset.h === n); });
    $('.progress-t b').textContent = n;
    back.hidden = n === 1;
    $('.t', go).textContent = n === 3 ? 'Отправить заявку' : 'Дальше';
    ferr.hidden = true;
    if (focus) {
      var first = $('.step.on input:not([type=checkbox]), .step.on textarea, .step.on input', form);
      form.scrollIntoView({ block: 'start', behavior: 'smooth' });
      if (first) setTimeout(function () { first.focus({ preventScroll: true }); }, 250);
    }
  }
  function stepOk(n) {
    var v = read(), ok = true, first = null;
    byStep[n].forEach(function (k) { if (!check(k, v, true)) { ok = false; first = first || k; } });
    if (!ok) { var el = first === 'want' ? $('input[name=want]') : form[first]; el.focus(); }
    return ok;
  }
  back.addEventListener('click', function () { show(step - 1, true); });
  show(1, false);

  /* ---------- отправка ---------- */
  function busy(btn, on, label) { btn.classList.toggle('busy', on); btn.disabled = on; if (label) $('.t', btn).textContent = label; }
  function fail(html) { ferr.innerHTML = html; ferr.hidden = false; busy(go, false, 'Отправить ещё раз'); sending = false; }
  function screen(id, a) {
    form.hidden = true; $('#done').hidden = id !== 'done'; $('#wait').hidden = id !== 'wait';
    var box = $('#' + id);
    $$('[id$=Code]', box).forEach(function (b) { b.setAttribute('data-copy', a.code); b.setAttribute('data-msg', 'Код скопирован'); $('.v', b).textContent = a.code; });
    if (id === 'done') { $('#doneNick').textContent = a.nick; $('#doneStatus').href = 'status.html#' + a.code; }
    window.scrollTo(0, 0); box.focus({ preventScroll: true });
    document.title = (id === 'done' ? 'Заявка отправлена' : 'Заявка ждёт связи') + ' · Dating Craft';
  }
  function finish(a, via) {
    try { localStorage.removeItem(KEY); } catch (e) {}
    DC.unqueue(a.code); DC.remember(a, via); screen('done', a);
  }

  var current = null;
  function send(a, btn) {
    sending = true; busy(btn, true, 'Отправляем…'); ferr.hidden = true;
    DC.deliver(a).then(function (via) { sending = false; finish(a, via); }, function (e) {
      sending = false;
      if (e && e.kind === 'bad') {
        DC.unqueue(a.code);
        var why = { nickname: 'Сервер не принял ник: только латиница, цифры и _.', age: 'Сервер не принял возраст.', callname: 'Отметь, что ищешь.' }[e.error] || 'Сервер заявок ответил ошибкой, ответы сохранены.';
        if (btn === go) return fail(why + DISCORD);
      }
      if (e && e.kind === 'rate') { busy(btn, false, 'Отправить сейчас'); if (btn === go) return fail('Слишком много заявок подряд с твоей сети. Заявка сохранена и уйдёт сама через несколько минут.' + DISCORD); }
      busy(btn, false, 'Отправить сейчас');
      screen('wait', a);
    });
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (sending) return;
    if (!stepOk(step)) return;
    if (step < 3) return show(step + 1, true);
    var v = read();
    if (form.site.value || Date.now() - started < 4000) { /* бот: заполнил ловушку или прошёл форму за 4 секунды */
      return screen('done', { code: DC.newCode(), nick: v.nick });
    }
    v.code = DC.newCode(); v.t = Date.now();
    current = v;
    DC.queue(v);                                   /* сначала в исходящие: закрыл вкладку — заявка не пропала */
    send(v, go);
  });

  $('#retry').addEventListener('click', function () { if (current && !sending) send(current, this); });
  window.addEventListener('online', function () { if (current && !$('#wait').hidden && !sending) send(current, $('#retry')); });

  /* пришли со страницы статуса за неотправленной заявкой */
  var pending = DC.outbox();
  if (pending.length && location.hash === '#outbox') { current = pending[0]; screen('wait', current); }
})();
