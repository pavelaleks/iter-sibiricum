// Счётчик посещений GoatCounter (https://itersibiricum.goatcounter.com): без cookies и без сбора личных данных.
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
})();
