// Счётчики посещений: GoatCounter (https://itersibiricum.goatcounter.com, без cookies) и Яндекс.Метрика (114979001).
// Сайт открывает разделы по адресам с «#» (#atlas, #library, #book-…), поэтому раздел добавляется к адресу страницы,
// а каждый переход между разделами засчитывается как просмотр. Параметры фильтров (#concordance?q=…) и номер абзаца
// в читалке (#book-<id>-p00123) отбрасываются, чтобы статистика собиралась по разделам и книгам.
(function () {
  if (window.goatcounter && window.goatcounter.path) return; // уже подключено
  function path() {
    var h = location.hash.replace(/^#/, '').split('?')[0].replace(/-(p\d+|read)$/, '');
    var en = /(^|[?&])lang=en(&|$)/.test(location.search) ? '?lang=en' : '';
    return location.pathname + en + (h && h !== 'home' ? '#' + h : '');
  }
  window.goatcounter = {path: path};
  var last = null;
  window.addEventListener('hashchange', function () {
    var p = path();
    if (p === last || !window.goatcounter.count) return;
    last = p;
    window.goatcounter.count({path: p});
  });
  var s = document.createElement('script');
  s.async = true;
  s.src = 'https://gc.zgo.at/count.js';
  s.setAttribute('data-goatcounter', 'https://itersibiricum.goatcounter.com/count');
  s.onload = function () { last = path(); };
  document.head.appendChild(s);

  // Выбор посетителя о cookies хранится в браузере: 'ok' — согласен, 'off' — отказался (Метрика не загружается).
  var KEY = 'is:cookies';
  function getC() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function setC(v) { try { localStorage.setItem(KEY, v); } catch (e) {} }

  // Яндекс.Метрика (счётчик 114979001). trackHash: переходы между разделами по «#» засчитываются как просмотры.
  var YM = 114979001;
  if (getC() !== 'off') {
    window.ym = window.ym || function () { (window.ym.a = window.ym.a || []).push(arguments); };
    window.ym.l = 1 * new Date();
    var y = document.createElement('script');
    y.async = true;
    y.src = 'https://mc.yandex.ru/metrika/tag.js?id=' + YM;
    document.head.appendChild(y);
    window.ym(YM, 'init', {ssr: true, webvisor: true, clickmap: true, referrer: document.referrer, url: location.href,
      accurateTrackBounce: true, trackLinks: true, trackHash: true});
  }

  // Уведомление о cookies: показывается, пока посетитель не выбрал «Понятно» или «Отказаться».
  // Отказ отключает Метрику со следующей страницы и удаляет её cookies (_ym*); GoatCounter cookies не использует.
  function notice() {
    if (getC() || document.getElementById('ck-note')) return;
    var en = document.documentElement.lang === 'en' || /(^|[?&])lang=en(&|$)/.test(location.search);
    var T = en ? {
      text: 'This site uses Yandex.Metrica cookies to count visits and see which sections are read. We do not collect names or contacts, and the data are used only to report on the project.',
      ok: 'OK', off: 'Decline', more: 'Details', label: 'Cookie notice',
      info: 'https://yandex.com/legal/confidential/'
    } : {
      text: 'Сайт использует cookies Яндекс.Метрики, чтобы считать посещения и понимать, какие разделы читают. Мы не собираем имена и контакты; данные нужны только для отчётности проекта.',
      ok: 'Понятно', off: 'Отказаться', more: 'Подробнее', label: 'Уведомление о cookies',
      info: 'https://yandex.ru/legal/confidential/'
    };
    var css = document.createElement('style');
    css.textContent = '#ck-note{position:fixed;left:16px;bottom:calc(16px + env(safe-area-inset-bottom));z-index:60;max-width:min(460px,calc(100vw - 32px));box-sizing:border-box;padding:14px 16px;border-radius:10px;background:var(--paper,#fff);color:var(--ink,#13263a);border:1px solid var(--line,#d7e0e7);box-shadow:0 12px 32px -14px rgba(0,0,0,.45);font:14px/1.5 var(--sans,system-ui,sans-serif)}'
      + '#ck-note p{margin:0 0 10px;max-width:none}#ck-note a{color:var(--river,#3f7296)}'
      + '#ck-note .ck-b{display:flex;gap:8px;flex-wrap:wrap}'
      + '#ck-note button{font:inherit;font-weight:600;padding:7px 16px;border-radius:999px;cursor:pointer;border:1px solid var(--ink,#13263a)}'
      + '#ck-note .ck-ok{background:var(--ink,#13263a);color:var(--paper,#fff)}#ck-note .ck-off{background:transparent;color:var(--ink,#13263a)}'
      // на широком экране — полоса внизу, чтобы не закрывать кнопки и легенду атласа
      + '@media (min-width:861px){#ck-note{left:0;right:0;bottom:0;max-width:none;display:flex;align-items:center;justify-content:center;gap:20px;padding:8px 24px;border-radius:0;border-width:1px 0 0;font-size:13px;line-height:1.4}#ck-note p{margin:0;max-width:900px}#ck-note .ck-b{flex:none;flex-wrap:nowrap}#ck-note button{padding:5px 14px}}'
      + '@media print{#ck-note{display:none}}';
    document.head.appendChild(css);
    var d = document.createElement('div');
    d.id = 'ck-note'; d.setAttribute('role', 'region'); d.setAttribute('aria-label', T.label);
    d.setAttribute('data-noi18n', '');
    d.innerHTML = '<p>' + T.text + ' <a href="' + T.info + '" target="_blank" rel="noopener">' + T.more + '</a></p>'
      + '<div class="ck-b"><button type="button" class="ck-ok">' + T.ok + '</button><button type="button" class="ck-off">' + T.off + '</button></div>';
    d.querySelector('.ck-ok').onclick = function () { setC('ok'); d.remove(); };
    d.querySelector('.ck-off').onclick = function () {
      setC('off');
      try { if (window.ym) window.ym(YM, 'destruct'); } catch (e) {}
      document.cookie.split(';').forEach(function (c) {
        var n = c.split('=')[0].trim();
        if (/^_ym/.test(n)) ['', '; domain=' + location.hostname, '; domain=.' + location.hostname].forEach(function (dm) {
          document.cookie = n + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/' + dm;
        });
      });
      d.remove();
    };
    document.body.appendChild(d);
  }
  if (document.body) notice(); else document.addEventListener('DOMContentLoaded', notice);
})();
