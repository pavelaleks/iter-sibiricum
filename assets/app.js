/* Iter Sibiricum — одностраничный статический сайт (GitHub Pages). Маршрутизация по #имени. */
{
const V = document.getElementById('view');
// узкий экран: таблицы .stack показываются карточками, подпись каждой ячейки берётся из заголовка столбца
// (после перевода интерфейса, поэтому с небольшой задержкой)
let stackT = null;
new MutationObserver(() => { clearTimeout(stackT); stackT = setTimeout(() => document.querySelectorAll('table.stack').forEach((t) => {
  const h = [...t.querySelectorAll('thead th')].map((th) => th.textContent.trim());
  t.querySelectorAll('tbody tr').forEach((tr) => [...tr.children].forEach((td, i) => { if (!td.hasAttribute('data-l') || td.dataset.auto) { td.dataset.l = h[i] || ''; td.dataset.auto = 1; } }));
}), 120); }).observe(V, {childList: true, subtree: true});
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const yr = (n) => n == null || isNaN(n) ? '—' : String(Math.round(n));
const inBox = (s) => { const lo = s[2] != null && s[2] < -100 ? s[2] + 360 : s[2]; return lo >= 40 && lo <= 195 && s[3] >= 34 && s[3] <= 79; };   // Чукотка за 180° — тоже Сибирь
const EN = !!(window.I18N && I18N.en);
const ROLE_RU = {"HBC governor": "губернатор Компании Гудзонова залива", "POW": "военнопленный", "POW (German army)": "военнопленный (германская армия)", "anthropologist": "антрополог", "archaeologist": "археолог", "aristocrat/politician": "аристократ, политик", "army officer": "армейский офицер", "army officer/MP": "армейский офицер, член парламента", "army officer/hunter": "армейский офицер, охотник", "army officers": "армейские офицеры", "artist-correspondent": "художник-корреспондент", "artist/architect": "художник, архитектор", "biographer (Wiggins journals)": "биограф (дневники Уиггинса)", "botanist/anthropologist": "ботаник, антрополог", "clergyman": "священнослужитель", "clergyman (Catholic prelate)": "священнослужитель (католический прелат)", "clergyman (pastor)": "священнослужитель (пастор)", "clergyman/missionary": "священнослужитель, миссионер", "colonial administrator/journalist": "колониальный чиновник, журналист", "compiler": "компилятор", "cyclist/journalist": "велосипедист, журналист", "deputy/officer": "депутат, офицер", "economist/publicist": "экономист, публицист", "engineer": "инженер", "ethnographer/traveller": "этнограф, путешественник", "exile": "ссыльный", "explorer/naturalist": "исследователь, натуралист", "farmer/politician": "фермер, политик", "geographer": "географ", "hunter": "охотник", "hunter/explorer": "охотник, исследователь", "journalist": "журналист", "journalist (communist)": "журналист (коммунист)", "journalist/politician": "журналист, политик", "journalist/relief worker": "журналист, сотрудник помощи голодающим", "merchant/Russian official": "купец, чиновник русской службы", "merchant/journalist": "купец, журналист", "mining engineer": "горный инженер", "missionary (medical)": "миссионер (врач)", "mountaineer/businessman": "альпинист, предприниматель", "naturalist": "натуралист", "naturalist (ornithologist)": "натуралист (орнитолог)", "naval officer": "морской офицер", "naval officer (blind traveller)": "морской офицер (слепой путешественник)", "nurse/missionary": "сестра милосердия, миссионер", "politician (exile)": "политик (ссыльный)", "scholar (linguist)": "учёный (лингвист)", "scholar (linguist/ethnographer)": "учёный (лингвист, этнограф)", "scholar (orientalist)": "учёный (востоковед)", "scholar (slavist)": "учёный (славист)", "scholar (turkologist; Russian service)": "учёный (тюрколог; на русской службе)", "scientist": "учёный", "scientist (astronomer)": "учёный (астроном)", "scientist (botanist; Dorpat)": "учёный (ботаник; Дерпт)", "scientist (mineralogist)": "учёный (минералог)", "scientist (physicist)": "учёный (физик)", "scientist (zoologist)": "учёный (зоолог)", "scientist/adventurer": "учёный, искатель приключений", "scientist/explorer": "учёный, исследователь", "ship's surgeon/whaler": "судовой врач китобоя", "traveller": "путешественник", "traveller (wife of T. W. Atkinson)": "путешественница (жена Т. У. Аткинсона)", "traveller/later journalist": "путешественник, позднее журналист", "traveller/writer": "путешественник, писатель", "war correspondent/scholar": "военный корреспондент, учёный", "writer": "писатель", "writer/dramatist": "писатель, драматург", "zoologist": "зоолог"};
const NAT_RU = {"British": "британец", "German": "немец", "French": "француз", "Polish": "поляк", "Finnish": "финн", "Italian": "итальянец", "Norwegian": "норвежец", "Austrian": "австриец", "Swedish": "швед", "Irish": "ирландец", "Belgian": "бельгиец", "Dutch": "голландец", "Australian-British": "австралиец британского происхождения", "Hungarian": "венгр", "Faroese": "фаререц", "Danish": "датчанин", "Hungarian-French": "венгр, французский автор"};
const FEM_RU = {"британец": "британка", "француз": "француженка", "поляк": "полячка", "австралиец британского происхождения": "австралийка британского происхождения", "путешественник": "путешественница", "писатель": "писательница", "путешественник, писатель": "путешественница, писательница"};
const femRu = (w, s) => (!EN && w.gender === 'f' && FEM_RU[s]) || s;   // подписи об авторах-женщинах
const ruOf = (m, v) => (EN ? String(v ?? '').replace(/\s*\/\s*/g, ', ') : m[v] || v);
const fmt = (n, d = 0) => n == null || isNaN(n) ? '—' : Number(n).toLocaleString(window.I18N ? I18N.locale : 'ru-RU', {maximumFractionDigits: d, minimumFractionDigits: d});
const pl = (n, f) => { const a = Math.abs(n) % 100, b = a % 10; return fmt(n) + ' ' + (a > 10 && a < 20 ? f[2] : b === 1 ? f[0] : b > 1 && b < 5 ? f[1] : f[2]); };
const C = {};
const get = (n) => (C[n] ||= fetch('data/' + n, {cache: 'no-cache'}).then((r) => { if (!r.ok) throw new Error(n); return r.json(); }));
// d3 (92 КБ) главной не нужен: грузится по первому требованию (любой раздел, кроме главной) или в паузе после показа главной
let D3P = null;
const needD3 = () => (D3P ||= window.d3 ? Promise.resolve() : new Promise((res) => { const s = document.createElement('script'); s.src = 'assets/vendor/d3.min.js?v=7'; s.onload = res; s.onerror = res; document.head.appendChild(s); }));
// главная: её данные и модуль запрашиваются сразу, параллельно с остальным кодом
if (!location.hash || /^#home(\?|$)/.test(location.hash)) { ['home_demo.json', 'works.json', 'project.json', 'changelog.json'].forEach((n) => get(n).catch(() => {}));
  const sc = document.createElement('link'); sc.rel = 'preload'; sc.as = 'script'; sc.href = 'assets/home.js?v=110'; document.head.appendChild(sc); }
// Решения проверки маршрутов (админка) накладываются на маршруты конвейера: проверенное по тексту и подтверждённое экспертом рисуется линией.
let AGEO = null; // ареалы 1914 г. грузятся только для страниц, где они нужны (народ, классический атлас)
// Белый список проверки (pipeline/validation/verify_all.py): показывается только то, что сверено с текстами книг.
const getV = () => (C['verif'] ||= get('verification.json').catch(() => ({})));
const getRoutes = () => (C['routes+review'] ||= Promise.all([get('routes.json'), fetch('data/review/journeys_review.json', {cache: 'no-cache'}).then((r) => r.ok ? r.json() : {}).catch(() => ({})), getV()]).then(([R, REV, VF]) => {
  const okStop = new Set(VF.route_stops || []), okSum = VF.route_summaries || {};
  const out = [];  // маршруты без проверки по тексту не показываются
  for (const [w, v] of Object.entries(REV)) {
    if (v.status === 'no_journey') continue;
    // Остановки без координат остаются: на карте они разрывают линию, чтобы не рисовать прямой отрезок через неизвестное.
    // Скрытая (неподтверждённая) остановка тоже разрывает линию: номер поездки получает дробную часть, и отрезок в обход неё не рисуется.
    let hid = 0; const part = new Map();
    for (const s of v.stops || []) { if (okStop.has(`${w}:${s.pid}:${s.place}`)) part.set(s, (s.journey || 1) + hid / 1000); else hid++; }
    const stops = [...part.keys()].map((s) => [s.place, s.name, s.lon == null ? null : +s.lon, s.lat == null ? null : +s.lat, s.pid ? w + '_p' + s.pid : null, 'text', part.get(s), s.quote || '', s.coord_source || '', s.kind || '', s.date || '']);
    if (stops.filter((x) => x[2] != null).length > 1) out.push({work: w, method: v.status === 'draft' ? 'draft' : 'manual', status: v.status, reviewer: v.reviewer, date: v.date, summary: okSum[w] === v.summary ? v.summary : '', stops});
  }
  return out;
}));
// Правки иллюстраций из рабочего места (подпись, перевод, тип, поворот, отбор) накладываются на результат конвейера.
const getIll = () => (C['ill+review'] ||= Promise.all([get('illustrations.json'), fetch('data/review/illustrations_review.json', {cache: 'no-cache'}).then((r) => r.ok ? r.json() : {}).catch(() => ({})), getV()]).then(([D, REV, VF]) => {
  const TG = VF.ill_tags || {};  // народы и места — только названные в подписи источника
  const items = D.items.map((x) => ({...x, g: (TG[x.id] || {}).g || [], pl: (TG[x.id] || {}).pl || []})).filter((x) => !(REV[x.id] && REV[x.id].status === 'rejected')).map((x) => { const v = REV[x.id]; return v ? {...x, c: v.caption ?? x.c, ru: v.ru || x.ru || '', k: v.kind || x.k, rx: v.rot || 0, ok: v.status === 'checked'} : x; });
  const ids = new Set(items.map((x) => x.id));
  const hero = [...new Set([...D.hero.filter((id) => !(REV[id] && REV[id].hero === false)), ...Object.keys(REV).filter((id) => REV[id].hero)])].filter((id) => ids.has(id));
  return {...D, items, hero};
}));
// Изображение с учётом поворота, заданного при проверке (обрезка на диске пересоздаётся при следующей сборке).
const illImg = (x, lazy = true) => {
  const alt = esc(x.c || 'Иллюстрация без подписи'), L = lazy ? ' loading="lazy"' : '';
  if (!x.rx) return `<img src="${esc(x.t)}" width="${x.tw}" height="${x.th}"${L} decoding="async" alt="${alt}">`;
  if (x.rx === 180) return `<img src="${esc(x.t)}" width="${x.tw}" height="${x.th}"${L} decoding="async" alt="${alt}" style="transform:rotate(180deg)">`;
  return `<span class="rot" style="aspect-ratio:${x.th}/${x.tw}"><img src="${esc(x.t)}"${L} decoding="async" alt="${alt}" style="width:${(x.tw / x.th * 100).toFixed(2)}%;transform:translate(-50%,-50%) rotate(${x.rx}deg)"></span>`;
};
const toH = (id) => String(id).replace(/_/g, '-'); const fromH = (h) => h.replace(/-/g, '_');
const NAT = {british: 'Великобритания', french: 'Франция/Бельгия', german: 'Германия/Австрия', scandinavian: 'Скандинавия', finnish: 'Финляндия', polish: 'Польша', italian: 'Италия', central_european: 'Центральная Европа', dutch: 'Нидерланды'};
const PER = {'P1 до 1855': 'до 1855', 'P2 1856–1880': '1856–1880', 'P3 1881–1904': '1881–1904', 'P4 1905–1917': '1905–1917', 'P5 1918–1930': '1918–1930'};
// Рубрики народов — единый список для страницы «Народы», сети связей и «Свидетельств» (порядок важен)
const CAT_RU = {indigenous: 'коренные народы Сибири и Степного края', generic: 'обобщённые названия коренного населения', settler: 'русские и другие переселенцы', social: 'социально-правовые группы', neighbour: 'соседние народы', foreign: 'иностранцы'};
const CAT_EN = {indigenous: 'Indigenous peoples of Siberia and the Steppe', generic: 'Generic terms for the indigenous population', settler: 'Russians and other settlers', social: 'Social and legal groups', neighbour: 'Neighbouring peoples', foreign: 'Foreigners'};
const CAT = CAT_RU; window.CATS = {ru: CAT_RU, en: CAT_EN, order: Object.keys(CAT_RU)};
const CATC = {indigenous: '#3f7296', settler: '#8a5a44', social: '#9a6b1f', neighbour: '#6a5a9e', foreign: '#6b7785', generic: '#3c7a5a', work: '#a3173a', authority: '#8e9aa6'};
let mapRO = null;

function setMenu(r) { document.querySelectorAll('#menu a').forEach((a) => { const on = a.dataset.r === 'library' ? (r === 'library' || r.startsWith('library?') || r.startsWith('library/studies') || r.startsWith('book')) : (r.startsWith(a.dataset.r) || (a.dataset.r === 'peoples' && r.startsWith('people'))); a.classList.toggle('on', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  const mb = document.querySelector('.more-btn'); if (mb) mb.classList.toggle('on', !!document.querySelector('.more-list a.on'));
  closeMenus(); }
// меню: на узких экранах — кнопка-бургер, «О ресурсе» — выпадающий список
const hdr = document.querySelector('header.top'), burger = document.getElementById('burger'), more = document.getElementById('more');
function closeMenus() {
  hdr?.classList.remove('open'); burger?.setAttribute('aria-expanded', 'false');
  more?.classList.remove('open'); more?.querySelector('.more-btn')?.setAttribute('aria-expanded', 'false');
}
burger?.addEventListener('click', () => { const o = !hdr.classList.contains('open'); hdr.classList.toggle('open', o); burger.setAttribute('aria-expanded', o); });
more?.querySelector('.more-btn').addEventListener('click', (e) => { e.stopPropagation(); const o = !more.classList.contains('open'); more.classList.toggle('open', o); e.currentTarget.setAttribute('aria-expanded', o); });
document.addEventListener('click', (e) => { if (more && !more.contains(e.target)) { more.classList.remove('open'); more.querySelector('.more-btn').setAttribute('aria-expanded', 'false'); } });
document.addEventListener('keydown', (e) => { if (e.key !== 'Escape') return;
  // фокус возвращается на кнопку, открывшую меню (WCAG 2.4.3)
  const inMore = more?.classList.contains('open') && more.contains(document.activeElement), inMenu = hdr?.classList.contains('open');
  closeMenus(); if (inMore) more.querySelector('.more-btn')?.focus(); else if (inMenu) burger?.focus(); });
// «Перейти к содержанию»: переводит фокус к заголовку страницы, не меняя адрес (раньше #view открывал главную)
document.querySelector('a.skip')?.addEventListener('click', (e) => { e.preventDefault(); const t = V.querySelector('h1') || V; t.setAttribute('tabindex', '-1'); t.focus({preventScroll: true}); t.scrollIntoView({block: 'start'}); });
document.getElementById('menu')?.addEventListener('click', (e) => { if (e.target.closest('a[href^="#"]')) closeMenus(); });
// Откуда пришёл читатель: при переходе в книгу или к народу с карты, из иллюстраций, связей и т. п.
// запоминается полный адрес исходного вида (с фильтрами и масштабом), чтобы вернуться туда одной кнопкой.
let atlasDestroy = null;
const ORIG = [['atlas', 'к карте', 'to the map'], ['concordance', 'к конкордансу', 'to the concordance'], ['evidence', 'к конкордансу', 'to the concordance'], ['people-', 'к народу', 'to the people'], ['peoples', 'к народам', 'to the peoples'], ['illustrations', 'к иллюстрациям', 'to the illustrations'], ['links', 'к связям', 'to the networks'], ['analytics', 'к аналитике', 'to the analytics'], ['publications', 'к публикациям', 'to the publications'], ['studies', 'к исследованиям', 'to the research'], ['home', 'на главную', 'to the home page']];
function noteOrigin(e) {
  const h = location.hash.slice(1), old = e && e.oldURL ? (new URL(e.oldURL).hash || '#home').slice(1) : '';
  const key = h.startsWith('book-') ? 'book-' + h.slice(5).replace(/-(p\d+|read)$/, '') : h.startsWith('people-') ? h.split('?')[0] : '';
  if (!key || !old) return;
  const oldKey = old.startsWith('book-') ? 'book-' + old.slice(5).replace(/-(p\d+|read)$/, '') : old.split('?')[0];
  if (oldKey === key) return; // листание абзацев той же книги — источник не меняется
  if (ORIG.some(([p]) => old.startsWith(p)) || old.startsWith('book-')) { try { sessionStorage.setItem('from:' + key, '#' + old); } catch (x) {} }
  else { try { sessionStorage.removeItem('from:' + key); } catch (x) {} }
}
function crumbs(trail, key) {
  let back = ''; let from = null; try { from = sessionStorage.getItem('from:' + key); } catch (x) {}
  if (from) {
    const f = from.slice(1), o = ORIG.find(([p]) => f.startsWith(p));
    const lbl = o ? (EN ? o[2] : o[1]) : f.startsWith('book-') ? (EN ? 'to the book' : 'к книге') : (EN ? 'back' : 'назад');
    back = `<a class="crumb-back" href="${esc(from)}" data-noi18n>← ${EN ? 'Back ' : 'Вернуться '}${lbl}</a>`;
  }
  return `<nav class="crumbs" aria-label="${EN ? 'Breadcrumbs' : 'Навигационная цепочка'}">${back}<ol>${trail.map(([t, href], i) => `<li>${href && i < trail.length - 1 ? `<a href="${href}">${esc(t)}</a>` : `<span aria-current="page">${esc(t)}</span>`}</li>`).join('')}</ol></nav>`;
}
async function route(e) {
  if (location.hash === '#view') { // старая закладка или ссылка пропуска без JS-обработчика — вернуть прежний адрес
    history.replaceState(null, '', e && e.oldURL ? (new URL(e.oldURL).hash || '#home') : '#home');
    const t = V.querySelector('h1') || V; t.setAttribute('tabindex', '-1'); t.focus(); return; }
  noteOrigin(e);
  if (!AGEO && /^#(people-|atlas-classic)/.test(location.hash)) { try { AGEO = await get('areas1914.geojson'); } catch (x) {} }
  if (atlasDestroy) { try { atlasDestroy(); } catch (x) {} atlasDestroy = null; }
  const h = (location.hash || '#home').slice(1) || 'home';
  setMenu(h.startsWith('analytics') ? 'analytics' : h.split('?')[0]); if (mapRO) { mapRO.disconnect(); mapRO = null; }
  V.innerHTML = '<div class="wrap loading">Загрузка…</div>';
  try {
    if (h !== 'home' && h.split('?')[0] !== 'about') await needD3();
    if (h === 'home') { await home(); (window.requestIdleCallback || ((f) => setTimeout(f, 2000)))(() => needD3()); }
    else if (h === 'atlas2' || h.startsWith('atlas2?')) { history.replaceState(null, '', '#atlas' + h.slice(6)); await atlas2(); }
    else if (h === 'atlas' || h.startsWith('atlas?')) await atlas2();
    else if (h === 'atlas-classic' || h.startsWith('atlas-classic?')) await atlas();
    else if (h === 'peoples') await peoples();
    else if (h.startsWith('people-')) await people(fromH(h.slice(7)));
    else if (h === 'publications') { history.replaceState(null, '', '#library/project'); await publications('library/project'); }
    else if (h === 'studies' || h.startsWith('studies?')) { const nh = 'library/studies' + h.slice(7); history.replaceState(null, '', '#' + nh); await studies(nh); }
    else if (h === 'library/project' || h.startsWith('library/project?')) await publications(h);
    else if (h === 'library/studies' || h.startsWith('library/studies?')) await studies(h);
    else if (h === 'library' || h.startsWith('library?')) await library();
    else if (h.startsWith('book-')) { const m = h.slice(5).match(/^(.*?)(?:-(p\d+|read))?$/); await book(fromH(m[1]), m[2]); }
    else if (h === 'illustrations' || h.startsWith('illustrations?')) await illustrations();
    else if (h === 'links' || h.startsWith('links?')) await links();
    else if (h === 'analytics/motifs' || h.startsWith('analytics/motifs?')) await semantic('motifs', h);
    else if (h.startsWith('analytics')) await analytics();
    else if (h === 'concordance/meaning' || h.startsWith('concordance/meaning?')) await semantic('page', h);
    else if (/^(concordance|evidence)(\?|$)/.test(h)) await concordance();
    else if (h === 'data') await research('data');
    else if (h === 'method') await method();
    else if (h === 'scope') await scope();
    else if (h === 'about' || h.startsWith('about?')) await about();
    else await home();
    const hb = h.split('?')[0], tk = Object.keys(TITLES).find((k) => hb === k || hb.startsWith(k + '-')); document.title = tk ? TITLES[tk] + ' — Iter Sibiricum' : (EN ? 'Iter Sibiricum — Siberia through the eyes of European travellers, 1800–1930' : 'Iter Sibiricum — Сибирь глазами европейских путешественников, 1800–1930');
    const h1 = V.querySelector('h1');
    if (h1 && /^(people|book)-/.test(h)) { document.title = h1.textContent.trim().slice(0, 90) + ' — Iter Sibiricum'; if (!h1.classList.contains('rd-h1')) shareBtn(h1, h.startsWith('people-') ? 'p/' + h.slice(7) + '/' : 'b/' + h.slice(5).replace(/-(p\d+|read)$/, '') + '/'); }
    if (!/^book-.*-(p\d+|read)$/.test(h) && !h.startsWith('analytics-')) window.scrollTo(0, 0);
    // при переходе между разделами фокус — на заголовке новой страницы (для клавиатуры и экранного диктора)
    if (e && h1 && !/^book-.*-(p\d+|read)$/.test(h)) { h1.setAttribute('tabindex', '-1'); h1.focus({preventScroll: true}); }
  } catch (e) { V.innerHTML = `<div class="wrap band" data-noi18n><h2>${EN ? 'The page could not be loaded' : 'Не удалось загрузить страницу'}</h2><p class="mute">${EN ? 'Please check your connection and try again.' : 'Проверьте подключение к интернету и попробуйте ещё раз.'}</p><p><button type="button" onclick="location.reload()">${EN ? 'Reload' : 'Обновить страницу'}</button></p><p class="small mute">${esc(e.message)}</p></div>`; }
}
window.addEventListener('hashchange', route);
// ссылка на раздел, который уже открыт (например, в подвале): hashchange не срабатывает — возвращаемся к началу страницы
document.addEventListener('click', (e) => { const l = e.target.closest('a[href^="#"]'); if (!l || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return; if (l.getAttribute('href') === location.hash || (l.getAttribute('href') === '#home' && !location.hash)) { e.preventDefault(); window.scrollTo({top: 0, behavior: 'smooth'}); } });
const TITLES = {'library/project': EN ? 'Project publications' : 'Статьи проекта', 'library/studies': EN ? 'Research on the topic' : 'Исследования по теме', about: EN ? 'About the project' : 'О проекте', 'concordance/meaning': EN ? 'Search by meaning' : 'Поиск по смыслу', 'analytics/motifs': EN ? 'Map of motifs' : 'Карта мотивов', concordance: 'Конкорданс', evidence: 'Конкорданс', data: 'Данные', atlas: 'Атлас', peoples: 'Народы', people: 'Народы', library: 'Библиотека', book: 'Библиотека', illustrations: 'Иллюстрации', links: 'Связи', analytics: 'Аналитика', publications: 'Публикации', studies: EN ? 'Research on the topic' : 'Исследования по теме', scope: 'Границы и категории', method: 'Метод и данные'};

function mapIn(el, opts) {
  const draw = () => SibMap.draw(el, opts());
  draw(); let last = el.clientWidth;
  mapRO = new ResizeObserver(() => { if (Math.abs(el.clientWidth - last) > 30) { last = el.clientWidth; draw(); } }); mapRO.observe(el);
  return draw;
}
function spark(series, w = 220, h = 34) {
  if (!series || !series.length) return '';
  const mx = Math.max(...series.map((s) => s[2]), 1), bw = w / series.length;
  return `<svg class="spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true">${series.map((s, i) => `<rect x="${i * bw + 1}" y="${h - (s[2] / mx) * (h - 2)}" width="${Math.max(1, bw - 2)}" height="${(s[2] / mx) * (h - 2)}" fill="var(--acc2)" opacity=".75"/>`).join('')}</svg>`;
}
function bars(rows, opt = {}) {
  const mx = Math.max(...rows.map((r) => r[1]), 1e-9);
  return `<div class="bars">${rows.map((r) => `<div class="bar"><div>${r[2] ? `<a href="${r[2]}">${esc(r[0])}</a>` : esc(r[0])}</div><div class="tr"><div class="fl" style="width:${(100 * r[1] / mx).toFixed(1)}%;${opt.color ? 'background:' + opt.color : ''}"></div></div><div class="v">${fmt(r[1], opt.d ?? 0)}${opt.unit || ''}</div></div>`).join('')}</div>`;
}

// Оговорки об отождествлении на карточках народов (известные ограничения словаря; будут сняты после пересчёта)
const GCAUT = {
  khanty: ['«Остяки» отнесены к ханты по умолчанию. В главах о Енисее и Нарымском крае этим словом называли также кетов и селькупов, поэтому число упоминаний ханты завышено, а кетов и селькупов — занижено.', '“Ostyaks” are assigned to the Khanty by default. In chapters on the Yenisei and the Narym region the word also denoted the Kets and the Selkups, so the count for the Khanty is too high and those for the Kets and Selkups too low.'],
  ket: ['Часть упоминаний кетов («енисейских остяков», «остяков» на Енисее) учтена в группе «ханты».', 'Some mentions of the Kets (“Yenisei Ostyaks”, “Ostyaks” on the Yenisei) are counted under the Khanty.'],
  selkup: ['Часть упоминаний селькупов («остяков» Нарымского края) учтена в группе «ханты».', 'Some mentions of the Selkups (“Ostyaks” of the Narym region) are counted under the Khanty.'],
  mansi: ['Число упоминаний занижено: в текущей версии словаря не распознаются некоторые формы (Vogul, Wogulen, Voguls). Исправление войдёт в следующий пересчёт.', 'The count is too low: the current version of the dictionary misses some forms (Vogul, Wogulen, Voguls). The fix will be included in the next recount.'],
  kazakh_kirghiz: ['В группу пока входят и кара-киргизы Тянь-Шаня, и «енисейские киргизы» (предки хакасов): в источниках все они названы Kirghiz. Эти упоминания будут выделены отдельно.', 'For now the group also includes the Kara-Kirghiz of the Tian Shan and the “Yenisei Kirghiz” (ancestors of the Khakas): the sources call them all Kirghiz. These mentions will be separated.'],
  siberian_tatar: ['«Татарами» европейские авторы называли многие тюркские народы. В группу входят, в частности, кача и абаканские «татары» (ныне хакасы), а также часть теленгитов и телеутов.', 'European authors called many Turkic peoples “Tatars”. The group includes, among others, the Kacha and Abakan “Tatars” (today’s Khakas) and some Teleuts and Telengits.'],
};
// «Поделиться»: статическая страница /p/<id>/ или /b/<id>/ даёт в соцсетях превью с названием и описанием
function shareBtn(h1, path) {
  if (!h1 || (h1.nextElementSibling && h1.nextElementSibling.classList.contains('share'))) return;
  const url = SITE_URL + (EN ? 'en/' : '') + path, b = document.createElement('button');
  b.type = 'button'; b.className = 'share'; b.setAttribute('data-noi18n', ''); b.textContent = EN ? 'Share' : 'Поделиться';
  b.addEventListener('click', async () => {
    try { if (navigator.share) { await navigator.share({title: document.title, url}); return; } } catch (e) { return; }
    try { await navigator.clipboard.writeText(url); b.textContent = EN ? 'Link copied' : 'Ссылка скопирована'; } catch (e) { prompt(EN ? 'Link' : 'Ссылка', url); }
  });
  h1.insertAdjacentElement('afterend', b);
}
// ---------------- главная ----------------
const REPO = 'https://github.com/pavelaleks/iter-sibiricum';
async function project() { try { return await get('project.json'); } catch (e) { return {}; } }
function citation(P, extra = '') {
  const d = new Date(), dd = String(d.getDate()).padStart(2, '0') + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.' + d.getFullYear();
  const team = (P.team || []).length ? ' / ' + P.team.slice(0, 1).map((t) => typeof t === 'string' ? t : t.name.replace(/^(\S+) (.+)$/, '$2 $1')).join(', ') : '';
  const grant = P.grant ? `. Грант РНФ № ${P.grant}` : '';
  const url = P.url || location.href.split('#')[0];
  if (EN) {   // Chicago-подобная ссылка для английской версии
    const names = (P.team || []).slice(0, 1).map((t) => typeof t === 'string' ? t : t.name_short_en || t.name_en || t.name);
    const by = names.length ? ` By ${names.slice(0, -1).join(', ')}${names.length > 1 ? ', and ' : ''}${names[names.length - 1]}.` : '';
    return `Iter Sibiricum: European Travelogues of Siberia and Its Peoples, 1800–1930. Digital resource.${by}${P.grant ? ` Russian Science Foundation grant no. ${P.grant}.` : ''} Version ${P.version || '1.0'}, ${P.year || d.getFullYear()}. ${url}${extra} (accessed ${d.toLocaleDateString('en-GB', {day: 'numeric', month: 'long', year: 'numeric'})}).`;
  }
  // ГОСТ Р 7.0.100-2018: до трёх авторов, далее «[и др.]»; грант — в благодарности, не в ссылке
  const nm = (P.team || []).slice(0, 1).map((t) => typeof t === 'string' ? t : t.name.replace(/^(\S+) (.+)$/, '$2 $1'));
  const resp = nm.length ? ` / ${nm.slice(0, 3).join(', ')}${nm.length > 3 ? ' [и др.]' : ''}` : '';
  return `Iter Sibiricum: европейские травелоги о Сибири и её народах, 1800–1930 : [сайт]${resp}. — Версия ${P.version || '1.0'}. — Горно-Алтайск, ${P.year || d.getFullYear()}. — URL: ${url}${extra} (дата обращения: ${dd}). — Текст : электронный.`;
}
// У участников коллектива на сайте показывается только ORCID (решение руководителя, 29.11.2026).
const profiles = () => '';
// Главная и «О проекте»: assets/home.js
async function homeLoad() {
  if (!window.HomeInit) await new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = 'assets/home.js?v=110'; sc.onload = res; sc.onerror = rej; document.head.appendChild(sc); });
  window.Home ||= window.HomeInit({V, get, esc, toH, fmt, pl, EN, getRoutes, getV, project, citation, REPO, pad5, PER, getIll, illBy});
  return window.Home;
}
async function home() { return (await homeLoad()).home(); }
async function about() { return (await homeLoad()).about(); }

// ---------------- иллюстрации ----------------
const KIND = {people: 'Люди', portrait: 'Портреты', view: 'Виды', map: 'Карты', nature: 'Природа', object: 'Предметы', other: 'Прочее'};
const iaPage = (x) => x.src === 'pg' ? x.u : `https://archive.org/details/${encodeURIComponent(x.ia)}/page/n${x.n}/mode/1up`;
// подпись по книге-источнику: рисовальщики и граверы, указанные на гравюрах, пока не внесены
const illBy = (w, W) => W[w] ? `${EN ? 'from the book' : 'из книги'}: ${W[w].author}, ${W[w].year}` : w;

// Главная: сменяющиеся иллюстрации из книг корпуса справа от названия.
async function heroPlates(works, reduce) {
  const box = document.getElementById('plates'); if (!box) return;
  let D; try { D = await getIll(); } catch (e) { return; }
  const by = Object.fromEntries(D.items.map((x) => [x.id, x])), W = Object.fromEntries(works.map((w) => [w.id, w]));
  const L = (D.hero || []).map((id) => by[id]).filter(Boolean); if (!L.length) return;
  let i = Math.floor(Math.random() * L.length), timer = null;
  box.hidden = false;
  box.innerHTML = `<a class="pl-frame" id="plA" href="#illustrations" aria-live="polite"></a>
    <figcaption><a id="plCap" href="#illustrations"></a><span id="plBy" class="mute"></span></figcaption>
    <div class="pl-nav"><button type="button" data-d="-1" aria-label="Предыдущая иллюстрация">←</button><button type="button" data-d="1" aria-label="Следующая иллюстрация">→</button><a href="#illustrations">Все ${fmt(D.items.length)} иллюстраций</a></div>`;
  const fr = box.querySelector('#plA'), cap = box.querySelector('#plCap'), byl = box.querySelector('#plBy');
  const show = (k) => {
    i = (k + L.length) % L.length; const x = L[i], h = '#illustrations?i=' + encodeURIComponent(x.id);
    const im = new Image(); im.alt = x.c || 'Иллюстрация из книги ' + illBy(x.w, W); im.width = x.tw; im.height = x.th; im.decoding = 'async';
    if (x.rx) im.style.transform = `rotate(${x.rx}deg)`;
    // подпись меняется в тот же момент, когда начинает проявляться новое изображение
    im.onload = () => { if (L[i] !== x) return; fr.appendChild(im); fr.href = h; const fc = cap.parentElement, put = () => { cap.href = h; cap.textContent = x.c || 'Без подписи'; byl.textContent = (x.ru && !EN ? x.ru + ' · ' : '') + illBy(x.w, W); fc.classList.remove('sw'); }; if (reduce || !cap.textContent) put(); else { fc.classList.add('sw'); setTimeout(put, 600); } requestAnimationFrame(() => im.classList.add('on')); [...fr.querySelectorAll('img')].slice(0, -1).forEach((o) => { o.classList.remove('on'); setTimeout(() => o.remove(), 1400); }); };
    im.src = x.t;
  };
  const play = () => { if (reduce) return; clearInterval(timer); timer = setInterval(() => { if (!document.body.contains(box)) return clearInterval(timer); if (!document.hidden) show(i + 1); }, 7000); };
  box.querySelectorAll('.pl-nav button').forEach((b) => b.addEventListener('click', () => { show(i + +b.dataset.d); play(); }));
  box.addEventListener('mouseenter', () => clearInterval(timer)); box.addEventListener('mouseleave', play);
  box.addEventListener('focusin', () => clearInterval(timer));
  show(i); play();
}

async function illustrations() {
  const [D, works, groups] = await Promise.all([getIll(), get('works.json'), get('groups.json')]);
  const W = Object.fromEntries(works.map((w) => [w.id, w])), G = Object.fromEntries(groups.map((g) => [g.id, g]));
  // сначала изображения с подписью (по году издания), затем без подписи
  const I = [...D.items].sort((a, b) => (!a.c) - (!b.c)), nb = new Set(I.map((x) => x.w)).size;
  const st = {k: '', w: '', g: '', per: '', rg: '', q: ''}; let lim = 96, cur = [];
  { const q0 = new URLSearchParams(location.hash.split('?')[1] || ''); for (const k of Object.keys(st)) if (q0.get(k)) st[k] = q0.get(k); }   // #illustrations?w=<книга> — со страницы книги
  const RG_EN = {sib: 'Siberia and the Far East', eur: 'Urals and European Russia', casia: 'Central Asia and Turkestan', china: 'Mongolia, Manchuria, China', other: 'Other countries', '?': 'undetermined'};
  const RG = {sib: 'Сибирь и Дальний Восток', eur: 'Урал и Европейская Россия', casia: 'Средняя Азия и Туркестан', china: 'Монголия, Маньчжурия, Китай', other: 'Другие страны', '?': 'не определён'};
  const rgOf = (x) => x.rg || '?';
  const cnt = (f) => I.filter(f).length;
  const books = [...new Set(I.map((x) => x.w))].sort((a, b) => (W[a]?.year || 0) - (W[b]?.year || 0));
  const gids = [...new Set(I.flatMap((x) => x.g))].filter((g) => G[g]).sort((a, b) => G[a].name.localeCompare(G[b].name, 'ru'));
  const pers = [...new Set(books.map((w) => W[w]?.period).filter(Boolean))].sort();
  V.innerHTML = `<section class="band"><div class="wrap ill-head">
    <h1>Иллюстрации</h1>
    <p class="lede">${pl(I.length, ['изображение', 'изображения', 'изображений'])} из ${pl(nb, ['книги', 'книг', 'книг'])} корпуса: гравюры, фотографии и карты, которыми путешественники сопровождали свои описания Сибири.</p>
    <p class="small mute ill-note">Изображения извлечены из сканов Internet Archive (страницы с графикой отбираются автоматически, иллюстрации вырезаются, альбомные вклейки поворачиваются) и из HTML-изданий Project Gutenberg, где подписи набраны текстом. Подписи к сканам — распознанный текст оригинала, в нём возможны ошибки. Тип изображения, народы и места определены по подписи; если места в подписи нет, регион предварительно определён по соседнему абзацу. Для каждого изображения даны ссылки на источник и на соседний абзац в библиотеке. В подписи указана книга, из которой взято изображение; имена рисовальщиков, граверов и фотографов, обозначенные на листах, пока не приведены. О различии рубрик «портреты» и «люди», а также о том, почему фотографии каторжных и антропологические «типы» представлены как исторические документы, см. на странице <a href="#scope">«Границы и категории»</a>. Подробнее о методе — в разделе <a href="#method">«Метод и данные»</a>.</p>
    <div class="ill-filters" role="group" aria-label="Фильтры">
      <div class="seg" id="fK"><button type="button" data-k="" class="on">Все <span>${fmt(I.length)}</span></button>${Object.entries(KIND).filter(([k]) => cnt((x) => x.k === k)).map(([k, t]) => `<button type="button" data-k="${k}">${t} <span>${fmt(cnt((x) => x.k === k))}</span></button>`).join('')}</div>
      <label>Книга<select id="fW"><option value="">все книги</option>${books.map((w) => `<option value="${esc(w)}">${esc(W[w] ? W[w].author + ', ' + W[w].year : w)} (${cnt((x) => x.w === w)})</option>`).join('')}</select></label>
      <label>Народ<select id="fG"><option value="">все</option>${gids.map((g) => `<option value="${esc(g)}">${esc(G[g].name)} (${cnt((x) => x.g.includes(g))})</option>`).join('')}</select></label>
      <label>Регион<select id="fR"><option value="">все</option>${Object.entries(RG).filter(([r]) => cnt((x) => rgOf(x) === r)).map(([r, t]) => `<option value="${r}">${t} (${fmt(cnt((x) => rgOf(x) === r))})</option>`).join('')}</select></label>
      <label>Период<select id="fP"><option value="">все</option>${pers.map((p) => `<option value="${esc(p)}">${esc(PER[p] || p)}</option>`).join('')}</select></label>
      <label class="q">Подпись<input id="fQ" type="search" placeholder="Например, Yakut, tent, Irkutsk"></label>
    </div>
    <p class="small mute" id="fN" aria-live="polite"></p>
  </div></section>
  <section><div class="wrap"><div class="ill-grid" id="grid"></div><p class="more"><button type="button" id="illMore" hidden>Показать ещё</button></p></div></section>
  <dialog class="ill-dlg" id="dlg" aria-label="Иллюстрация"></dialog>`;
  const grid = document.getElementById('grid'), more = document.getElementById('illMore'), dlg = document.getElementById('dlg');
  const card = (x) => `<figure class="ill"><a href="#illustrations?i=${encodeURIComponent(x.id)}" data-i="${esc(x.id)}">${illImg(x)}</a><figcaption><span class="c">${x.c ? esc(x.c) : '<span class="mute">без подписи</span>'}</span>${x.ru && !EN ? `<span class="ru">${esc(x.ru)}</span>` : ''}<span class="s">${esc(illBy(x.w, W))}</span></figcaption></figure>`;
  const draw = () => {
    const q = st.q.toLowerCase();
    cur = I.filter((x) => (!st.k || x.k === st.k) && (!st.w || x.w === st.w) && (!st.g || x.g.includes(st.g)) && (!st.per || W[x.w]?.period === st.per) && (!st.rg || rgOf(x) === st.rg) && (!q || ((x.c || '') + ' ' + (x.ru || '')).toLowerCase().includes(q)));
    grid.innerHTML = cur.slice(0, lim).map(card).join('') || '<p class="mute">Иллюстраций, отвечающих выбранным условиям, нет. Попробуйте снять один из фильтров.</p>';
    more.hidden = cur.length <= lim;
    document.getElementById('fN').textContent = cur.length === I.length ? '' : `Показано: ${pl(cur.length, ['изображение', 'изображения', 'изображений'])}`;
  };
  document.querySelectorAll('#fK button').forEach((b) => b.addEventListener('click', () => { st.k = b.dataset.k; document.querySelectorAll('#fK button').forEach((o) => o.classList.toggle('on', o === b)); lim = 96; draw(); }));
  [['fW', 'w'], ['fG', 'g'], ['fP', 'per'], ['fR', 'rg']].forEach(([id, k]) => { if (st[k]) document.getElementById(id).value = st[k]; });
  [['fW', 'w'], ['fG', 'g'], ['fP', 'per'], ['fR', 'rg']].forEach(([id, k]) => document.getElementById(id).addEventListener('change', (e) => { st[k] = e.target.value; lim = 96; draw(); }));
  let qt; document.getElementById('fQ').addEventListener('input', (e) => { clearTimeout(qt); qt = setTimeout(() => { st.q = e.target.value.trim(); lim = 96; draw(); }, 200); });
  more.addEventListener('click', () => { lim += 96; draw(); });
  // дальше подгружается само, когда кнопка показывается на экране
  const ioM = new IntersectionObserver((es) => { if (es[0].isIntersecting && !more.hidden && grid.isConnected) { lim += 96; draw(); } }, {rootMargin: '600px'}); ioM.observe(more);
  const open = (id) => {
    const k = cur.findIndex((x) => x.id === id), x = k >= 0 ? cur[k] : I.find((y) => y.id === id); if (!x) return;
    const w = W[x.w];
    dlg.innerHTML = `<div class="dlg-in">
      <div class="dlg-img">${illImg(x, false)}</div>
      <div class="dlg-meta">
        <p class="dlg-cap">${x.c ? esc(x.c) : '<span class="mute">Подпись не распознана</span>'}</p>${x.ru && !EN ? `<p class="dlg-ru">${esc(x.ru)}</p>` : ''}
        <dl>
          <dt>Книга</dt><dd><a href="#book-${toH(x.w)}">${esc(w ? w.author : x.w)}</a>${w ? `, ${w.year}` : ''}</dd>
          <dt>Тип</dt><dd>${KIND[x.k] || x.k}${x.r || x.rx ? ', альбомная вклейка (повёрнута)' : ''}</dd>
          ${x.g.length ? `<dt>Народы</dt><dd>${x.g.filter((g) => G[g]).map((g) => `<a href="#people-${toH(g)}">${esc(G[g].name)}</a>`).join(', ')}</dd>` : ''}
          <dt>Регион</dt><dd data-noi18n>${EN ? RG_EN[rgOf(x)] || RG[rgOf(x)] : RG[rgOf(x)]}${x.rb === 'cap' ? `${EN ? ' (from the caption' : ' — по подписи'}${x.pl.length ? ': ' + esc(x.pl.map((n) => EN ? (window.I18N_EN || {})[n] || n : n).join(', ')) : ''}${EN ? ')' : ''}` : x.rb === 'par' ? (EN ? ' (from the adjacent paragraph)' : ' — по соседнему абзацу') : ''}</dd>
          ${x.f ? `<dt>В книге</dt><dd>к странице ${esc(x.f)}</dd>` : ''}
        </dl>
        <p class="dlg-links">${x.p ? `<a href="#book-${toH(x.w)}-p${esc(x.p)}">Текст рядом с иллюстрацией</a>` : ''}<a href="${iaPage(x)}" target="_blank" rel="noopener">${x.src === 'pg' ? 'Издание в Project Gutenberg' : 'Страница скана в Internet Archive'}</a></p>
        <p class="small mute">Изображение из книги, перешедшей в общественное достояние; ${x.src === 'pg' ? 'электронное издание — Project Gutenberg' : 'скан — Internet Archive'}.</p>
      </div>
      <div class="dlg-nav">${k >= 0 ? `<button type="button" data-d="-1" aria-label="Предыдущая" ${k ? '' : 'disabled'}>←</button><span class="small mute">${fmt(k + 1)} из ${fmt(cur.length)}</span><button type="button" data-d="1" aria-label="Следующая" ${k < cur.length - 1 ? '' : 'disabled'}>→</button>` : ''}<button type="button" class="x" aria-label="Закрыть">Закрыть</button></div>
    </div>`;
    dlg.querySelectorAll('[data-d]').forEach((b) => b.addEventListener('click', () => open(cur[k + +b.dataset.d].id)));
    dlg.querySelector('.x').addEventListener('click', () => dlg.close());
    history.replaceState(null, '', '#illustrations?i=' + encodeURIComponent(x.id));
    if (!dlg.open) dlg.showModal();
  };
  dlg.addEventListener('close', () => history.replaceState(null, '', '#illustrations'));
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { const b = dlg.querySelector(`[data-d="${e.key === 'ArrowRight' ? 1 : -1}"]`); if (b && !b.disabled) b.click(); } });
  grid.addEventListener('click', (e) => { const a = e.target.closest('a[data-i]'); if (!a || e.metaKey || e.ctrlKey) return; e.preventDefault(); open(a.dataset.i); });
  draw();
  const m = location.hash.match(/[?&]i=([^&]+)/); if (m) open(decodeURIComponent(m[1]));
}

// ---------------- атлас ----------------
// ---------- Библиотека: вкладки «Травелоги · Статьи проекта · Исследования по теме» ----------
// Три собрания в одном разделе (решение 04.12.2026): у каждой вкладки свои фильтры и адрес; запрос в поиске переносится между вкладками,
// а у названий вкладок показано, сколько найдено в каждой.
const SK_TR = {а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'i', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f',
  х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'iu', я: 'ia', ә: 'a', ғ: 'g', қ: 'q', ң: 'n', ө: 'o', ұ: 'u', ү: 'u', һ: 'h', і: 'i'};
// «скелет» строки для поиска: регистр, диакритика, кириллица↔латиница («Соммье» = «Sommier»)
const SK = (s) => String(s || '').toLowerCase().replace(/ь(?=[еёюяио])/g, 'i').replace(/[а-яёәғқңөұүһі]/g, (c) => SK_TR[c] ?? c).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ł/g, 'l')
  .replace(/shch|sch/g, 's').replace(/kh|ch|sh|zh|ts|tz/g, (m) => ({kh: 'h', ch: 'c', sh: 's', zh: 'z', ts: 'c', tz: 'c'}[m])).replace(/[yj]/g, 'i').replace(/w/g, 'v')
  .replace(/(.)\1+/g, '$1').replace(/[^a-z0-9]+/g, ' ').trim();
window.SK = SK;
const skHas = (hay, q) => { const h = ' ' + SK(hay); return SK(q).split(' ').filter(Boolean).every((w) => h.includes(' ' + w) || (w.length > 3 && h.includes(w))); };
const LIBT = [['src', 'library', 'Травелоги', 'Travelogues'], ['proj', 'library/project', 'Статьи проекта', 'Project publications'], ['studies', 'library/studies', 'Исследования по теме', 'Research on the topic']];
let LIBD = null;
const libData = () => (LIBD ||= Promise.all([get('works.json'), get('publications.json').catch(() => []), get('research.json').catch(() => ({items: []}))]));
const LIBM = {
  src: (w, q) => { const b = w.bib || {}; return skHas([w.label, w.author, w.role, w.nationality, w.title, w.place, w.publisher, b.journal, b.contrib, b.series].filter(Boolean).join(' '), q); },
  proj: (p, q) => skHas([p.authors, p.title, p.title_en, p.venue, p.cite, p.doi].filter(Boolean).join(' '), q),
  studies: (r, q) => skHas([r.title, r.title_alt, (r.authors || []).join(' '), r.venue, r.book, r.doi, (r.abstracts || []).map((a) => a.t).join(' ')].filter(Boolean).join(' '), q),
};
function libTabs(active, q) {
  return `<nav class="lib-tabs" aria-label="${EN ? 'Parts of the library' : 'Разделы библиотеки'}">${LIBT.map(([k, h, ru, en]) => `<a href="#${h}${q ? '?q=' + encodeURIComponent(q) : ''}" data-lt="${k}"${k === active ? ' class="on" aria-current="page"' : ''}>${EN ? en : ru}<small data-ltc="${k}"></small></a>`).join('')}</nav>`;
}
let libTabsT;
function libTabsUpdate(q) {
  clearTimeout(libTabsT);
  libTabsT = setTimeout(async () => {
    const [W, P, R] = await libData(); q = String(q || '').trim();
    const all = {src: W, proj: P, studies: R.items || []};
    for (const [k, h] of LIBT) {
      const n = q ? all[k].filter((x) => LIBM[k](x, q)).length : all[k].length;
      document.querySelectorAll(`[data-ltc="${k}"]`).forEach((el) => { el.textContent = q ? (EN ? `found ${n}` : `найдено ${n}`) : String(n); el.classList.toggle('zero', !!q && !n); });
      document.querySelectorAll(`[data-lt="${k}"]`).forEach((a) => { a.href = '#' + h + (q ? '?q=' + encodeURIComponent(q) : ''); });
    }
  }, 120);
}
window.LibTabs = {html: libTabs, update: libTabsUpdate};

// ---------- исследования по теме: assets/studies.js ----------
const studiesLoad = async () => { if (!window.Studies) await new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'assets/studies.js?v=102'; s.onload = res; s.onerror = rej; document.head.appendChild(s); }); };
const studiesCtx = () => ({get, esc, toH, fmt, EN, crumbs, reportLinks, SITE_URL, tabs: libTabs, tabsUpdate: libTabsUpdate, nm: (x) => (EN && window.I18N && I18N.tr ? (I18N.tr(String(x ?? '')) || x) : x)});
async function studies(h) { await studiesLoad(); await window.Studies.page(V, studiesCtx(), new URLSearchParams(h.split('?')[1] || '')); }
const studiesBlock = (el, sel) => { studiesLoad().then(() => window.Studies.block(el, studiesCtx(), sel)).catch(() => {}); };
window.studiesBlock = studiesBlock;  // статьи проекта в панели места атласа (atlas2.js)
async function research(page) {
  if (!window.Research) await new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'assets/research.js?v=107'; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  await window.Research[page](V, {get, esc, toH, fmt, PER, NAT, EN, cites, citeDialog, reportLinks, SITE_URL, pad5, project});
}
// смысловой слой: поиск по смыслу, похожие фрагменты, карта мотивов (assets/semantic.js, data/semantic/)
const semLoad = async () => { if (!window.Semantic) await new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'assets/semantic.js?v=2'; s.onload = res; s.onerror = rej; document.head.appendChild(s); }); };
window.semLoad = semLoad;
const semCtx = () => ({get, esc, toH, fmt, PER, NAT, EN, citeDialog, crumbs, pad5, SITE_URL});
window.semCtx = semCtx;
async function semantic(kind, h) { await semLoad(); if (kind === 'motifs') await window.Semantic.motifs(V, semCtx()); else await window.Semantic.page(V, semCtx(), h); }
async function concordance() {
  if (!window.Concordance) await new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'assets/concordance.js?v=108'; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  await window.Concordance.render(V, {get, esc, toH, fmt, PER, NAT, EN, citeDialog, pageRef, SITE_URL, pad5});
}
async function atlas2() {
  await new Promise((res, rej) => { if (window.Atlas2) return res(); const s = document.createElement('script'); s.src = 'assets/atlas2.js?v=109'; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  const d = await window.Atlas2.render(V, {get, getRoutes, esc, toH, PER, NAT});
  if (/^#atlas(\?|$)/.test(location.hash)) atlasDestroy = d; else d();
}
async function atlas() {
  const [works, routes, places, geo, groups, bookgeo] = await Promise.all([get('works.json'), getRoutes(), get('places.json'), get('geo.json'), get('groups.json'), get('bookgeo.json')]);
  const W = Object.fromEntries(works.map((w) => [w.id, w])), RT = Object.fromEntries(routes.map((r) => [r.work, r]));
  const ind = groups.filter((g) => g.category === 'indigenous');
  const nMan = routes.filter((r) => r.method === 'manual').length, nDraft = routes.filter((r) => r.method === 'draft').length;
  const st = {period: '', nat: '', stay: '', year: 1930, manual: true, places: true, areas: true, work: '', group: ''};
  const opt = (arr) => arr.map(([v, t]) => `<option value="${esc(v)}">${esc(t)}</option>`).join('');
  const P = window.SibMap.PERC;
  V.innerHTML = `<section class="band"><div class="wrap">
    <h1>Атлас путешествий</h1>
    <p class="lede" data-noi18n>${EN ? `Lines show routes reconstructed automatically from the texts; for each stop the paragraph is given in which the author reports being there. The match between stops and paragraphs was checked automatically; expert review of the routes continues. There are ${nMan} routes at present. Line colour shows the period of the journey. Select a book to see its route, its stops with links to paragraphs, and all the places it mentions.` : `Линиями показаны маршруты, восстановленные по текстам автоматически; для каждой остановки указан абзац, где автор сообщает о пребывании в этом месте. Соответствие остановок абзацам проверено автоматически, экспертная проверка маршрутов продолжается. Сейчас их ${nMan}. Цвет линии обозначает период поездки. Если выбрать книгу, на карте появятся её маршрут, остановки со ссылками на абзацы и все упомянутые в ней места.`}</p>
    <div class="ctl">
      <label>Книга <select id="fWork"><option value="">все</option>${opt(works.slice().sort((a, b) => a.year - b.year).map((w) => [w.id, w.label + (RT[w.id] ? (RT[w.id].method === 'manual' ? ' (маршрут)' : ' (черновик маршрута)') : '')]))}</select></label>
      <label>Период <select id="fPer"><option value="">все</option>${opt(Object.entries(PER))}</select></label>
      <label>Страна автора <select id="fNat"><option value="">все</option>${opt([...new Set(works.map((w) => w.nat))].map((n) => [n, NAT[n] || n]))}</select></label>
      <label>Тип поездки <select id="fStay"><option value="">все</option>${opt([...new Set(works.map((w) => w.stay))].map((x) => [x, works.find((w) => w.stay === x).stay_ru]))}</select></label>
      <label>Народ <select id="fGr"><option value="">—</option>${opt(ind.map((g) => [g.id, g.name]))}</select></label>
    </div>
    <div class="ctl"><div class="yr"><label for="fYr">Поездки до</label><input type="range" id="fYr" min="1800" max="1930" step="1" value="1930"><output id="oYr">1930</output></div>
      <button id="tMan" class="on">маршруты</button><button id="tPl" class="on">места</button><button id="tAr" class="on">ареалы</button></div>
    <div class="mapbox big" id="atlasMap"></div>
    <div class="legend2">${Object.entries(PER).map(([k, v]) => `<span><i class="sw" style="background:${P[k]}"></i>${v}</span>`).join('')}<span><i class="dc"></i>остановка черновика</span><span><i class="bc"></i>место, упомянутое в книге</span></div>
    <div class="side" style="margin-top:26px"><div id="aInfo"><p class="mute">Нажмите на маршрут или выберите книгу.</p></div><div id="aPlace"><p class="mute">Нажмите на место или ареал.</p></div></div>
  </div></section>`;
  const el = document.getElementById('atlasMap');
  const filt = (w) => (!st.period || w.period === st.period) && (!st.nat || w.nat === st.nat) && (!st.stay || w.stay === st.stay) && (st.year >= 1930 || (w.j0 || w.year) <= st.year);
  const gr = () => ind.find((g) => g.id === st.group);
  const draw = mapIn(el, () => ({geo, routes, places, works, bookgeo, areas: st.areas ? ind : null, areaGeo: AGEO, showAreas: st.areas, showManual: st.manual, showPlaces: st.places && !st.work, filter: filt,
    focusWork: st.work, focusGroup: st.group,
    placeValue: st.group ? ((p) => (p.groups.find((x) => x[0] === gr().name) || [0, 0])[1]) : null,
    onWork: (w) => { st.work = w; document.getElementById('fWork').value = w; draw(); info(); },
    onGroup: (g) => { st.group = g; document.getElementById('fGr').value = g; draw(); info(); },
    onPlace: (p) => placeInfo(p)}));
  const para = (w, pid) => pid ? ` <a href="#book-${toH(w)}-p${esc(pid.split('_p')[1])}">абзац ${esc(String(+pid.split('_p')[1]))}</a>` : '';
  function info() {
    const box = document.getElementById('aInfo'); let h = '';
    if (st.work) {
      const w = W[st.work], r = RT[st.work];
      const badge = !r ? '<span class="status">маршрут не определён</span>' : r.method === 'draft' ? '<span class="status draft">черновик маршрута</span>' : '';
      h += `<h3><a href="#book-${toH(w.id)}">${esc(w.label)}</a></h3><p class="small mute">${esc(w.author)} · ${esc(w.nat_ru)} · ${esc(w.stay_ru)} · поездка ${w.j0 ? yr(w.j0) : '?'}${w.j1 && w.j1 !== w.j0 ? '–' + yr(w.j1) : ''}</p>${badge ? `<p>${badge}</p>` : ''}`;
      if (r && r.summary) h += `<p class="small">${esc(r.summary)}</p>`;
      if (r && r.method === 'manual') h += `<ol class="small">${r.stops.map((s) => `<li>${esc(s[1])}${(String(s[8]).startsWith('estimate') || String(s[8]).endsWith('_ctx')) ? ` <span class="mute" title="${s[8] === 'estimate_manual' ? 'Координаты оценены по историческим картам и ходу маршрута; требуют проверки' : 'Координаты приблизительные'}">≈</span>` : s[2] == null ? ' <span class="mute">· нет на карте: координаты не установлены</span>' : ''}${s[5] === 'not_found_in_text' ? ' <span class="mute">— в тексте не найдено</span>' : para(w.id, s[4])}</li>`).join('')}</ol>${r.stops.some((s) => String(s[8]).startsWith('estimate') || String(s[8]).endsWith('_ctx')) ? '<p class="small mute">≈ — координаты места приблизительные: пункт не найден однозначно ни в GeoNames, ни в Wikidata.</p>' : ''}`;
      else if (r) h += `<p class="small">Черновик маршрута составлен автоматически: в него включены места, о посещении которых пишет автор («мы прибыли в…», «we left…»); порядок остановок предварительный. Номера на карте соответствуют номерам в списке; пунктирным кружком отмечены места, посещение которых упомянуто в тексте лишь однажды.</p><ol class="small">${r.stops.map((s) => `<li>${esc(s[1])}${para(w.id, s[4])}${s[5] === 'higher' ? '' : ' <span class="mute">· одно свидетельство</span>'}</li>`).join('')}</ol>`;
      else h += `<p class="small">Автоматический поиск не выявил в книге мест, о посещении которых пишет автор; возможно, это обзорное сочинение, компиляция или текст с некачественным распознаванием. На карте показаны все места, упомянутые в книге.</p>`;
    }
    if (st.group) { const g = gr(); h += `<h3 style="margin-top:18px"><a href="#people-${toH(g.id)}">${esc(g.name)}</a></h3><p class="small mute">Кругами отмечены места, упомянутые в одних абзацах с этим народом.</p>`; }
    box.innerHTML = h || '<p class="mute">Нажмите на маршрут или выберите книгу.</p>';
  }
  function placeInfo(p) {
    document.getElementById('aPlace').innerHTML = `<h3>${esc(p.name)}</h3><p class="small mute">${p.mentions} упоминаний в ${p.works} книгах · координаты: ${esc(p.coord)}</p>
      <h3 style="font-size:16px">Чаще всего упоминают</h3>${bars(p.top_works.map(([w, n]) => [W[w] ? W[w].label : w, n, '#book-' + toH(w)]))}
      ${p.groups.length ? `<h3 style="font-size:16px;margin-top:14px">Народы в тех же абзацах</h3>${bars(p.groups)}` : ''}`;
  }
  const bind = (id, k) => document.getElementById(id).addEventListener('change', (e) => { st[k] = e.target.value; draw(); info(); });
  bind('fPer', 'period'); bind('fNat', 'nat'); bind('fStay', 'stay'); bind('fWork', 'work'); bind('fGr', 'group');
  const yrI = document.getElementById('fYr'); yrI.addEventListener('input', () => { st.year = +yrI.value; document.getElementById('oYr').textContent = yrI.value; draw(); });
  [['tMan', 'manual'], ['tPl', 'places'], ['tAr', 'areas']].forEach(([id, k]) => document.getElementById(id).addEventListener('click', (e) => { st[k] = !st[k]; e.target.classList.toggle('on', st[k]); draw(); }));
  const q = new URLSearchParams(location.hash.split('?')[1] || ''); if (q.get('work') && W[q.get('work')]) { st.work = q.get('work'); document.getElementById('fWork').value = st.work; draw(); info(); }
}

// ---------------- народы ----------------
async function peoples() {
  const groups = await get('groups.json');
  const sec = (cat) => groups.filter((g) => g.category === cat);
  const card = (g) => `<a class="card" href="#people-${toH(g.id)}"><div class="t">${esc(g.name)}</div><div class="s">${fmt(g.mentions)} упоминаний · ${g.works} книг</div>${spark(g.series)}</a>`;
  V.innerHTML = `<section class="band"><div class="wrap"><h1>Народы и группы</h1>
    <p>Этнонимы источников («Ostiak», «Tartar», «Kirghiz») приводятся в авторском написании и соотнесены с современными названиями народов; спорные отождествления отмечены особо. Диаграмма на карточке показывает частоту упоминаний народа по десятилетиям поездок (на миллион слов о Сибири). Рубрики, по которым сгруппированы народы, носят рабочий характер и воспроизводят взгляд источников из имперского центра; их обоснование и принятые границы Сибири изложены на странице <a href="#scope">«Границы и категории»</a>.</p>
    ${window.CATS.order.filter((c) => sec(c).length).map((c) => `<h2 class="cap" style="margin-top:28px">${CAT[c]}</h2><div class="cards">${sec(c).map(card).join('')}</div>`).join('')}
  </div></section>`;
}
// подборки поиска по смыслу (data/semantic/topics.json), связанные с народом
const TOPG = {sakha: ['yakut_hospitality'], buryat: ['lamas', 'cossacks_buryat', 'yurt'], mongol: ['lamas', 'yurt'], kazakh_kirghiz: ['islam_kazakh', 'kumis', 'women_kalym', 'yurt'],
  khanty: ['famine_ostyak', 'fishing_ob', 'bear_cult'], evenki_even: ['tungus_taiga', 'reindeer'], chukchi: ['chukchi_whalers'], itelmen_kamchadal: ['dogsled'], nivkh: ['sakhalin', 'bear_cult'],
  ainu: ['bear_cult'], pole: ['polish_exiles'], political_exiles: ['polish_exiles', 'convicts'], exiles: ['convicts', 'sakhalin'], old_believer: ['old_believers'], jew: ['jews'],
  siberian_tatar: ['tatar_merchants'], chinese: ['chinese_amur', 'tea_kiakhta'], korean: ['koreans'], japanese: ['koreans'], cossack: ['cossacks_buryat'], pereselentsy: ['settlers'],
  russian: ['intermarriage', 'settlers', 'officials_abuse'], natives_generic: ['yasak', 'russification', 'smallpox', 'missionaries', 'fur_vodka', 'noble_savage', 'indians_compare'], nenets: ['reindeer'], samoyedic: ['reindeer']};
async function peopleSem(g) {
  const el = document.getElementById('pSem'); if (!el) return;
  const [M, TP] = await Promise.all([fetch('data/semantic/motifs.json').then((r) => r.json()), fetch('data/semantic/topics.json').then((r) => r.json()).then((d) => d.topics)]).catch(() => [null, []]);
  if (!M || !el.isConnected) return;
  const P = M.peoples[g.id], T2 = (TOPG[g.id] || []).map((k) => TP.find((t) => t.id === k)).filter(Boolean);
  if (!P && !T2.length) return;
  const top = P ? M.clusters.map((c) => [c, P.c[c.id] / P.n / (c.n / M.n)]).filter(([c, l]) => l >= 1.5 && P.c[c.id] >= 10).sort((a, b) => b[1] - a[1]).slice(0, 3) : [];
  el.innerHTML = `<div class="p-sem"><h3>${EN ? 'Search by meaning' : 'Поиск по смыслу'}</h3>
    ${P ? `<p class="small">${EN ? 'Most characteristic motifs' : 'Чаще всего о народе пишут в мотивах'}: ${top.map(([c, l]) => `<a href="#analytics/motifs?c=${c.id}&g=${esc(g.id)}">${esc(EN ? c.en : c.ru)}</a> <span class="mute">×${fmt(l, 1)}</span>`).join(', ')}. <a href="#analytics/motifs?g=${esc(g.id)}">${EN ? 'All motifs on the map' : 'Все мотивы на карте'} →</a></p>` : ''}
    ${T2.length ? `<p class="small">${EN ? 'Ready-made collections in all languages' : 'Подборки на всех языках корпуса'}: ${T2.map((t) => `<a href="#concordance/meaning?t=${t.id}">${esc(EN ? t.en : t.ru)}</a>`).join(' · ')}</p>` : ''}</div>`;
}
async function people(id) {
  const [groups, works, places, geo, VF] = await Promise.all([get('groups.json'), get('works.json'), get('places.json'), get('geo.json'), getV()]);
  const g = groups.find((x) => x.id === id); if (!g) return peoples();
  const SA = !!(VF.sample_annotation && VF.sample_annotation.verified), okQ = new Set(VF.group_quotes_by_group || VF.group_quotes || []), byG = !!VF.group_quotes_by_group;
  const quotes = (g.quotes || []).filter((q) => okQ.has(byG ? g.id + '|' + q.pid : q.pid));  // только цитаты, найденные в тексте книги, где народ назван в показанном фрагменте  // только цитаты, найденные в тексте книги
  const W = Object.fromEntries(works.map((w) => [w.id, w]));
  const langs = ['en', 'fr', 'de'].filter((l) => (g.collocations[l] || []).length);
  V.innerHTML = `<section class="band"><div class="wrap">
    ${crumbs([['Народы и группы', '#peoples'], [EN ? g.name_en : g.name]], 'people-' + toH(id))}
    <h1${EN ? ' data-noi18n' : ''}>${esc(EN ? (g.name_en || g.name).replace(/^./, (c) => c.toUpperCase()) : g.name)}</h1>
    <p class="mute">${EN ? '' : esc(g.name_en) + ' · '}${g.family ? esc(g.family) + ' · ' : ''}${CAT[g.category] || ''} · ${EN ? `${fmt(g.mentions)} mention${g.mentions === 1 ? '' : 's'} in Siberia, ${fmt(g.works)} book${g.works === 1 ? '' : 's'}` : `${pl(g.mentions, ['упоминание', 'упоминания', 'упоминаний'])} в Сибири, ${pl(g.works, ['книга', 'книги', 'книг'])}`}</p>
    ${g.note && EN ? `<p class="small">${esc(g.note)}</p>` : ''}
    ${GCAUT[id] ? `<p class="caution" data-noi18n>${esc(EN ? GCAUT[id][1] : GCAUT[id][0])}</p>` : ''}
    <div class="chips">${g.forms.map((f) => `<span class="chip">${esc(f)}</span>`).join('')}</div>
    <div class="side" style="margin-top:20px">
      <div><p><a class="btnlike" href="#concordance?g=${esc(g.id)}">${EN ? 'All contexts in the concordance' : 'Все контексты в конкордансе'} (${fmt(g.mentions)}) →</a></p><div id="pSem" data-noi18n></div><div class="mapbox" id="pMap"></div><p class="small mute" data-noi18n>${(() => { const f = ((AGEO && AGEO.features) || []).find((x) => x.properties.groups.includes(g.id)); return EN ? (f ? `Red shading shows the area as drawn on the Ethnographic Map of Asiatic Russia (1914), where this people is labelled <i>${esc(f.properties.term_lat)}</i> (“${esc(f.properties.term_en)}”)` : 'The area of this people on the Ethnographic Map of Asiatic Russia (1914) has not yet been digitised') + (places.some((p) => p.groups.some((x) => x[0] === g.name)) ? '; circles mark places named in the same paragraphs as this people' : '') + '. Lines are the routes of the books that mention it; colour shows the period of the journey. <a href="#atlas?g=' + esc(g.id) + '">Open in the atlas →</a>' : (f ? `Красным показан ареал по «Этнографической карте Азиатской России» (1914), где народ назван «${esc(f.properties.term)}»` : 'Ареал этого народа с «Этнографической карты Азиатской России» (1914) пока не оцифрован') + (places.some((p) => p.groups.some((x) => x[0] === g.name)) ? '; кругами отмечены места, упомянутые в одних абзацах с этим народом' : '') + '. Линии — маршруты книг, где он назван, цвет — период поездки. <a href="#atlas?g=' + esc(g.id) + '">Открыть в атласе →</a>'; })()}</p></div>
      <div><h3>Упоминания во времени</h3><div class="chart" id="pSeries"></div><p class="small mute">Частота на миллион слов о Сибири по десятилетиям поездок; над столбцами — та же частота, число упоминаний — во всплывающей подсказке.</p></div>
    </div>
    <div class="cols" style="margin-top:20px">
      <div><h3>Кто описывал чаще всего</h3><p class="small mute">Упоминаний на 10 тыс. слов о Сибири в книге (книги, где о Сибири больше 5 тыс. слов).</p>${bars(g.authors.map(([w, n, p]) => [W[w] ? W[w].label : w, p, '#book-' + toH(w)]), {d: 1})}</div>
      <div><h3>Коллокации</h3>${langs.length ? `<div class="ctl">${langs.map((l, i) => `<button data-l="${l}" class="${i ? '' : 'on'}">${l}</button>`).join('')}</div><div id="pCol"></div><p class="small mute">Окно ±5 слов, мера logDice; показаны только значимые сочетания (p &lt; 0,001). По ссылке — пример употребления в тексте.</p>` : '<p class="mute">Упоминаний недостаточно для выявления значимых коллокаций.</p>'}</div>
      <div><h3>Дискурсы в абзацах о народе</h3>${g.discourses.length ? bars(g.discourses.filter((d) => d[1] > 0).map((d) => [d[0], d[1]]), {d: 1, unit: '%'}) + '<p class="small mute">Доля абзацев о народе, в которых встречаются слова-маркеры дискурса (поиск по правилам).</p>' : '<p class="mute">Данных недостаточно.</p>'}</div>
    </div>
    ${quotes.length ? `<h2 style="margin-top:28px">${SA ? 'Оценки в источниках: примеры из размеченной выборки' : 'Фрагменты из источников'}</h2><p class="small mute" data-noi18n>${EN ? 'Quotations reflect the views of their time; names are spelled as in the source. Text produced by OCR may contain errors.' : 'Цитаты отражают представления своего времени; названия даны в написании источника. В распознанном тексте возможны ошибки.'}</p>${quotes.map((q) => `<div class="quote" lang="${esc((W[q.pid.split('_p')[0]] || {}).lang || 'en')}">${esc(q.text)}<div class="m">${esc(q.work)}${SA ? ` · оценка: <span class="${q.pol === 'отрицательная' ? 'neg' : q.pol === 'положительная' ? 'pos' : ''}">${esc(q.pol)}</span>${q.stereotype ? ' · ' + esc(q.stereotype) : ''}` : ''} · <a href="#book-${toH(q.pid.split('_p')[0])}-p${esc(q.pid.split('_p')[1])}">абзац</a></div></div>`).join('')}` : ''}
  </div></section>`;
  peopleSem(g);
  const val = (p) => (p.groups.find((x) => x[0] === g.name) || [0, 0])[1];
  const gf = ((AGEO && AGEO.features) || []).filter((f) => f.properties.groups.includes(g.id));
  const flat = (c) => (typeof c[0] === 'number' ? [c] : c.flatMap(flat));
  const ext = gf.length ? (() => { const P = gf.flatMap((f) => flat(f.geometry.coordinates)), lo = P.map((p) => p[0]), la = P.map((p) => p[1]); return {type: 'MultiPoint', coordinates: [[Math.min(...lo) - 6, Math.min(...la) - 4], [Math.max(...lo) + 6, Math.max(...la) + 4]]}; })()
    : g.areas.length ? {type: 'MultiPoint', coordinates: g.areas.flatMap((a) => [[a[0] - a[2] - 8, a[1] - a[3] - 5], [a[0] + a[2] + 8, a[1] + a[3] + 5]])} : null;
  studiesBlock(V.querySelector('section.band .wrap'), {group: g.id});
  peopleMap(g, {geo, places, works, val, ext, gf});
  seriesChart(document.getElementById('pSeries'), g.series);
  const col = (l) => { const el = document.getElementById('pCol'); if (!el) return; const rows = g.collocations[l] || []; el.innerHTML = `<table><thead><tr><th>Слово</th><th class="n">Частота</th><th class="n">logDice</th><th>Пример</th></tr></thead><tbody>${rows.map((r) => `<tr><td>${esc(r[0])}</td><td class="n">${r[1]}</td><td class="n">${fmt(r[2], 2)}</td><td><a href="#book-${toH(r[3].split('_p')[0])}-p${esc(r[3].split('_p')[1])}">${esc(r[3].split('_p')[0])}</a></td></tr>`).join('')}</tbody></table>`; };
  if (langs.length) { col(langs[0]); V.querySelectorAll('[data-l]').forEach((b) => b.addEventListener('click', () => { V.querySelectorAll('[data-l]').forEach((x) => x.classList.toggle('on', x === b)); col(b.dataset.l); })); }
}
// карта народа: та же рельефная подложка, что в атласе (Atlas2.preview): ареал 1914 г., места, маршруты книг, где народ описан; без WebGL — схема (SibMap)
async function peopleMap(g, {geo, places, works, val, ext, gf}) {
  const el = document.getElementById('pMap'); if (!el) return;
  const flatMap = () => { if (el.isConnected) mapIn(el, () => ({geo, places, areas: [g], areaGeo: AGEO, focusGroup: g.id, placeValue: val, placeMax: 16, nLabels: 6, extent: ext, labels: true})); };
  const gl = (() => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch (e) { return false; } })(); if (!gl) return flatMap();
  try {
    if (!window.Atlas2) await new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'assets/atlas2.js?v=109'; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
    const by = Object.fromEntries(g.by_work || []), routes = (await getRoutes()).filter((r) => by[r.work]);
    if (!el.isConnected) return;
    const P = places.map((p) => [p, val(p)]).filter(([p, n]) => n > 0 && (p.sib || ['kazakh_steppe', 'mongolia', 'manchuria', 'urals'].includes(p.region)));
    let b = null;
    if (ext) { const c = ext.coordinates; b = [[Math.min(...c.map((x) => x[0])), Math.min(...c.map((x) => x[1]))], [Math.max(...c.map((x) => x[0])), Math.min(77, Math.max(...c.map((x) => x[1])))]]; }
    if (!b || b[1][0] - b[0][0] > 150) b = [[56, 44], [170, 72]];
    el.classList.add('pv');
    const d = await window.Atlas2.preview(el, {routes, works, ind: [g], areaGeo: AGEO, bounds: b, places: P, nLabels: 9,
      onWork: (w) => { location.hash = 'book-' + toH(w); }, onPlace: (id) => { location.hash = 'atlas?pl=' + id; }});
    if (el.isConnected) atlasDestroy = d.destroy; else d.destroy();
  } catch (e) { el.classList.remove('pv'); el.innerHTML = ''; flatMap(); }
}
function seriesChart(el, s) {
  const draw = () => {
    const w = el.clientWidth || 500, h = 240, m = {l: 40, r: 8, t: 18, b: 26};
    const x = d3.scaleBand().domain(s.map((d) => d[0])).range([m.l, w - m.r]).padding(.18);
    const y = d3.scaleLinear().domain([0, d3.max(s, (d) => d[2]) || 1]).nice().range([h - m.b, m.t]);
    el.innerHTML = `<svg viewBox="0 0 ${w} ${h}" height="${h}" role="img" aria-label="Упоминания по десятилетиям, на 1 млн слов: ${s.filter((d) => d[1]).map((d) => `${d[0]}-е — ${fmt(d[2], 0)} (${d[1]} упом.)`).join('; ')}"><text x="${m.l - 6}" y="10" text-anchor="end" font-size="11" fill="var(--mute)">на 1 млн</text>
      ${y.ticks(4).map((t) => `<line x1="${m.l}" x2="${w - m.r}" y1="${y(t)}" y2="${y(t)}" stroke="var(--line)"/><text x="${m.l - 6}" y="${y(t) + 4}" text-anchor="end" class="axis" font-size="12" fill="var(--mute)">${fmt(t)}</text>`).join('')}
      ${s.map((d) => `<rect x="${x(d[0])}" y="${y(d[2])}" width="${x.bandwidth()}" height="${y(0) - y(d[2])}" fill="var(--acc2)" rx="2"><title>${d[0]}-е: ${fmt(d[2], 1)} на млн слов (${d[1]} упоминаний)</title></rect>${w > 420 && d[1] ? `<text x="${x(d[0]) + x.bandwidth() / 2}" y="${y(d[2]) - 4}" text-anchor="middle" font-size="11" fill="var(--mute)">${fmt(d[2], 0)}</text>` : ''}`).join('')}
      ${s.map((d, i) => (w > 420 || i % 2 === 0) ? `<text x="${x(d[0]) + x.bandwidth() / 2}" y="${h - 8}" text-anchor="middle" font-size="12" fill="var(--mute)">${w > 420 ? d[0] : String(d[0]).slice(2)}</text>` : '').join('')}</svg>`;
  };
  draw(); const ro = new ResizeObserver(draw); ro.observe(el);
}

// ---------------- библиотека и чтение ----------------
// ---------- библиотека, страница книги, читалка: assets/library.js ----------
const libLoad = async () => {
  if (window.Lib) return;
  if (!window.LibInit) await new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'assets/library.js?v=117'; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  window.Lib = window.LibInit({V, get, esc, toH, fmt, yr, PER, NAT, EN, C, getRoutes, inBox, ruOf, femRu, NAT_RU, ROLE_RU, crumbs, citeDialog, reportLinks, SITE_URL, pad5, setDestroy: (f) => { atlasDestroy = f; }});
};
async function library() { await libLoad(); return window.Lib.library(); }
// ---------- цитирование, сообщение об ошибке ----------
const SITE_URL = 'https://iter-sibiricum.ru/';
const REPO_ISSUES = 'https://github.com/pavelaleks/iter-sibiricum/issues/new';
const pad5 = (n) => String(n).padStart(5, '0');
// Имя для библиографического описания: w.bib.last / w.bib.first (pipeline/data/bibliography.csv), иначе — разбор w.author.
// ini — инициалы для заголовка ГОСТ («Kotzebue, A. von»); resp — для сведений об ответственности («A. von Kotzebue»).
const PART_RE = /^(von|van|de|du|der|den|la|le|di|da|af|zu|and|of)$/i, TITLE_RE = /^(Earl|Lord|Count|Sir|Baron)$/;
function nameParts(w) {
  const b = (w && w.bib) || {};
  let last = b.last, first = b.first;
  if (!last) { const t = String((w && w.author) || w || '').trim().split(/\s+/); last = t.pop() || ''; first = t.join(' '); }
  const t = String(first || '').split(/\s+/).filter(Boolean);
  if (t.length && TITLE_RE.test(t[0])) return {last, first, ini: first, resp: `${first} ${last}`};   // «Earl of» — титул, а не имя
  const core = t.filter((x) => !PART_RE.test(x)).map((x) => (/\.$/.test(x) ? x : x.split('-').map((y) => y[0] + '.').join('-'))).join(' ');
  const parts = t.filter((x) => PART_RE.test(x)).join(' ');
  return {last, first: first || '', ini: [core, parts].filter(Boolean).join(' '), resp: [core, parts, last].filter(Boolean).join(' ')};
}
// Заглавие по Чикагскому руководству (CMOS 8.159–8.161): прописные в значимых словах и во второй части составных слов;
// после «;» — строчная (прописная — только в начале заглавия и подзаголовка). Только для английских заглавий.
const SMALL = /^(a|an|the|and|but|or|nor|for|so|yet|as|at|by|in|of|off|on|per|to|up|via|from|into|with|than|over|through|across|among|between|during|round|around|along|against|about|after|before|under|upon|within|without|von|van|de|der|du|la|le|di|da|zu|etc\.?)$/i;
const dot = (s) => (/[.?!]$/.test(String(s).trim()) ? String(s).trim() : String(s).trim() + '.');
const capW = (x) => x.replace(/^([("'“‘]?)(\p{Ll})/u, (m, q, c) => q + c.toUpperCase());
const headline = (t, lang) => (lang !== 'en' ? t : t.split(/(\s+)/).map((x, i, A) => {
  if (!x.trim()) return x; const prev = A.slice(0, i).join('').trim(); const start = !prev || /[:—]$/.test(prev);
  if (!start && SMALL.test(x)) return x.toLowerCase();
  if (!start && /;$/.test(prev)) return x;   // после «;» — как в оригинале
  return x.split('-').map((y, j) => (j && SMALL.test(y) ? y : capW(y))).join('-');
}).join(''));
// Место и издательство: «London ; New York : Harper & Brothers»; при равном числе мест и издателей — попарно.
function imprint(b, sepPlace, sepPub) {
  const P = String(b.place || '').split(' ; ').filter(Boolean), Q = String(b.publisher || '').split(' ; ').filter(Boolean);
  if (Q.length > 1 && Q.length === P.length) return P.map((x, i) => x + sepPub + Q[i]).join(sepPlace);
  return [P.join(sepPlace), Q.join(sepPlace)].filter(Boolean).join(sepPub);
}
const iaOf = (w) => (w.sources || []).filter((u) => /archive\.org\/details\//.test(u));
// страница скана для абзаца (data/pages/<id>.json: s = [[абзац, том, индекс страницы], …], v = идентификаторы Internet Archive).
// Это номер страницы в скане, а не печатная пагинация издания: так он и подписывается в ссылке.
// Для абзаца, склеенного после разрыва страницы (data/books/<id>.json → join), даётся диапазон страниц: «с. 114–115».
// Если для издания страницы скана не сопоставлены (data/books.json → scan: false), возвращается {none: true}.
const PGC = {}, BKC = {};
async function pageRef(wid, n) {
  if (!n) return null;
  const B = await get('books.json').catch(() => ({}));
  if (B[wid] && B[wid].scan === false) return {none: true};
  const P = await (PGC[wid] ||= fetch('data/pages/' + wid + '.json').then((r) => (r.ok ? r.json() : null)).catch(() => null));
  if (!P || !P.s || !P.s.length) return {none: true};
  const at = (k) => { let lo = 0, hi = P.s.length - 1, a = null; while (lo <= hi) { const m = (lo + hi) >> 1; if (P.s[m][0] <= +k) { a = m; lo = m + 1; } else hi = m - 1; } return P.s[a == null ? 0 : a]; };
  const BK = await (BKC[wid] ||= get('books/' + wid + '.json').catch(() => ({})));
  const last = Object.entries(BK.join || {}).filter(([, h]) => +h === +n).reduce((m, [c]) => Math.max(m, +c), +n);
  const x = at(n), y = at(last), same = x[1] === y[1];
  return {ia: P.v[x[1]], vol: P.v.length > 1 ? x[1] + 1 : 0, page: x[2] + 1 + (same && y[2] > x[2] ? '–' + (y[2] + 1) : ''), url: `https://archive.org/details/${encodeURIComponent(P.v[x[1]])}/page/n${x[2]}/mode/1up`};
}
// Ссылки для книги w и абзаца n (pg — страница скана из pageRef). Ключи:
//   'ГОСТ Р 7.0.100', 'Chicago' — первоисточник: печатное издание (тот экземпляр, с которого сделан текст сайта)
//                                 и его электронная копия в Internet Archive или Project Gutenberg (со страницей скана);
//   'site:ГОСТ Р 7.0.100', 'site:Chicago' — электронный текст на этом сайте (с номером абзаца);
//   'BibTeX' — печатное издание с указанием копии и текста на сайте.
// Особые случаи (w.bib, pipeline/data/bibliography.csv): «by a …» в contrib — аноним (имя автора в квадратных скобках);
// «recueillis par / compiled by» — составитель (ГОСТ: описание под заглавием; Chicago: «comp.»); co — второй автор.
const VOLW = {en: 'Vol.', de: 'Bd.', fr: 'T.', pl: 'T.', it: 'Vol.', fi: 'Osa', da: 'Bd.', no: 'Bd.', sv: 'Bd.', cs: 'Sv.'};
function cites(w, n, pg) {
  if (pg && pg.none) pg = null;
  const b = w.bib || {title: w.title || w.label, place: w.place, publisher: w.publisher, ed_year: w.year};
  const N = nameParts(w), url = SITE_URL + '#book-' + toH(w.id) + (n ? '-p' + pad5(n) : ''), d = new Date().toLocaleDateString('ru-RU');
  const t = b.title || w.title || w.label, ia = iaOf(w), vols = ia.length;
  const yrRaw = b.ed_year == null ? '' : String(b.ed_year), yrG = !yrRaw ? '[s. a.]' : /\?$/.test(yrRaw) ? `[${yrRaw}]` : yrRaw, yrC = !yrRaw ? 'n.d.' : /\?$/.test(yrRaw) ? `[${yrRaw}]` : yrRaw;
  const pgUrl = (w.sources || [])[0] && /gutenberg/.test(w.sources[0]) ? w.sources[0] : null;
  const copy = pg ? pg.url : ia[0] || pgUrl || '';
  const copyName = ia.length || pg ? 'Internet Archive' : pgUrl ? 'Project Gutenberg' : '';
  const contrib = b.contrib || '', anon = /^by an?\s/i.test(contrib), comp = /^(recueillis|compiled|collected|zusammengestellt)\b/i.test(contrib);
  const co = b.co ? {last: b.co.split('|')[0], ini: b.co.split('|')[1] || ''} : null;
  const cap = (x) => x.charAt(0).toUpperCase() + x.slice(1);
  // ГОСТ: заголовок и сведения об ответственности
  const headG = comp ? '' : anon ? `[${N.last}, ${dot(N.ini)}] ` : `${N.last}, ${dot(N.ini)} `;
  const respG = comp || anon ? contrib : [[N.resp, co ? `${co.ini} ${co.last}` : ''].filter(Boolean).join(', '), contrib].filter(Boolean).join(' ; ');
  const volsG = b.part ? ` — ${dot(b.part)}` : vols > 1 ? ` — ${VOLW[w.lang] || 'Vol.'} 1–${vols}.` : '';
  const scanG = pg ? `${pg.vol ? 'т. ' + pg.vol + ', ' : ''}с. ${pg.page} по скану` : '';
  const scanC = pg ? `${pg.vol ? 'vol. ' + pg.vol + ', ' : ''}scan ${/–/.test(pg.page) ? 'pp.' : 'p.'} ${pg.page}` : '';
  const bodyG = `${headG}${t} / ${dot(respG)}${b.edition ? ` — ${dot(b.edition)}` : ''} — ${imprint(b, ' ; ', ' : ') || '[S. l.]'}, ${yrG}.${volsG}${b.series ? ` — (${b.series}).` : ''}`;
  // статья в журнале или глава в сборнике: «Заглавие / автор // Журнал. — Год. — Т. 3, № 2. — С. 5–20.»
  const art = b.type === 'article' || b.type === 'chapter';
  const locG = art ? [b.volume ? `${w.lang === 'ru' ? 'Т.' : 'Vol.'} ${b.volume}` : '', b.issue ? `№ ${b.issue}` : ''].filter(Boolean).join(', ') : '';
  const bodyA = art ? `${headG}${t} / ${respG.replace(/\.$/, "")} // ${b.journal}${b.type === 'chapter' && (b.place || b.publisher) ? `. — ${imprint(b, ' ; ', ' : ')}, ${yrG}` : `. — ${yrG}`}.${locG ? ` — ${locG}.` : ''}${b.pages ? ` — ${w.lang === 'ru' ? 'С.' : 'P.'} ${b.pages}.` : ''}` : '';
  const gost = `${art ? bodyA : bodyG} — Текст : непосредственный.`
    + (copy ? ` — То же. — Текст : электронный // ${copyName} : [сайт]. — URL: ${copy} (дата обращения: ${d})${scanG ? '. — ' + cap(scanG) : ''}.` : '');
  // Chicago
  const authC = comp ? `${N.last}, ${N.first}, comp.` : anon ? `[${N.last}, ${N.first}].` : co ? `${N.last}, ${N.first}, and ${co.ini} ${co.last}.` : dot(N.last + (N.first ? ', ' + N.first : ''));
  const contribC = contrib && !comp ? dot(cap(contrib.replace(/ ; /g, '; '))) + ' ' : '';
  const volsC = b.part ? dot(b.part) + ' ' : vols > 1 ? `${vols} vols. ` : '';
  const seriesC = b.series ? dot(b.series.replace(/ ; (vol|Bd|t)\. /, (m, v) => ', ' + (v === 'vol' ? 'vols.' : v + '.') + ' ').replace(/vols\. (\d+)$/, 'vol. $1')) + ' ' : '';
  const bodyC = `${authC} ${dot(headline(t, w.lang))} ${contribC}${b.edition ? dot(b.edition) + ' ' : ''}${volsC}${seriesC}${imprint(b, '; ', ': ') || '[n.p.]'}, ${dot(yrC)}`;
  const bodyCA = art ? `${authC} “${dot(headline(t, w.lang)).replace(/\.$/, '')}.” ${b.type === 'chapter' ? 'In ' : ''}${b.journal}${b.volume ? ' ' + b.volume : ''}${b.issue ? ', no. ' + b.issue : ''}${b.type === 'chapter' ? `, ${b.pages ? b.pages + '. ' : ''}${imprint(b, '; ', ': ') || '[n.p.]'}, ${dot(yrC)}` : ` (${yrC})${b.pages ? ': ' + b.pages : ''}.`}` : '';
  const chicago = `${art ? bodyCA : bodyC}${n && scanC ? ' ' + cap(scanC) + '.' : ''}${copy ? ` ${copyName}. ${copy}.` : ''}`;
  const resEn = 'Iter Sibiricum: European Travelogues of Siberia and Its Peoples, 1800–1930', res = EN ? resEn : 'Iter Sibiricum: европейские травелоги о Сибири и её народах, 1800–1930';
  const siteG = `${art ? bodyA : bodyG} — Текст : электронный // ${res} : [сайт]. — URL: ${url} (дата обращения: ${d})${n ? '. — Абз. ' + n : ''}${scanG ? ` (${scanG})` : ''}.`;
  const siteC = `${art ? bodyCA : bodyC} ${n ? `Para. ${n}${scanC ? ` (${scanC})` : ''}. ` : ''}Digital text in ${resEn}. ${url}.`;
  // BibTeX: частицы (von, de) — в фамилии; том — только номер; при парных местах и издателях — «Издатель (Место)»
  const bx = (v) => String(v).replace(/([&%$#_])/g, '\\$1');
  const parts = String(N.first).split(/\s+/).filter((x) => PART_RE.test(x) && x !== 'of').join(' ');
  const firstB = String(N.first).split(/\s+/).filter((x) => !(PART_RE.test(x) && x !== 'of')).join(' ');
  const lastB = /\s(and|of)\s/i.test(N.last) ? `{${N.last}}` : N.last;   // «Vay de Vaya and Luskod» — одна фамилия, иначе BibTeX увидит двух авторов
  const authB = comp ? '' : [`${parts ? parts + ' ' : ''}${lastB}, ${firstB}`, co ? `${co.last}, ${co.ini}` : ''].filter(Boolean).join(' and ');
  const Pl = String(b.place || '').split(' ; ').filter(Boolean), Pu = String(b.publisher || '').split(' ; ').filter(Boolean);
  const paired = Pu.length > 1 && Pu.length === Pl.length;
  const volNo = (String(b.part || '').match(/^(?:Vol|Bd|T|Th)\.\s*(\d+)/) || [])[1];
  const yB = (yrRaw.match(/\d{4}/) || [])[0];
  const f = [[comp ? 'editor' : 'author', comp ? `${N.last}, ${firstB}` : authB], ['title', t], ['edition', b.edition], ['volume', volNo], ['series', b.series ? b.series.split(' ; ')[0] : ''], ['number', b.series ? (b.series.split(' ; ')[1] || '').replace(/^\S+\.\s*/, '') : ''],
    ['address', paired ? '' : Pl.join(' and ')], ['publisher', paired ? Pu.map((x, i) => `${x} (${Pl[i]})`).join('; ') : Pu.join('; ')], ['year', yB],
    ['note', [contrib && !comp ? contrib : '', b.part && !/^(Vol|Bd|T|Th)\.\s*\d+\.?$/.test(b.part) ? b.part : ''].filter(Boolean).join('. ')]]
    .filter(([, v]) => v).map(([k, v]) => `  ${k.padEnd(9)} = {${bx(v)}},`);
  if (art) f.splice(1, 0, `  ${b.type === 'chapter' ? 'booktitle' : 'journal  '} = {${bx(b.journal || '')}},`, ...(b.pages ? [`  pages     = {${bx(b.pages)}},`] : []), ...(b.issue ? [`  number    = {${bx(b.issue)}},`] : []), ...(b.volume && !volNo ? [`  volume    = {${bx(b.volume)}},`] : []));
  const bib = `@${b.type === 'article' ? 'article' : b.type === 'chapter' ? 'incollection' : 'book'}{${w.id},\n${f.join('\n')}${copy ? `\n  url       = {${copy}},` : ''}\n  addendum  = {Digital text in ${resEn}${n ? `, para.~${n}` : ''}: \\url{${url}}}\n}`;
  return {'ГОСТ Р 7.0.100': gost, 'Chicago': chicago, 'site:ГОСТ Р 7.0.100': siteG, 'site:Chicago': siteC, 'BibTeX': bib};
}
async function citeDialog(w, n) {
  let dlg = document.getElementById('citeDlg'); if (!dlg) { dlg = document.createElement('dialog'); dlg.id = 'citeDlg'; dlg.className = 'cite-dlg'; document.body.appendChild(dlg); }
  const pr = n ? await pageRef(w.id, n).catch(() => null) : null, pg = pr && !pr.none ? pr : null;
  const C = cites(w, n, pg), b = w.bib || {};
  const row = (k, label) => `<div class="cite-row"><div class="cite-h"><b>${label}</b><button data-k="${esc(k)}">${EN ? 'Copy' : 'Копировать'}</button></div><pre>${esc(C[k])}</pre></div>`;
  const copyName = iaOf(w).length ? 'Internet Archive' : 'Project Gutenberg';
  dlg.innerHTML = `<div class="cite-in" data-noi18n><button class="x" aria-label="${EN ? 'Close' : 'Закрыть'}">×</button><h3>${EN ? 'Cite' : 'Цитировать'}: ${esc(w.label)}${n ? (EN ? ', paragraph ' : ', абзац ') + n : ''}</h3>
    <h4 class="cite-g">${EN ? 'The original edition' : 'Первоисточник — печатное издание'}</h4>
    <p class="small mute">${EN ? `The edition from which the text on this site was made, with a link to its digital copy (${copyName})${pg ? ' and to the scanned page' : ''}. Cite it when you quote the book itself.` : `То издание, по которому сделан текст на сайте, со ссылкой на его электронную копию (${copyName})${pg ? ' и на страницу скана' : ''}. Эту ссылку дают, когда цитируют саму книгу.`}${b.note ? ` ${EN ? 'Note' : 'Примечание'}: ${esc(dot(EN ? b.note_en || b.note : b.note))}` : ''}</p>
    ${row('ГОСТ Р 7.0.100', 'ГОСТ Р 7.0.100')}${row('Chicago', 'Chicago')}
    <h4 class="cite-g">${EN ? 'The digital text on Iter Sibiricum' : 'Электронный текст на сайте Iter Sibiricum'}</h4>
    <p class="small mute">${EN ? 'Cite it when you rely on our text, paragraph numbers, annotation or search.' : 'Эту ссылку дают, когда опираются на наш текст, номера абзацев, разметку или поиск.'}</p>
    ${row('site:ГОСТ Р 7.0.100', 'ГОСТ Р 7.0.100')}${row('site:Chicago', 'Chicago')}
    ${row('BibTeX', 'BibTeX')}
    ${pr && pr.none ? `<p class="small mute">${EN ? 'For this edition the text has not been matched to the pages of the scan, so the reference gives the paragraph number only.' : 'Для этого издания текст не сопоставлен со страницами скана, поэтому в ссылке указан только номер абзаца.'}</p>` : ''}
    ${pg ? `<p class="small mute">${EN ? 'Page numbers refer to the scan in the Internet Archive (the page as counted in the scan, not the printed pagination); check the printed page number on the scan before citing it in print.' : 'Номер страницы — страница скана в Internet Archive (по порядку в скане, а не печатная пагинация издания); перед ссылкой в печатной работе сверьте номер страницы по скану.'} <a href="${esc(pg.url)}" target="_blank" rel="noopener">${EN ? 'Open the scan' : 'Открыть скан'}</a></p>` : ''}
    <p class="small mute">${EN ? 'Annotation data: ' : 'Данные разметки: '}<a href="https://doi.org/10.5281/zenodo.24531924">doi:10.5281/zenodo.24531924</a>, <a href="https://doi.org/10.5281/zenodo.24532195">doi:10.5281/zenodo.24532195</a>. ${EN ? 'How to cite the resource itself: ' : 'Как цитировать сам ресурс — '}<a href="#data">${EN ? 'Data' : 'раздел «Данные»'}</a>.</p></div>`;
  dlg.querySelector('.x').onclick = () => dlg.close();
  dlg.querySelectorAll('[data-k]').forEach((x) => (x.onclick = async () => { try { await navigator.clipboard.writeText(C[x.dataset.k]); x.textContent = EN ? 'Copied' : 'Скопировано'; } catch (e) {} }));
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  dlg.showModal();
}
// ссылка на новую задачу в GitHub с уже заполненным описанием; почта — для тех, у кого нет учётной записи GitHub
function reportLinks(title, lines) {
  const body = lines.filter(Boolean).join('\n') + '\n\n' + (EN ? 'What is wrong and how it should be:' : 'Что не так и как должно быть:') + '\n';
  const gh = `${REPO_ISSUES}?labels=${encodeURIComponent('данные')}&title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`;
  const ml = `mailto:pavel.alekseev.gasu@gmail.com?subject=${encodeURIComponent('Iter Sibiricum: ' + title)}&body=${encodeURIComponent(body)}`;
  return `<a href="${esc(gh)}" target="_blank" rel="noopener">${EN ? 'Report an error (GitHub)' : 'Сообщить об ошибке (GitHub)'}</a> <span class="mute">${EN ? 'or' : 'или'}</span> <a href="${esc(ml)}">${EN ? 'by e-mail' : 'письмом'}</a>`;
}

window.__reportLinks = (...a) => reportLinks(...a);
// #book-<id> — страница книги; #book-<id>-read — чтение с места, где читатель остановился; #book-<id>-p<NNNNN> — чтение с абзаца
async function book(id, par) { await libLoad(); if (par === 'read') return window.Lib.reader(id, null, true); if (par) return window.Lib.reader(id, par.replace(/^p/, ''), false); return window.Lib.bookPage(id); }  // статьи проекта о книге выводит сама страница книги (publications.json)

// ---------------- связи (assets/links.js) ----------------
async function links() {
  if (!window.Links) await new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'assets/links.js?v=106'; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  await window.Links.render(V, {get, esc, toH, fmt, PER, NAT, EN, CATC});
}
function loadScript(src) { return new Promise((res, rej) => { if (window.ForceGraph3D) return res(); const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); }); }

// ---------------- аналитика (assets/analytics.js) ----------------
async function analytics() {
  if (!window.Analytics) await new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'assets/analytics.js?v=107'; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  const [A, VF] = await Promise.all([get('analytics.json'), getV()]);
  const SA = !!(VF.sample_annotation && VF.sample_annotation.verified);  // оценки и отношения — только после проверки разметки
  const ex = (dim) => A.expert.filter((r) => r.dimension === dim);
  const FR = {ethno: 'этнографическое описание', contact: 'повседневный контакт', econ: 'хозяйство и торговля', decline: 'упадок, вымирание, болезни', civ: 'иерархия «цивилизованности»', relig: 'религия', conflict: 'конфликт', admin: 'власть и управление', other: 'прочее'};
  const TERM = {personal: 'личное наблюдение', brit: 'британский автор', transit: 'транзит, плавание, война', 'C(per3)[T.b_1881_1904]': '1881–1904 (относительно 1800–1880)', 'C(per3)[T.c_после1904]': 'после 1904 (относительно 1800–1880)'};
  const ci2 = (r, a) => r[a] === 0 && r[a + '_hi'] === 0 ? `0%<br><span class="mute small" style="white-space:nowrap">нет случаев</span>` : `${fmt(100 * r[a], 1)}%<br><span class="mute small" style="white-space:nowrap">${fmt(100 * r[a + '_lo'], 0)}–${fmt(100 * r[a + '_hi'], 0)}</span>`;
  const ci = (r, a) => r[a] === 0 && r[a + '_hi'] === 0 ? `0% <span class="mute small">(нет случаев)</span>` : `${fmt(100 * r[a], 1)}% <span class="mute small">(${fmt(100 * r[a + '_lo'], 1)}–${fmt(100 * r[a + '_hi'], 1)})</span>`;
  // разметка выборки (оценки, отношения) появится после экспертной проверки (флаг sample_annotation.verified)
  const evalHTML = () => `${SA ? `<h2 id="analytics-eval">Факторы, связанные с оценкой народа</h2>
    <p>В расчёты вошли ${ex('all')[0].n} описаний коренных народов из ${pl(ex('all')[0].works, ['книги', 'книг', 'книг'])} (из 250 описаний выборки 20 при разметке признаны не относящимися к народам Сибири). Выборка стратифицирована по стране автора и периоду, доли взвешены, доверительные интервалы получены бутстрепом по книгам. Разметка выполнена по протоколу проекта и проверена экспертами.</p>
    <div class="cols">
      <div><h3>Рамка описания</h3><table class="stack"><thead><tr><th>Рамка</th><th class="n">n</th><th class="n">Отрицательные</th><th class="n">Положительные</th></tr></thead><tbody>${ex('frame').sort((a, b) => b.n - a.n).map((r) => `<tr><td>${FR[r.key] || esc(r.key)}</td><td class="n">${r.n}</td><td class="n">${ci(r, 'neg')}</td><td class="n">${ci(r, 'pos')}</td></tr>`).join('')}</tbody></table></div>
      <div><h3>Модель (отношение шансов)</h3><table class="stack"><thead><tr><th>Исход</th><th>Фактор</th><th class="n">ОШ</th><th class="n">95% ДИ</th></tr></thead><tbody>${A.models.filter((m) => m.term !== 'Intercept').map((m) => `<tr><td>${m.model.startsWith('neg') ? 'отрицательная' : 'положительная'}</td><td>${TERM[m.term] || esc(m.term)}</td><td class="n"><b>${fmt(m.OR, 2)}</b></td><td class="n">${fmt(m.lo, 2)}–${fmt(m.hi, 2)}</td></tr>`).join('')}</tbody></table><p class="small mute">ОШ больше 1 означает, что фактор связан с более высокой вероятностью исхода. Если интервал не включает 1, связь статистически значима для данной выборки (n = 230), но не доказывает причинной зависимости.</p></div>
    </div>
    <div class="cols" style="margin-top:18px">${['observer', 'period', 'stay'].map((dim) => `<div><h3>${{observer: 'Страна автора', period: 'Период поездки', stay: 'Тип поездки'}[dim]}</h3><table class="stack"><thead><tr><th></th><th class="n">n</th><th class="n">Отриц.</th><th class="n">Полож.</th></tr></thead><tbody>${ex(dim).map((r) => `<tr><td>${esc(r.key)}</td><td class="n">${r.n}</td><td class="n">${ci2(r, 'neg')}</td><td class="n">${ci2(r, 'pos')}</td></tr>`).join('')}</tbody></table></div>`).join('')}</div>` : ''}${SA ? `<h2 id="analytics-rel" style="margin-top:36px">Отношения: разметка выборки</h2>
    <p>84 предложения из 100 фрагментов выборки (в остальных 16 отношения не выражены), в которых коренная группа названа вместе с русскими, казаками, переселенцами или ссыльными и охарактеризованы отношения между ними. Выборка невелика, поэтому цифры лишь намечают вопросы для дальнейшей проверки.</p>
    <div class="scroll" id="relT"></div>` : ''}`;
  const afterEval = () => {
    const el = document.getElementById('relT'); if (!el) return;
    const rel = A.relations_manual; const types = [...new Set(rel.map((r) => r.type_ru))];
    const v = (t, p) => (rel.find((r) => r.type_ru === t && r.per === p) || {share: 0}).share;
    types.sort((a, b) => (v(b, 'после 1880') + v(b, 'до 1880')) - (v(a, 'после 1880') + v(a, 'до 1880')));
    el.innerHTML = `<table><thead><tr><th>Тип отношения</th><th class="n">до 1880</th><th class="n">после 1880</th></tr></thead><tbody>${types.map((t) => `<tr><td>${esc(t)}</td><td class="n">${fmt(100 * v(t, 'до 1880'), 1)}%</td><td class="n">${fmt(100 * v(t, 'после 1880'), 1)}%</td></tr>`).join('')}</tbody></table>`;
  };
  await window.Analytics.render(V, {get, esc, toH, fmt, EN, PER, NAT, getV, evalHTML: SA ? evalHTML : null, afterEval: SA ? afterEval : null});
}

// ---------------- публикации ----------------
async function publications(h) {
  const q0 = new URLSearchParams(String(h || '').split('?')[1] || '').get('q') || '';
  let P = [], fail = false; try { P = await get('publications.json'); } catch (e) { P = []; fail = true; }
  let WL = {}; try { WL = Object.fromEntries((await get('works.json')).map((w) => [w.id, w.label])); } catch (e) { /* без подписей книг */ }
  const ds = P.filter((p) => p.type === 'dataset'), rest = P.filter((p) => p.type !== 'dataset');
  const ST = (p) => p.status === 'in_press' ? 'accepted' : p.status || 'published';
  const pub = rest.filter((p) => ST(p) === 'published'), acc = rest.filter((p) => ST(p) === 'accepted'), rev = rest.filter((p) => ST(p) === 'submitted');
  const dmy = (d) => { const m = String(d || '').match(/^(\d{4})-(\d\d)-(\d\d)$/); return m ? (EN ? new Date(d + 'T12:00').toLocaleDateString('en-GB', {day: 'numeric', month: 'long', year: 'numeric'}) : `${m[3]}.${m[2]}.${m[1]}`) : esc(d || ''); };
  const note = (p) => { if (ST(p) !== 'accepted' || !(p.accepted || p.issue)) return ''; const a = [p.accepted && (EN ? 'acceptance letter dated ' + dmy(p.accepted) : 'справка о принятии от ' + dmy(p.accepted)), p.issue && (EN ? 'to appear in ' + esc(p.issue).replace(/№\s*/g, 'no. ') : 'выйдет в ' + esc(p.issue))].filter(Boolean); return ` <span class="pst">${a.join('; ')}</span>`; };
  const link = (t) => esc(t).replace(/(https?:\/\/[^\s<]+[^\s<.,;)])/g, '<a href="$1">$1</a>');
  const item = (p) => `<li>${p.cite ? `<span class="ref">${link(p.cite)}</span>` : `<span class="ref"><b>${esc(p.authors)}</b> ${esc(p.title)}${EN && p.title_en ? ` <span lang="en">[${esc(p.title_en).replace(/\*([^*]+)\*/g, '<i>$1</i>')}]</span>` : ''} // ${esc(p.venue)}${/ : [^:]+$/.test(p.venue || '') ? ',' : '.'} ${esc(p.year || '')}${p.pages ? '. ' + (EN ? esc(p.pages).replace(/Т\./g, 'Vol.').replace(/№\s*/g, 'no. ').replace(/С\./g, 'pp.') : esc(p.pages)) : ''}${p.doi ? `. <a href="https://doi.org/${esc(p.doi)}">https://doi.org/${esc(p.doi)}</a>` : ''}${EN && p.title_en ? ' <span lang="en">(In Russian)</span>' : ''}</span>`}${p.url ? ` <a href="${esc(p.url)}">${EN ? 'full text' : 'текст'}</a>` : ''}${p.pdf ? ` <a href="${esc(p.pdf)}">PDF</a>` : ''}${p.abstract ? `<p class="small">${esc(p.abstract)}</p>` : ''}${(p.groups || []).length || (p.works || []).length ? `<p class="small">${(p.groups || []).map((g) => `<a href="#people-${toH(g)}">${esc(g)}</a>`).concat((p.works || []).map((w) => `<a href="#book-${toH(w)}">${esc((WL || {})[w] || w)}</a>`)).join(', ')}</p>` : ''}${p.note ? `<p class="small mute">${esc(p.note)}</p>` : ''}${note(p)}</li>`;
  const sec = (h, L) => L.length ? `<h2>${h}</h2><ol class="refs" data-noi18n lang="ru">${L.map(item).join('')}</ol>` : '';
  V.innerHTML = `<section class="band"><div class="wrap"><h1>${EN ? 'Library' : 'Библиотека'}</h1>${libTabs('proj', q0)}
    <p class="lede">${EN ? 'Articles and datasets prepared by the project team: published, accepted for publication and under review.' : 'Статьи и наборы данных, подготовленные коллективом проекта: опубликованные, принятые к печати и на рецензировании.'}</p>
    <div class="lib-search"><input type="search" id="pq" value="${esc(q0)}" placeholder="${EN ? 'Author, title, journal…' : 'Автор, заглавие, журнал…'}" aria-label="${EN ? 'Search project publications' : 'Поиск по статьям проекта'}"></div>
    <p class="small mute" id="pqn" aria-live="polite" hidden></p>
    ${P.length ? sec('Опубликовано', pub) + sec('Принято к печати', acc) + sec('На рецензировании', rev) + sec('Наборы данных', ds) :
    `<div class="empty"><p>${fail ? (EN ? 'The list could not be loaded. Please reload the page.' : 'Не удалось загрузить список. Обновите страницу.') : 'Список публикаций готовится.'}</p></div>`}
  </div></section>`;
  const pq = document.getElementById('pq'), pqn = document.getElementById('pqn');
  const pfilter = () => {
    const q = pq.value.trim(); let n = 0;
    V.querySelectorAll('ol.refs').forEach((ol) => { let k = 0; ol.querySelectorAll(':scope > li').forEach((li) => { const ok = !q || skHas(li.textContent, q); li.hidden = !ok; if (ok) k++; }); ol.hidden = !k; const h2 = ol.previousElementSibling; if (h2 && h2.tagName === 'H2') h2.hidden = !k; n += k; });
    pqn.hidden = !q; pqn.textContent = q ? (EN ? `Found: ${n}` : `Найдено: ${n}`) : '';
    const nh = '#library/project' + (q ? '?q=' + encodeURIComponent(q) : ''); if (location.hash !== nh) history.replaceState(history.state, '', nh);
    libTabsUpdate(q);
  };
  let pt; pq.addEventListener('input', () => { clearTimeout(pt); pt = setTimeout(pfilter, 150); });
  pfilter();
}

// ---------------- границы и категории ----------------
async function scope() {
  const [G, W] = await Promise.all([get('groups.json'), get('works.json')]);
  const g = (id) => G.find((x) => x.id === id);
  const nat = (n) => W.filter((w) => w.nat_ru === n).length;
  const T = (t, d) => `<dt>${t}</dt><dd>${d}</dd>`;
  V.innerHTML = `<section class="band"><div class="wrap scope">
    <h1>Границы и категории</h1>
    <p class="lede">На этой странице изложены принятые в проекте решения: какие территории отнесены к Сибири, кто считается европейским автором и как передаются названия народов. От этих решений зависят все частотные показатели ресурса.</p>

    <h2>Что считается Сибирью</h2>
    <p>Абзац относится к Сибири, если в нём названо место из справочника проекта, расположенное в одном из следующих регионов: Западная и Восточная Сибирь, арктическое побережье, Якутия и Северо-Восток, Приамурье, Приморье и Сахалин, Камчатка и Чукотка, а также Степной край (Акмолинская и Семипалатинская области). Абзац без названий мест относится к тому же региону, что и предыдущий абзац той же главы.</p>
    <p>Степной край включён в соответствии с административным делением XIX века: до 1882 года эти области входили в Западно-Сибирское генерал-губернаторство, затем — в Степное, с центром в Омске. Это граница имперской администрации, а не этнографическая или природная. На абзацы о Степном крае приходится около 2% всех «сибирских» упоминаний народов, но 14% упоминаний казахов; поэтому от этой границы существенно зависят данные о казахах и почти не зависят данные о других народах.</p>
    <p>К Сибири не отнесены Урал и Европейская Россия, Туркестан и Семиречье, Монголия, Маньчжурия и остальной Китай. Урянхайский край (Тува) до 1912 г. был владением Цинской империи, в 1912–1914 гг. — спорной территорией, с 1914 г. — протекторатом России; и в справочнике проекта его пункты отсутствуют. Поэтому упоминания тувинцев учитываются как «сибирские», когда описание Урянхая входит в главу о Минусинске или Саянах (${fmt(g('tuvan')?.mentions || 0)} упоминаний); эти цифры следует читать как приблизительные.</p>

    <h2>Кто считается европейским автором</h2>
    <p>В корпус вошли книги европейских авторов, не принадлежавших к русской культуре, основанные на собственной поездке автора или его жизни в Сибири. Сюда отнесены и подданные империи с нерусской идентичностью: авторы-поляки (${nat('Польша')} книг, в основном записки ссыльных) и авторы из Великого княжества Финляндского (${nat('Финляндия')}). В фильтре «Страна автора» учитывается культурная и языковая принадлежность автора, а не подданство: в 1800–1918 годах они могли не совпадать. Русские травелоги — предмет отдельного корпуса; голосов самих сибирских народов в корпусе нет, и это главное ограничение любых выводов о «восприятии».</p>
    <p>Корпус неоднороден: ${nat('Великобритания')} книг из ${W.length} — британские. Поэтому Ngram, темы и поиск заимствований, которые рассчитаны только по англоязычным текстам, отражают прежде всего британскую точку зрения. Две книги требуют осторожности: «Сибирь» Кубальского (1856) — компиляция без собственной поездки автора, а достоверность ряда эпизодов книги Оссендовского «Звери, люди и боги» (1922) давно оспаривается.</p>

    <h2>Названия народов</h2>
    <p>Этнонимы приводятся в написании источников («Ostiak», «Tartar», «Kirghiz») и соотнесены с современными названиями народов. Соответствие исторических имён современным не всегда однозначно; спорные отождествления отмечены особо. Рубрики на странице «Народы» («коренные народы Сибири и Степного края», «обобщённые названия коренного населения», «русские и другие переселенцы», «социально-правовые группы», «соседние народы», «иностранцы») носят рабочий характер: они воспроизводят взгляд из имперского центра, который сам является предметом исследования, и будут пересмотрены. Узел «туземцы, инородцы (обобщённо)» в сети связей соединён со всеми коренными группами, поскольку путешественники применяли эти слова к любым из них.</p>

    <h2>Глоссарий исторических терминов</h2>
    <dl class="gloss">
      ${T('Инородцы', 'Правовой статус, а не этническое понятие: введён «Уставом об управлении инородцев» 1822 года (реформа М. М. Сперанского). Устав делил коренное население Сибири на оседлых, кочевых и бродячих, с разными податями и самоуправлением. В английской версии ресурса термин передаётся транслитерацией inorodtsy, а не словом aliens.')}
      ${T('Туземцы, natives, indigènes', 'Обобщающее название коренного населения у путешественников. Подразумевает «нецивилизованность» обозначаемых и в источниках часто противопоставляется «русским» и «европейцам».')}
      ${T('Ясак', 'Натуральная подать пушниной, которую платили коренные народы Сибири; основа отношений «ясачных» людей с государством.')}
      ${T('Киргизы, киргиз-кайсаки, Kirghiz', 'В русском и европейском употреблении XIX века — казахи. Киргизов Тянь-Шаня и Памира называли «кара-киргизами» или «дикокаменными киргизами», а предков хакасов на Енисее — «енисейскими киргизами». В ресурсе все эти упоминания пока входят в группу «казахи»; кара-киргизы и енисейские кыргызы будут выделены отдельно.')}
      ${T('Остяки', 'Общее имя для ханты, а также селькупов («остяко-самоеды») и кетов («енисейские остяки»). Конкретный народ определяется по контексту и месту действия.')}
      ${T('Самоеды', 'Ненцы, энцы, нганасаны и селькупы вместе; если по тексту народ определить нельзя, упоминание отнесено к самодийским народам в целом.')}
      ${T('Тунгусы, ламуты', 'Эвенки и эвены. «Ламутами» обычно называли эвенов Охотского побережья и Камчатки.')}
      ${T('Калмыки (алтайские), «белые калмыки»', 'Алтайцы и телеуты; не путать с калмыками Поволжья.')}
      ${T('Сойоты, урянхайцы', 'В европейских текстах обычно тувинцы. Окинские сойоты Бурятии сегодня — отдельный народ; тофаларов чаще называли «карагасами».')}
      ${T('Гиляки, гольды', 'Нивхи и нанайцы Амура и Сахалина.')}
      ${T('Камчадалы', 'Ительмены и смешанное с ними русское население Камчатки.')}
      ${T('Старожилы, переселенцы', 'Русское крестьянство Сибири, осевшее до XIX века, и крестьяне-переселенцы пореформенной эпохи, особенно после 1905 года.')}
      ${T('Ссыльные, каторжные', 'Сосланные на поселение и осуждённые на каторжные работы; в травелогах — одна из главных тем, особенно после книг Дж. Кеннана.')}
    </dl>

    <h2>Периодизация</h2>
    <p>Периоды поездок (до 1855, 1856–1880, 1881–1904, 1905–1917, 1918–1930) соотнесены с событиями, которые меняли условия путешествия и то, что мог увидеть путешественник: присоединение Приамурья и реформы, споры о ссылке и Транссибирская магистраль, массовое переселение после 1905 года, война и плен. Такая периодизация служит рабочим инструментом и не предполагает смены «эпох восприятия».</p>

    <h2>Иллюстрации</h2>
    <p>Подпись к иллюстрации воспроизводит подпись источника; название народа в переводе — интерпретация проекта и может быть ошибочной. Деление на «портреты» и «людей» повторяет практику изданий: названные по имени (часто европейцы и чиновники) и безымянные «типы». Это деление сохранено как свидетельство взгляда источников и не является классификацией проекта. Фотографии каторжных и антропологические «типы» представлены как исторические документы; изображённые на них люди не могли повлиять на то, как их представят.</p>
  </div></section>`;
}

// ---------------- метод ----------------
async function method() {
  const [A, P, works, PC, VF, CL] = await Promise.all([get('analytics.json'), project(), get('works.json'), get('places_count.json').catch(() => ({attested: 0})), getV(), get('changelog.json').catch(() => [])]);
  const SA = !!(VF.sample_annotation && VF.sample_annotation.verified);
  const steps = [
    ['Формирование корпуса', 'экспертная работа и цифровой поиск', `Корпус формировался с опорой на библиографические справочники (прежде всего A. G. Cross, «In the Lands of the Romanovs»), национальные библиографии и каталоги, фонды электронных библиотек и репозиториев (Internet Archive, Project Gutenberg и др.) и исследовательскую литературу о травелогах. Каждое издание проверялось на соответствие критериям отбора: европейский автор, собственная поездка или пребывание в Сибири, 1800–1930 годы. Из 168 рассмотренных изданий отобрано ${works.length}; корпус включает 76% относящихся к Сибири позиций библиографии Cross (англоязычные описания до 1917 г.).`],
    ['Паспорт издания', 'экспертная работа', 'Для каждой книги установлены автор, его страна и род занятий, тип пребывания в Сибири, годы поездки (отдельно от года издания) и надёжность датировки. На этих сведениях основаны все сравнения по периодам и странам.'],
    ['Подготовка текстов', 'цифровая обработка с выборочным контролем', 'Распознанный текст очищен от колонтитулов, номеров страниц, переносов, подписей к иллюстрациям и служебных страниц и разделён на главы и абзацы. Абзацы, разорванные границей страницы (около 11,7 тыс.), соединены: продолжение, отделённое колонтитулом, сноской или подписью к иллюстрации, присоединено к началу абзаца. Оставшиеся в тексте колонтитулы, оглавления и предметные указатели (около 8,9 тыс. строк) исключены из подсчётов. Каждый абзац получил постоянный номер, по которому на него можно сослаться.'],
    ['Названия народов и мест', 'экспертная работа и цифровая обработка', `Словарь этнонимов на 10 языках составлен и выверен по текстам: исторические и иноязычные формы (Ostiaken, Tongouses, Bratski) сведены к современным названиям народов. Неоднозначные названия (Ostiak, Tartar, Kirghiz) по умолчанию отнесены к наиболее вероятному народу; разбор по контексту продолжается, оговорки приведены на карточках народов. Для автоматического поиска упоминаний составлен справочник из 101 места с координатами; по нему и по словарю этнонимов упоминания выявлены во всех текстах. Вместе с остановками маршрутов газеттир проекта включает ${fmt(PC.attested)} мест: в него входят только места, названные хотя бы в одном абзаце корпуса (проверка повторяется автоматически при каждом обновлении данных).`],
    ['Маршруты', 'цифровая обработка с автоматической проверкой', 'Маршрут восстанавливается по тексту книги. Сначала автоматически отбираются места, о посещении которых пишет автор; затем языковая модель прочитывает книгу целиком и оставляет в маршруте лишь места, где автор действительно побывал, в порядке следования и с дословной цитатой. На карте показываются только остановки, для которых проверка нашла эту цитату в указанном абзаце и название места в ней.'],
    ['Иллюстрации', 'цифровая обработка с проверкой', 'Страницы с графикой отбираются в сканах Internet Archive автоматически: вклейки и пробелы в наборе определяются по разметке распознанного текста, графическая область — по изображению страницы. Альбомные вклейки поворачиваются так, чтобы подпись распознавалась наиболее надёжно. Подписью считаются строки под изображением; иллюстрация привязывается к абзацу библиотеки по совпадению текста соседних страниц. Для книг из Project Gutenberg изображения и набранные подписи берутся прямо из HTML-издания, а сканы целых вклеек делятся на отдельные снимки. Подписи переведены на русский язык. Народы и места указываются, только если они названы в подписи источника; регион определяется по местам из подписи, а если их нет — по соседнему абзацу.'],
    ...(SA ? [['Разметка выборки', 'экспертная разметка', 'Выборка стратифицирована по стране автора и периоду: 250 описаний коренных народов и 100 фрагментов об отношениях между группами. При разметке 20 описаний признаны не относящимися к народам Сибири (топоним, другой регион или ошибочно опознанная группа) и исключены из расчётов, поэтому оценки строятся по 230 описаниям из 61 книги; в 16 фрагментах отношения между группами не выражены, и анализ отношений опирается на остальные 84. Для каждого фрагмента определены оценка, рамка описания (иерархия «цивилизованности», хозяйство, контакт и т. д.), источник знания (личное наблюдение или пересказ) и тип отношения. Разметка выполнена по протоколу проекта и проверена экспертами; на ней построены все выводы об оценках и отношениях.']] : []),
    ['Корпусный анализ', 'цифровая обработка', 'Частоты по десятилетиям, коллокации, дискурсы, тематическое моделирование, сети совместных упоминаний и цитирования, поиск текстовых заимствований, статистические модели с учётом того, что фрагменты одной книги не независимы.'],
    ['Смысловой слой', 'цифровая обработка с экспертной проверкой', 'Каждый абзац текста длиной от 20 слов (длинный — частями до 200 слов) представлен вектором многоязычной языковой модели: близкие по смыслу абзацы получают близкие векторы на любом из языков корпуса. Модель BAAI/bge-m3 даёт готовые «похожие фрагменты» к каждому абзацу, карту мотивов из 40 тематических групп и кандидатов в заимствования через пересказ и перевод; модель multilingual-e5-small работает в браузере читателя и обеспечивает поиск по смыслу. Это эвристические инструменты поиска материала: на них не строятся подсчёты, а кандидаты в заимствования и выдача поиска проверяются экспертами (слепая оценка выдачи по 48 запросам проекта). Расчёт, параметры и отчёт о проверке — в каталоге pipeline/semantic репозитория.'],
    ['Интерпретация', 'экспертная работа', 'Закономерности интерпретируются по исходным фрагментам: от частот, подборок цитат и маршрутов можно перейти к абзацам, на которых они основаны; для статистических показателей указаны выборка и способ расчёта.']];
  const VS = VF.summary || [];
  V.innerHTML = `<section class="band"><div class="wrap">
    <h1>Метод и данные</h1>
    <p class="lede">Ресурс сочетает экспертную филологическую работу с источниками и цифровую обработку корпуса. Отбор книг, их описание, словарь названий народов и интерпретацию результатов выполнили исследователи. Автоматические методы применялись там, где требовалась обработка всего корпуса (11 млн слов). Сведения, которые показывает сайт, автоматически сверяются с текстами книг; данные, не прошедшие проверку, не публикуются.</p>
    <p>Границы Сибири, критерии отнесения авторов к европейским и принципы передачи названий народов изложены на странице <a href="#scope">«Границы и категории»</a>; там же приведён глоссарий исторических терминов.</p>
    <h2 style="margin-top:40px">Этапы работы</h2>
    <ol class="steps">${steps.map(([t, k, d]) => `<li><h3>${esc(t)}</h3><p class="kind">${esc(k)}</p><p>${esc(d)}</p></li>`).join('')}</ol>
    <h2 style="margin-top:48px">Проверка данных</h2>
    <p>Сведения, которые показывает сайт, при каждом обновлении автоматически сверяются с текстами книг: названия мест и цитаты должны найтись в указанных абзацах, ссылки на предшественников — в тексте другого автора, народы и места на иллюстрациях — в подписи источника. Данные, не прошедшие проверку, на сайте не показываются.</p>
    ${VS.length ? `<div class="scroll"><table class="stack"><thead><tr><th>Данные</th><th class="n">Подтверждено текстом</th></tr></thead><tbody>${VS.map((r) => `<tr><td data-l="Данные">${esc(EN ? r.en : r.ru)}</td><td class="n" data-l="Подтверждено текстом">${fmt(r.ok)}</td></tr>`).join('')}</tbody></table></div>` : ''}
    <h2 style="margin-top:48px">Ограничения</h2>
    <ul class="lim"><li>В распознанных книгах без деления на главы отнесение отдельных абзацев к Сибири приблизительно: около пятой части таких абзацев относится к другим регионам.</li>
    <li>Корпус включает издания, доступные в электронных библиотеках и репозиториях; часть известных травелогов (например, M. A. Czaplicka, J. Noble, P. Labbé) пока не оцифрована в пригодном виде. Корпус будет пополняться.</li>
    <li>Ареалы народов показаны только по «Этнографической карте Азиатской России» (1914) — так, как их обозначили составители карты; для народов, не отмеченных на ней, ареал не показывается.</li></ul>
    <h2 style="margin-top:48px">Данные</h2>
    <p>Каталог изданий и атлас народов и мест опубликованы на Zenodo с DOI${(P.datasets || []).length ? ': ' + P.datasets.map((d) => `<a href="https://doi.org/${esc(d.doi)}">${esc(d.title)}</a> (${esc(d.license)})`).join('; ') : ''}. Данные сайта размещены в каталоге <code>data/</code>, тексты — в каталоге <code>texts/</code>, программный код — в <a href="${REPO}">репозитории на GitHub</a>.</p>
    <p>Места и маршруты выгружены в открытых форматах исторической географии: <a href="data/export/iter-sibiricum-places.lpf.jsonld" download>газеттир в Linked Places Format</a> (для World Historical Gazetteer: формы названий из книг со ссылками на абзацы, годы, точность координат, ссылки на GeoNames и Wikidata) и <a href="data/export/iter-sibiricum-routes.geojson" download>маршруты в GeoJSON</a> (по поездкам, со статусом проверки). Выгрузки входят в атлас и распространяются, как и он, по лицензии CC BY-NC 4.0.</p>
    ${CL.length ? `<h2 style="margin-top:48px">Развитие ресурса</h2>
    <p>Iter Sibiricum — развивающийся ресурс: корпус пополняется, методы обработки и проверки данных совершенствуются, и каждое изменение фиксируется в истории репозитория.</p>
    <ul class="changelog">${CL.map((c) => `<li><span class="mute small">${esc(c.date)}</span> ${esc(EN ? c.en : c.ru)}</li>`).join('')}</ul>` : ''}
    <div class="cite">${esc(citation(P))}</div>
  </div></section>`;
}
if (window.Excerpts) Excerpts.init({get, esc, cites, pageRef, EN, toH, SITE_URL, pad5});   // выписки: общий список для конкорданса и читалки (assets/excerpts.js)
{ const sk = document.querySelector('.skip'); if (sk && EN) sk.textContent = 'Skip to content'; }
route();
}
