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
  var slow = document.getElementById('slow');
  var load = document.getElementById('load'), m = 'flat', w = 'spawn', frames = {};
  var waiting, timer, attempt = 0;
  function store(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function read(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function render() {
    var key = m + '-' + w;
    store('dc-map', m); store('dc-world', w);
    document.querySelectorAll('[data-m]').forEach(function (b) { b.setAttribute('aria-selected', b.dataset.m === m ? 'true' : 'false'); });
    document.querySelectorAll('[data-w]').forEach(function (b) { b.setAttribute('aria-selected', b.dataset.w === w ? 'true' : 'false'); });
    var id = ++attempt;
    clearTimeout(timer);
    if (waiting) waiting.abort();
    var about = document.getElementById('about'), full = document.getElementById('direct');
    full.href = SRC[key];
    full.textContent = 'На весь экран';
    document.getElementById('direct2').href = DIRECT[key];
    history.replaceState(null, '', '#' + key);
    slow.hidden = true;
    Object.keys(frames).forEach(function (k) { frames[k].hidden = true; });
    function ready() {
      if (id !== attempt) return;
      clearTimeout(timer);
      load.style.display = 'none';
      about.textContent = m === 'flat' ? 'Вид сверху' : 'Объёмный вид';
      frames[key].hidden = false;
    }
    function failed() {
      if (id !== attempt) return;
      ++attempt;
      clearTimeout(timer);
      if (waiting) waiting.abort();
      if (frames[key]) { frames[key].remove(); delete frames[key]; }
      load.style.display = 'none';
      about.textContent = 'Нет связи';
      slow.hidden = false;
      full.href = DIRECT[key];
      full.textContent = 'Открыть напрямую ↗';
    }
    if (frames[key] && frames[key].dataset.ok) { ready(); return; }
    if (frames[key]) { frames[key].remove(); delete frames[key]; }
    about.textContent = 'Загрузка…';
    load.style.display = '';
    waiting = window.AbortController ? new AbortController() : null;
    timer = setTimeout(failed, 10000);
    // A cross-origin iframe fires load even on a 502. Check the selected service first.
    var probe = m === 'flat' ? W + '/flat/tiles/settings.json' : SRC[key].split('#')[0];
    fetch(probe, { cache: 'no-store', signal: waiting ? waiting.signal : undefined })
      .then(function (r) {
        if (id !== attempt) return;
        if (!r.ok) { failed(); return; }
        clearTimeout(timer);
        timer = setTimeout(failed, 25000);
        var f = document.createElement('iframe');
        f.className = 'mapframe'; f.allow = 'fullscreen';
        f.title = (m === '3d' ? '3D-карта' : 'Плоская карта') + ' Dating Craft';
        f.addEventListener('load', function () { f.dataset.ok = 1; ready(); });
        f.src = SRC[key];
        frames[key] = f;
        document.getElementById('main').appendChild(f);
      }).catch(failed);
  }
  document.getElementById('retry').addEventListener('click', render);
  document.querySelectorAll('[data-m]').forEach(function (b) { b.addEventListener('click', function () { m = b.dataset.m; render(); }); });
  document.querySelectorAll('[data-w]').forEach(function (b) { b.addEventListener('click', function () { w = b.dataset.w; render(); }); });
  var h = location.hash.slice(1).split('-');
  m = h[0] === '3d' || h[0] === 'flat' ? h[0] : (read('dc-map') === '3d' ? '3d' : 'flat');
  w = h[1] === 'world' || h[1] === 'spawn' ? h[1] : (read('dc-world') === 'world' ? 'world' : 'spawn');
  render();
})();
