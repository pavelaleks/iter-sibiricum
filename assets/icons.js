// Иконки сайта: одна линейная система в стиле значков панели читалки — сетка 20×20, линия 1,6, скруглённые концы,
// цвет — цвет текста (currentColor). Карминовым (--acc) окрашивается только маршрут.
// Используются в меню разделов, на главной («С чего начать») и в меню абзаца читалки. Тип поездки (ссылка, плен,
// война…) намеренно без значков: это редакторская классификация, и принудительный опыт не сводится к пиктограмме.
// ICO.x — строка <svg>; ICO.i('x', 'class') — то же с дополнительным классом.
(function () {
  const P = {
    // разделы
    atlas: '<path d="M2 5l5-2 6 2 5-2v12l-5 2-6-2-5 2zM7 3v12M13 5v12"/>',
    peoples: '<circle cx="7" cy="6.5" r="2.5"/><path d="M2.5 16c.6-3 2.4-4.5 4.5-4.5s3.9 1.5 4.5 4.5"/><circle cx="13.6" cy="7.6" r="2"/><path d="M12.7 11.6a4 4 0 0 1 .9-.1c1.9 0 3.3 1.3 3.9 3.9"/>',
    library: '<path d="M3 3.5h3v13H3zM7.5 3.5h3v13h-3zM12.3 4.3l2.9-.8 3.2 12.2-2.9.8z"/>',
    illustrations: '<rect x="2.5" y="3.5" width="15" height="13" rx="1.5"/><path d="M2.5 14l4.5-4.5 3.5 3.5 2.5-2.5 4.5 4.5"/><circle cx="13" cy="7.5" r="1.3"/>',
    links: '<circle cx="5" cy="5" r="2"/><circle cx="15" cy="7" r="2"/><circle cx="8" cy="15" r="2"/><path d="M7 5.4l6 1.2M13.7 8.6l-4.4 4.9M5.6 7l1.8 6"/>',
    concordance: '<path d="M2.5 6h4M13.5 6h4M2.5 10h4M13.5 10h4M2.5 14h4M13.5 14h4"/><rect x="8" y="8.2" width="4" height="3.6" rx=".8"/>',
    analytics: '<path d="M3 17h14M5.5 14V9M10 14V5M14.5 14v-3"/>',
    about: '<circle cx="10" cy="10" r="7.5"/><path d="M10 9v5M10 6.3v.1"/>',
    // главная: колонки «С чего начать»
    texts: '<path d="M10 5.5C8.3 4.2 5.8 3.7 2.5 4v11.5c3.3-.3 5.8.2 7.5 1.5 1.7-1.3 4.2-1.8 7.5-1.5V4c-3.3-.3-5.8.2-7.5 1.5zM10 5.5V17"/>',
    find: '<circle cx="8.5" cy="8.5" r="5.5"/><path d="m13 13 4.5 4.5"/>',
    data: '<ellipse cx="10" cy="5" rx="6.5" ry="2.5"/><path d="M3.5 5v10c0 1.4 2.9 2.5 6.5 2.5s6.5-1.1 6.5-2.5V5M3.5 10c0 1.4 2.9 2.5 6.5 2.5s6.5-1.1 6.5-2.5"/>',
    // меню абзаца
    link: '<path d="M8.5 11.5a3 3 0 0 0 4.2 0l2.8-2.8a3 3 0 0 0-4.2-4.2l-1 1M11.5 8.5a3 3 0 0 0-4.2 0l-2.8 2.8a3 3 0 0 0 4.2 4.2l1-1"/>',
    cite: '<path d="M4 11c0-4 2-6 5-7M4 11h4v5H4zM11 11c0-4 2-6 5-7M11 11h4v5h-4z"/>',
    star: '<path d="M10 2.8l2.2 4.6 5 .6-3.7 3.5.9 5L10 14.1l-4.4 2.4.9-5L2.8 8l5-.6z"/>',
    similar: '<rect x="3" y="3" width="10" height="10" rx="1.2"/><path d="M7 15.5v.3c0 .7.5 1.2 1.2 1.2h7.6c.7 0 1.2-.5 1.2-1.2V8.2c0-.7-.5-1.2-1.2-1.2h-.3M5.5 6.5h5M5.5 9.5h5"/>',
    scan: '<path d="M5 2h7l4 4v12H5zM12 2v4h4M8 10h5M8 13h5"/>',
    flag: '<path d="M4.5 17.5V3M4.5 3.5h10l-2 3.5 2 3.5h-10"/>',
    // маршрут (единственная цветная иконка)
    route: '<path d="M3 14c3 0 3-8 7-8s4 8 7 8"/><circle cx="3" cy="14" r="1.6"/><circle cx="17" cy="14" r="1.6"/>',
  };
  const svg = (k, cls) => (P[k] ? `<svg class="ico${k === 'route' ? ' ico-route' : ''}${cls ? ' ' + cls : ''}" viewBox="0 0 20 20" aria-hidden="true" focusable="false">${P[k]}</svg>` : '');
  const ICO = {i: svg};
  Object.keys(P).forEach((k) => { ICO[k] = svg(k); });
  window.ICO = ICO;

  // меню разделов в шапке: значок перед названием (на узких экранах значки скрываются стилями)
  const NAV = {atlas: 'atlas', peoples: 'peoples', library: 'library', illustrations: 'illustrations', links: 'links', concordance: 'concordance', analytics: 'analytics'};
  function decorate() {
    document.querySelectorAll('nav.menu > a[data-r]').forEach((a) => {
      const k = NAV[a.dataset.r];
      if (k && !a.querySelector('.ico')) a.insertAdjacentHTML('afterbegin', svg(k, 'ico-nav'));
    });
    // у «О ресурсе» значка нет: шапка и так заполнена по ширине
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', decorate); else decorate();
})();
