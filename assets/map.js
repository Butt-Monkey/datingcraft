/* Живая карта: плоская (squaremap) и 3D (BlueMap), через Cloudflare с запасным прямым адресом. */
(function () {
  var W = 'https://datingcraft-map.jeffreyepsteinkin.workers.dev/v2';
  var D = 'http://map.datingcraft.ru';  /* direct: fast in Russia without VPN, often dead behind VPN */
  /* camp (survival spawn claim) is at -1793, -3977 */
  var SRC = {
    'flat-spawn': W + '/flat/?world=minecraft_dc_spawn&zoom=3&x=0&z=0',
    'flat-world': W + '/flat/?world=minecraft_overworld&zoom=2&x=-1793&z=-3977',
    '3d-spawn': W + '/?w=spawn#dc_spawn:0:64:0:320:0.6:0.9:0:0:perspective',
    '3d-world': W + '/?w=world#world:-1793:70:-3977:260:0.6:0.9:0:0:perspective'
  };
  var DIRECT = {
    'flat-spawn': D + ':8187/flat/?world=minecraft_dc_spawn&zoom=3&x=0&z=0',
    'flat-world': D + ':8187/flat/?world=minecraft_overworld&zoom=2&x=-1793&z=-3977',
    '3d-spawn': D + ':8100/#dc_spawn:0:64:0:320:0.6:0.9:0:0:perspective',
    '3d-world': D + ':8100/#world:-1793:70:-3977:260:0.6:0.9:0:0:perspective'
  };
  /* cf: null = checking, true = Cloudflare answers, false = blocked/slow -> offer the direct address */
  var cf = null, slow = document.getElementById('slow');
  var ABOUT = {
    flat: 'Вид сверху, грузится быстро, удобна с телефона.',
    '3d': 'Облетай постройки со всех сторон. Тяжелее, лучше с компьютера.'
  };
  var load = document.getElementById('load'), m = 'flat', w = 'spawn', frames = {};
  function store(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function read(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function render() {
    var key = m + '-' + w;
    store('dc-map', m); store('dc-world', w);
    document.querySelectorAll('[data-m]').forEach(function (b) { b.setAttribute('aria-selected', b.dataset.m === m ? 'true' : 'false'); });
    document.querySelectorAll('[data-w]').forEach(function (b) { b.setAttribute('aria-selected', b.dataset.w === w ? 'true' : 'false'); });
    document.getElementById('about').textContent = ABOUT[m];
    var full = document.getElementById('direct');
    full.href = cf === false ? DIRECT[key] : SRC[key];
    full.textContent = cf === false ? 'Открыть напрямую ↗' : 'На весь экран';
    document.getElementById('direct2').href = DIRECT[key];
    slow.hidden = cf !== false;
    if (!frames[key]) {
      var f = document.createElement('iframe');
      f.className = 'mapframe'; f.allow = 'fullscreen';
      f.title = (m === '3d' ? '3D-карта' : 'Плоская карта') + ' Dating Craft';
      f.addEventListener('load', function () { f.dataset.ok = 1; if (frames[m + '-' + w] === f) load.style.display = 'none'; });
      f.src = SRC[key];
      document.getElementById('main').appendChild(f);
      frames[key] = f;
    }
    Object.keys(frames).forEach(function (k) { frames[k].hidden = k !== key; });
    load.style.display = frames[key].dataset.ok ? 'none' : '';
    history.replaceState(null, '', '#' + key);
  }
  document.querySelectorAll('[data-m]').forEach(function (b) { b.addEventListener('click', function () { m = b.dataset.m; render(); }); });
  document.querySelectorAll('[data-w]').forEach(function (b) { b.addEventListener('click', function () { w = b.dataset.w; render(); }); });
  var h = location.hash.slice(1).split('-');
  m = h[0] === '3d' || h[0] === 'flat' ? h[0] : (read('dc-map') === '3d' ? '3d' : 'flat');
  w = h[1] === 'world' || h[1] === 'spawn' ? h[1] : (read('dc-world') === 'world' ? 'world' : 'spawn');
  render();
  function verdict(ok) { if (cf === null || (ok && cf === false)) { cf = ok; render(); } }
  var ctl = window.AbortController ? new AbortController() : null;
  var timer = setTimeout(function () { if (ctl) ctl.abort(); verdict(false); }, 7000);
  fetch(W + '/flat/tiles/settings.json?t=' + Date.now(), { cache: 'no-store', signal: ctl ? ctl.signal : undefined })
    .then(function (r) { clearTimeout(timer); verdict(r.ok); })
    .catch(function () { clearTimeout(timer); verdict(false); });
})();
