/* Библиотека: каталог (#library), страница книги (#book-<id>) и читалка (#book-<id>-read, #book-<id>-p<NNNNN>).
   Общие функции app.js передаются в LibInit(X): V, get, esc, toH, fmt, yr, PER, NAT, EN, C, getRoutes, inBox,
   ruOf, NAT_RU, ROLE_RU, crumbs, citeDialog, reportLinks, SITE_URL, pad5, setDestroy.
   Данные: data/works.json, data/books.json и data/books/<id>.json (pipeline/tools/reader_data.py), texts/<id>.json,
   data/pages/<id>.json (страницы сканов), data/geo/<id>.json (места в абзацах). */
window.LibInit = (X) => {
  // общие функции app.js (он обёрнут в блок, поэтому они передаются сюда явно)
  const {V, get, esc, toH, fmt, yr, PER, NAT, EN, C, getRoutes, inBox, ruOf, femRu, NAT_RU, ROLE_RU, crumbs, citeDialog, reportLinks, SITE_URL, pad5} = X;
  const setDestroy = X.setDestroy;
  const T = (ru, en) => (EN ? en : ru);
  const LS = {get: (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }};
  const POS = () => LS.get('is:pos', {});
  const STAY = {transit: ['транзит', 'transit'], expedition: ['экспедиция', 'expedition'], voyage: ['морское плавание', 'sea voyage'], exile: ['ссылка', 'exile'], war: ['война', 'war'],
    residence: ['долгое проживание', 'long residence'], pow: ['военный плен', 'prisoner of war'], compilation: ['компиляция', 'compilation']};
  const LANG = {en: ['английский', 'English'], fr: ['французский', 'French'], de: ['немецкий', 'German'], fi: ['финский', 'Finnish'], it: ['итальянский', 'Italian'], da: ['датский', 'Danish'],
    no: ['норвежский', 'Norwegian'], pl: ['польский', 'Polish'], cs: ['чешский', 'Czech'], sv: ['шведский', 'Swedish'], ru: ['русский', 'Russian'], nl: ['нидерландский', 'Dutch'], hu: ['венгерский', 'Hungarian']};
  const stay = (k) => (STAY[k] ? T(...STAY[k]) : k), I = (k) => (window.ICO && ICO[k]) || '', lang = (k) => (LANG[k] ? T(...LANG[k]) : k);
  const OCR = {pg: [T('выверенный текст', 'proofread text'), T('Текст Project Gutenberg, выверенный добровольцами.', 'Project Gutenberg text, proofread by volunteers.')],
    good: [T('хорошее распознавание', 'good OCR'), T('Текст получен автоматическим распознаванием скана; ошибки редки.', 'Text produced by optical character recognition; errors are rare.')],
    fair: [T('распознавание с ошибками', 'OCR with errors'), T('Текст получен автоматическим распознаванием скана и местами содержит ошибки; сверяйте со сканом страницы.', 'Text produced by optical character recognition; it contains errors in places — check against the scanned page.')]};
  const PERK = () => Object.keys(PER);
  const perIdx = (w) => PERK().indexOf(w.period);
  // подборки: правило отбора по данным каталога + пояснение, как именно отобраны книги (пояснение должно описывать правило, а не обобщать)
  const EXG = ['ссыльные и каторжные', 'политические ссыльные'];
  const exN = (w) => w.top_groups.filter((g) => EXG.includes(g[0])).reduce((a, g) => a + g[1], 0);
  const SCI = /scien|schol|natural|ethnogr|anthrop|zoolog|geograph|archaeolog|botan|linguist|ornith|turkolog|orientalist/;
  const COLS = [
    {id: 'women', ru: 'Написано женщинами', en: 'Written by women', f: (w) => w.gender === 'f',
      d: ['Книги, автор которых — женщина: путешественницы (А. Микин, Х. Пил, М. Гонт), спутница мужа-художника (Л. Аткинсон), ссыльная (Э. Фелиньская), сестра милосердия (К. Марсден), орнитолог (М. Хэвиленд).',
        'Books by women: travellers (A. Meakin, H. Peel, M. Gaunt), an artist’s wife who shared his journeys (L. Atkinson), an exile (E. Felińska), a nurse (K. Marsden), an ornithologist (M. Haviland).']},
    {id: 'exiles', ru: 'Записки ссыльных', en: 'Exiles’ accounts', f: (w) => w.stay === 'exile',
      d: ['Авторы сами были сосланы в Сибирь и пишут о ссылке изнутри: А. фон Коцебу (1800), Э. Фелиньская, Р. Пиотровский, А. Гиллер, Л. Немоёвский, П. Э. Свинхувуд.',
        'The authors were themselves exiled to Siberia and write about exile from the inside: A. von Kotzebue (1800), E. Felińska, R. Piotrowski, A. Giller, L. Niemojowski, P. E. Svinhufvud.']},
    {id: 'exile', ru: 'Ссылка и каторга глазами путешественников', en: 'Exile and penal servitude through travellers’ eyes', f: (w) => w.stay !== 'exile' && (exN(w) >= 50 || (exN(w) >= 20 && exN(w) / (w.mentions || 1) >= 0.2)),
      d: ['Авторы не были ссыльными, но много пишут о ссыльных и каторжных: не менее 50 упоминаний в абзацах о Сибири или не менее 20 упоминаний, составляющих не меньше пятой части всех упоминаний групп в книге. Среди них — Г. Лансделл, Г. де Уиндт, Дж. Я. Симпсон, посещавшие сибирские тюрьмы, и Ч. Х. Хоуз, описавший каторжный Сахалин.',
        'The authors were not exiles but write a great deal about exiles and convicts: at least 50 mentions in the paragraphs on Siberia, or at least 20 mentions making up at least a fifth of all mentions of groups in the book. Among them are H. Lansdell, H. de Windt and J. Y. Simpson, who visited Siberian prisons, and C. H. Hawes, who described penal Sakhalin.']},
    {id: 'science', ru: 'Учёные в Сибири', en: 'Scholars in Siberia', f: (w) => SCI.test(w.role || '') && !['war', 'pow'].includes(w.stay),
      d: ['Авторы — учёные: естествоиспытатели, географы, этнографы, лингвисты, востоковеды, археологи. Большинство ехали с научной целью; некоторые (Ж. Легра, Дж. Я. Симпсон, В. Йост) описывают поездку по тракту или железной дороге.',
        'The authors were scholars and scientists: naturalists, geographers, ethnographers, linguists, orientalists, archaeologists. Most travelled for research; some (J. Legras, J. Y. Simpson, W. Joest) describe a journey along the post road or the railway.']},
    {id: 'sea', ru: 'К берегам Сибири морем', en: 'To Siberia by sea', f: (w) => w.stay === 'voyage' || ['nansen1914', 'nansen1914_no', 'hooper1853'].includes(w.id),
      d: ['Морские плавания: к Камчатке, Охотскому побережью и Амуру — и Карским морем к устьям Оби и Енисея (Х. Пил, Дж. М. Прайс, плавания Дж. Уиггинса). Сюда же отнесены экспедиции, в которых морской путь — главная часть поездки: Ф. Нансен (Карским морем к Енисею, 1913), У. Х. Хупер (зимовка на Чукотке, 1848–1849).',
        'Sea voyages: to Kamchatka, the Okhotsk coast and the Amur, and through the Kara Sea to the mouths of the Ob and the Yenisei (H. Peel, J. M. Price, the voyages of J. Wiggins). Also included are expeditions in which the sea route is the main part of the journey: F. Nansen (through the Kara Sea to the Yenisei, 1913) and W. H. Hooper (wintering in Chukotka, 1848–1849).']},
    {id: 'transsib', ru: 'Эпоха Транссиба, 1891–1916', en: 'The Trans-Siberian era, 1891–1916', f: (w) => w.j0 >= 1891 && w.j0 <= 1916,
      d: ['Все книги о поездках и пребывании в Сибири, начавшихся в 1891–1916 гг., — от начала строительства Транссибирской магистрали до открытия моста через Амур у Хабаровска. Сюда входят и ссылка, и военный плен этих лет; не все авторы ехали по железной дороге.',
        'All books on journeys and stays in Siberia begun in 1891–1916, from the start of construction of the Trans-Siberian Railway to the opening of the Amur bridge at Khabarovsk. Exile and wartime captivity of these years are included; not every author travelled by rail.']},
    {id: 'war', ru: 'Война, плен, революция', en: 'War, captivity, revolution', f: (w) => ['war', 'pow'].includes(w.stay),
      d: ['Военнопленные Первой мировой войны и участники событий Гражданской войны и интервенции в Сибири: Ф. Влад, П. Фукс, Х. Т. Прайс, Э. Э. Двингер, Л. Грондейс, Ж. Лазьес, Дж. Уорд, Ф. Оссендовский.',
        'Prisoners of war of the First World War and participants in the Civil War and the Allied intervention in Siberia: F. Wlad, P. Fuchs, H. T. Price, E. E. Dwinger, L. Grondijs, J. Lasies, J. Ward, F. Ossendowski.']},
    {id: 'pubs', ru: 'О них написаны статьи проекта', en: 'Studied in the project’s articles', f: (w, B) => (B[w.id] || {}).pubs && B[w.id].pubs.length,
      d: ['Книги, которым посвящены статьи участников проекта.', 'Books to which articles by the project team are devoted.']},
  ];
  // типографская обложка: миниатюры Internet Archive — это чаще переплёт или страница-предупреждение Google, а не титул
  const coverHTML = (w, B, cls = '', img = false) => {
    const b = B[w.id] || {}, i = perIdx(w) + 1;
    return `<div class="cv ${cls}" style="--cvc:var(--p${i || 1})"><div class="cv-t"><span>${esc(w.author)}</span><b lang="${esc(w.lang)}">${esc(w.title_short || w.label)}</b><i>${yr(w.year)}</i></div>${img && b.cover ? `<img loading="lazy" alt="" src="https://archive.org/services/img/${encodeURIComponent(b.cover)}" onerror="this.remove()">` : ''}</div>`;
  };
  const pct = (id) => { const p = POS()[id]; return p && p.pct ? Math.round(p.pct) : 0; };

  // ===================================================== каталог =====================================================
  // Рассчитан на сотни публикаций (книги, журнальные статьи, главы): поиск, фасеты с числами (выбор внутри фасета — «или»,
  // между фасетами — «и»; число у значения — сколько публикаций останется, если его выбрать), подборки, компактный список
  // с группировкой и постраничным выводом; обложки, таблица и шкала времени — другие виды того же результата.
  const KIND = {book: ['книга', 'book'], article: ['статья в журнале', 'journal article'], chapter: ['глава в сборнике', 'chapter in a volume']};
  const kindOf = (w) => (w.bib && w.bib.type) || 'book';
  const plural = (n, f) => f[n % 10 === 1 && n % 100 !== 11 ? 0 : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? 1 : 2];
  const nPub = (n) => `${fmt(n)} ${T(plural(n, ['публикация', 'публикации', 'публикаций']), n === 1 ? 'publication' : 'publications')}`;
  const PAGE = {list: 30, cards: 24, table: 50};
  async function library() {
    const [works, B, G] = await Promise.all([get('works.json'), get('books.json').catch(() => ({})), get('groups.json').catch(() => [])]);
    // народы: публикация попадает в значение фасета, если народ назван в ней не менее 3 раз (data/groups.json → by_work)
    const GW = {}, GN = {};
    G.forEach((g) => { GN[g.id] = EN ? g.name_en || g.name : g.name; (g.by_work || []).forEach(([id, n]) => { if (n >= 3) (GW[id] = GW[id] || []).push(g.id); }); });
    const natL = (n) => { const w = works.find((x) => x.nat === n); const r = (w && w.nat_ru) || NAT[n] || n; return EN && window.I18N ? I18N.tr(r) || r : r; };
    const FAC = [
      {k: 'kind', ru: 'Вид публикации', en: 'Type of publication', val: (w) => [kindOf(w)], lab: (v) => (KIND[v] ? T(...KIND[v]) : v)},
      {k: 'per', ru: 'Период поездки', en: 'Period of journey', val: (w) => [w.period], lab: (v) => PER[v] || v, order: PERK()},
      {k: 'lang', ru: 'Язык текста', en: 'Language of the text', val: (w) => [w.lang], lab: lang},
      {k: 'tr', ru: 'Оригинал или перевод', en: 'Original or translation', val: (w) => [w.translation ? 't' : 'o'], lab: (v) => (v === 't' ? T('перевод', 'translation') : T('оригинал', 'original')), order: ['o', 't']},
      {k: 'nat', ru: 'Страна автора', en: 'Author’s country', val: (w) => [w.nat], lab: natL},
      {k: 'stay', ru: 'Тип поездки', en: 'Type of journey', val: (w) => [w.stay], lab: stay},
      {k: 'g', ru: 'О ком пишут', en: 'Peoples described', val: (w) => GW[w.id] || [], lab: (v) => GN[v] || v,
        note: T('Народ назван в публикации не менее 3 раз.', 'The people is named at least 3 times in the publication.')},
      {k: 'f', ru: 'Автор', en: 'Author', val: (w) => [w.gender === 'f' ? 'f' : 'm'], lab: (v) => (v === 'f' ? T('женщина', 'woman') : T('мужчина', 'man')), order: ['f', 'm']},
    ];
    const q0 = new URLSearchParams(location.hash.split('?')[1] || '');
    const st = {q: q0.get('q') || '', col: q0.get('col') || '', sort: q0.get('sort') || 'year', grp: q0.get('grp') || '', p: Math.max(1, +q0.get('p') || 1), dec: q0.get('dec') || '',
      v: ['list', 'cards', 'table', 'time'].includes(q0.get('v')) ? q0.get('v') : 'list', sel: {}, open: {}};
    FAC.forEach((f) => { const v = q0.get(f.k); st.sel[f.k] = new Set(v ? v.split(',') : []); });
    if (q0.get('f') === '1') st.sel.f = new Set(['f']);   // старые ссылки «автор — женщина»
    const save = () => { const o = [['q', st.q], ...FAC.map((f) => [f.k, [...st.sel[f.k]].join(',')]), ['dec', st.dec], ['col', st.col], ['sort', st.sort === 'year' ? '' : st.sort],
      ['grp', st.grp], ['v', st.v === 'list' ? '' : st.v], ['p', st.p > 1 ? st.p : '']].filter(([, v]) => v);
      history.replaceState(null, '', '#library' + (o.length ? '?' + new URLSearchParams(o) : '')); };
    const HID = LS.get('is:contHide') || {};
    const reading = works.filter((w) => pct(w.id) > 0 && (POS()[w.id].t || 0) > (HID[w.id] ?? -1)).sort((a, b) => (POS()[b.id].t || 0) - (POS()[a.id].t || 0)).slice(0, 4);
    const nIA = works.filter((w) => (w.sources || []).some((u) => /archive\.org/.test(u))).length;
    const y0 = Math.min(...works.map((w) => w.year)), y1 = Math.max(...works.map((w) => w.year));
    V.innerHTML = `<section class="band lib"><div class="wrap">
      <h1>${T('Библиотека', 'Library')}</h1>${window.LibTabs ? window.LibTabs.html('src', st.q) : ''}
      <p class="lede">${T(`${nPub(works.length)} ${y0}–${y1} гг.: путевые записки, воспоминания ссыльных и военнопленных, отчёты учёных о Сибири. Тексты можно читать с подсветкой народов и мест, рядом со сканом страницы или с картой маршрута. Сканы ${nIA} изданий — в Internet Archive, тексты остальных ${works.length - nIA} взяты из Project Gutenberg (сканов у них нет).`, `${nPub(works.length)} of ${y0}–${y1}: travel accounts, memoirs of exiles and prisoners of war, scholars’ reports on Siberia. Read the texts with peoples and places highlighted, beside the scanned page or with the route map. Scans of ${nIA} editions are in the Internet Archive; the texts of the other ${works.length - nIA} come from Project Gutenberg (without scans).`)}</p>
      ${reading.length ? `<div class="lib-cont"><h2 class="lib-h">${T('Продолжить чтение', 'Continue reading')}</h2><div class="lib-cont-row">${reading.map((w) => `<div class="lib-cont-w"><a class="lib-cont-i" href="#book-${toH(w.id)}-read">${coverHTML(w, B, 'sm')}<span><b>${esc(w.label)}</b><span class="mute small">${pct(w.id)} %</span><i class="lib-pr"><i style="width:${pct(w.id)}%"></i></i></span></a><button type="button" class="lib-cont-x" data-hide="${esc(w.id)}" aria-label="${T('Убрать из списка', 'Remove from the list')}" title="${T('Убрать из списка', 'Remove from the list')}">×</button></div>`).join('')}</div></div>` : ''}
      <div class="lib-search"><input type="search" id="lq" value="${esc(st.q)}" placeholder="${T('Автор, название, журнал, место издания…', 'Author, title, journal, place of publication…')}" aria-label="${T('Поиск по каталогу', 'Search the catalogue')}">
        <a class="small" href="#concordance">${T('Искать в текстах книг →', 'Search inside the texts →')}</a></div>
      <div class="lib-cols" role="group" aria-label="${T('Подборки', 'Collections')}"><span class="lib-cols-h">${T('Подборки', 'Collections')}</span>${COLS.map((c) => { const n = works.filter((w) => c.f(w, B)).length; return n ? `<button type="button" class="lib-col" data-col="${c.id}" aria-pressed="false">${esc(T(c.ru, c.en))} <span>${n}</span></button>` : ''; }).join('')}</div>
      <div class="lib-colnote" id="colNote" hidden></div>
      <div class="lib-main">
        <aside class="lib-fac" id="lFac" aria-label="${T('Фильтры', 'Filters')}"></aside>
        <div class="lib-res">
          <div class="lib-tools">
            <button class="lib-fbtn" id="lFbtn" aria-controls="lFac" aria-expanded="false">${T('Фильтры', 'Filters')}<span id="lFn"></span></button>
            <span id="lc" class="lib-count" aria-live="polite"></span>
            <label class="lib-sel">${T('Порядок', 'Order')} <select id="lSort">${[['year', T('год издания', 'year of publication')], ['j0', T('год поездки', 'year of journey')], ['author', T('автор', 'author')], ['words_sib', T('объём текста о Сибири', 'length of text on Siberia')], ['per10k', T('частота названий народов', 'frequency of ethnonyms')]].map(([v, t]) => `<option value="${v}"${v === st.sort ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
            <label class="lib-sel">${T('Группы', 'Group')} <select id="lGrp">${[['', T('без групп', 'none')], ['per', T('по периодам', 'by period')], ['dec', T('по десятилетиям', 'by decade')], ['author', T('по авторам', 'by author')], ['lang', T('по языкам', 'by language')]].map(([v, t]) => `<option value="${v}"${v === st.grp ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
            <div class="seg lib-view" role="group" aria-label="${T('Вид', 'View')}"><button data-v="list">${T('список', 'list')}</button><button data-v="cards">${T('обложки', 'covers')}</button><button data-v="table">${T('таблица', 'table')}</button><button data-v="time">${T('шкала времени', 'timeline')}</button></div>
          </div>
          <div class="lib-chips" id="lChips"></div>
          <div id="lv"></div>
          <nav class="lib-pager" id="lPg" aria-label="${T('Страницы', 'Pages')}"></nav>
        </div>
      </div>
    </div></section>`;
    const $ = (i) => document.getElementById(i);
    const card = (w) => { const b = B[w.id] || {}, p = pct(w.id);
      return `<a class="lib-card" href="#book-${toH(w.id)}">${coverHTML(w, B)}<div class="lib-ci"><b class="lib-l">${esc(w.label)}</b><span class="lib-t" lang="${esc(w.lang)}" data-noi18n>${esc(w.title_short || '')}</span>
        <span class="lib-m">${esc(w.author)} · ${esc(natL(w.nat))}</span><span class="lib-m">${T('поездка', 'journey')} ${w.j0 ? yr(w.j0) + (w.j1 && w.j1 !== w.j0 ? '–' + yr(w.j1) : '') : '—'} · ${esc(stay(w.stay))}</span>
        <span class="lib-tags"><span>${esc(lang(w.lang))}${w.translation ? T(', перевод', ', transl.') : ''}</span>${b.ocr === 'pg' ? `<span>${T('выверенный текст', 'proofread')}</span>` : ''}${(b.pubs || []).length ? `<span class="acc">${T('статья проекта', 'project article')}</span>` : ''}</span>
        ${p ? `<i class="lib-pr" title="${T('прочитано', 'read')} ${p} %"><i style="width:${p}%"></i></i>` : ''}</div></a>`; };
    const table = (R) => `<div class="scroll"><table class="stack lib-table"><thead><tr><th>${T('Книга', 'Book')}</th><th>${T('Автор', 'Author')}</th><th>${T('Страна', 'Country')}</th><th>${T('Поездка', 'Journey')}</th><th>${T('Тип', 'Type')}</th><th>${T('Язык', 'Language')}</th><th class="n">${T('Слов о Сибири', 'Words on Siberia')}</th><th class="n">${T('Названий народов на 10 тыс. слов', 'Ethnonyms per 10,000 words')}</th></tr></thead><tbody>
      ${R.map((w) => `<tr class="click" data-id="${esc(w.id)}"><td><a href="#book-${toH(w.id)}">${esc(w.label)}</a>${w.title_short ? `<br><span class="small mute lib-t" lang="${esc(w.lang)}" data-noi18n>${esc(w.title_short)}</span>` : ''}</td><td>${esc(w.author)}</td><td>${esc(natL(w.nat))}</td><td>${w.j0 ? yr(w.j0) : '—'}</td><td>${esc(stay(w.stay))}</td><td>${esc(w.lang)}${w.translation ? T(' (пер.)', ' (tr.)') : ''}</td><td class="n">${fmt(w.words_sib)}</td><td class="n">${fmt(w.per10k, 1)}</td></tr>`).join('')}</tbody></table></div>`;
    // шкала времени: отрезок — от начала поездки до выхода книги; книги разложены по дорожкам, чтобы отрезки не накладывались
    const timeline = (R) => {
      const x0 = 1795, x1 = 1935, W = 1200, L = 24, sx = (y) => L + ((y - x0) / (x1 - x0)) * (W - L - 10);
      const lanes = [], items = R.slice().sort((a, b) => (a.j0 || a.year) - (b.j0 || b.year)).map((w) => { const a = sx(w.j0 || w.year), b = sx(w.year); let k = lanes.findIndex((e) => e < a - 4); if (k < 0) { k = lanes.length; lanes.push(0); } lanes[k] = Math.max(a, b) + 70; return {w, a, b, k}; });
      const H = 34 + lanes.length * 15;
      const ticks = []; for (let y = 1800; y <= 1930; y += 10) ticks.push(y);
      return `<div class="lib-time"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${T('Книги на шкале времени: от поездки до издания', 'Books on a timeline: from journey to publication')}">
        ${ticks.map((y) => `<line x1="${sx(y)}" x2="${sx(y)}" y1="18" y2="${H}" class="tk${y % 50 ? '' : ' big'}"/><text x="${sx(y)}" y="12" class="tl">${y}</text>`).join('')}
        ${PERK().map((p, i) => { const [a, b] = [[1795, 1855], [1856, 1880], [1881, 1904], [1905, 1917], [1918, 1935]][i]; return `<rect x="${sx(a)}" width="${sx(b + 1) - sx(a)}" y="18" height="4" fill="var(--p${i + 1})" opacity=".55"/>`; }).join('')}
        ${items.map(({w, a, b, k}) => { const y = 34 + k * 15; return `<a href="#book-${toH(w.id)}" class="ti"><title>${esc(w.label)} — ${esc(w.author)}; ${T('поездка', 'journey')} ${w.j0 ? yr(w.j0) : '?'}, ${T('издание', 'published')} ${w.year}</title><line x1="${a}" x2="${Math.max(b, a + 2)}" y1="${y}" y2="${y}" stroke="var(--p${perIdx(w) + 1})"/><circle cx="${b}" cy="${y}" r="3.2" fill="var(--p${perIdx(w) + 1})"/><text x="${b + 6}" y="${y + 3.5}">${esc(w.label)}</text></a>`; }).join('')}
      </svg></div><p class="small mute">${T('Линия — от начала поездки до выхода книги; точка — год издания; цвет — период поездки. Наведите на книгу, чтобы увидеть подробности, щёлкните — чтобы открыть.', 'The line runs from the start of the journey to publication; the dot is the year of publication; colour is the period of the journey. Hover over a book for details, click to open it.')}</p>`;
    };
    const qOK = (w) => { const q = st.q.toLowerCase(); if (!q) return true; const b = w.bib || {};
      const s = [w.label, w.author, w.role, w.nationality, w.title, w.place, w.publisher, b.journal, b.contrib, b.series].filter(Boolean).join(' ').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
      if (q.normalize('NFD').replace(/[̀-ͯ]/g, '').split(/\s+/).every((t) => s.includes(t))) return true;
      if (!window.SK) return false; const h = ' ' + window.SK(s);  // кириллица↔латиница: «Соммье» найдёт Sommier
      return window.SK(q).split(' ').filter(Boolean).every((t) => h.includes(' ' + t) || (t.length > 3 && h.includes(t))); };
    const decOf = (w) => String(Math.floor((w.j0 || w.year) / 10) * 10);
    // базовый отбор (поиск, подборка, десятилетие) и фасеты; skip — фасет, который не учитывается (для его собственных чисел)
    const pass = (w, skip) => FAC.every((f) => f.k === skip || !st.sel[f.k].size || f.val(w).some((v) => st.sel[f.k].has(v)));
    const base = () => { const col = COLS.find((c) => c.id === st.col); return works.filter((w) => qOK(w) && (!col || col.f(w, B)) && (!st.dec || decOf(w) === st.dec)); };
    const sorter = (a, b) => st.sort === 'author' ? a.author.localeCompare(b.author) || a.year - b.year : st.sort === 'year' ? a.year - b.year || a.label.localeCompare(b.label)
      : st.sort === 'j0' ? (a.j0 || a.year) - (b.j0 || b.year) : (b[st.sort] || 0) - (a[st.sort] || 0);
    const facHTML = (W0) => FAC.map((f) => {
      const cnt = {}; W0.filter((w) => pass(w, f.k)).forEach((w) => f.val(w).forEach((v) => (cnt[v] = (cnt[v] || 0) + 1)));
      let keys = Object.keys(cnt); st.sel[f.k].forEach((v) => { if (!keys.includes(v)) keys.push(v); });
      const all = new Set(works.flatMap(f.val));
      if (all.size < 2) return '';   // фасет с одним значением (напр., пока в каталоге только книги) не показывается
      keys.sort((a, b) => (f.order ? f.order.indexOf(a) - f.order.indexOf(b) : (cnt[b] || 0) - (cnt[a] || 0) || String(f.lab(a)).localeCompare(String(f.lab(b)))));
      const lim = 6, more = keys.length > lim + 2 && !st.open[f.k], shown = more ? keys.slice(0, lim).concat(keys.slice(lim).filter((v) => st.sel[f.k].has(v))) : keys;
      return `<fieldset class="lib-f"><legend>${esc(T(f.ru, f.en))}${st.sel[f.k].size ? ` <button class="lnk" data-clr="${f.k}">${T('сбросить', 'clear')}</button>` : ''}</legend>
        ${shown.map((v) => `<label class="${cnt[v] ? '' : 'z'}"><input type="checkbox" data-f="${f.k}" value="${esc(v)}"${st.sel[f.k].has(v) ? ' checked' : ''}><span>${esc(f.lab(v))}</span><i>${fmt(cnt[v] || 0)}</i></label>`).join('')}
        ${keys.length > lim + 2 ? `<button class="lnk lib-more" data-more="${f.k}">${st.open[f.k] ? T('свернуть', 'show fewer') : T(`ещё ${keys.length - lim}`, `${keys.length - lim} more`)}</button>` : ''}
        ${f.note ? `<p class="small mute">${esc(f.note)}</p>` : ''}</fieldset>`;
    }).join('');
    const row = (w) => { const b = B[w.id] || {}, p = pct(w.id), i = perIdx(w) + 1, k = kindOf(w), bb = w.bib || {};
      return `<li><a class="lib-row" href="#book-${toH(w.id)}" style="--pc:var(--p${i || 1})"><span class="lib-ry">${yr(w.year)}</span>
        <span class="lib-rb"><b class="lib-l">${esc(w.label)}</b> <span class="lib-t" lang="${esc(w.lang)}" data-noi18n>${esc(w.title_short || w.title || '')}</span>${k === 'article' && bb.journal ? ` <span class="lib-m" data-noi18n>// ${esc(bb.journal)}</span>` : ''}
        <span class="lib-m">${esc(w.author)} · ${esc(natL(w.nat))} · ${T('поездка', 'journey')} ${w.j0 ? yr(w.j0) + (w.j1 && w.j1 !== w.j0 ? '–' + yr(w.j1) : '') : '—'} · ${esc(stay(w.stay))} · ${esc(lang(w.lang))}${w.translation ? T(', перевод', ', transl.') : ''}</span></span>
        <span class="lib-tags">${k !== 'book' ? `<span>${esc(T(...KIND[k]))}</span>` : ''}${b.ocr === 'pg' ? `<span>${T('выверенный текст', 'proofread')}</span>` : ''}${(b.pubs || []).length ? `<span class="acc">${T('статья проекта', 'project article')}</span>` : ''}${p ? `<span class="rd">${T('прочитано', 'read')} ${p} %</span>` : ''}</span></a></li>`; };
    const grpKey = (w) => st.grp === 'per' ? w.period : st.grp === 'dec' ? decOf(w) : st.grp === 'author' ? (w.bib && w.bib.last ? w.bib.last : w.author) : st.grp === 'lang' ? w.lang : '';
    const grpLab = (k) => st.grp === 'per' ? PER[k] || k : st.grp === 'dec' ? T(`поездки ${k}-х`, `journeys of the ${k}s`) : st.grp === 'lang' ? lang(k) : k;
    const grouped = (R, wrap) => {
      if (!st.grp) return wrap(R);
      const M = new Map(); R.forEach((w) => { const k = grpKey(w); if (!M.has(k)) M.set(k, []); M.get(k).push(w); });
      const keys = [...M.keys()].sort((a, b) => st.grp === 'per' ? PERK().indexOf(a) - PERK().indexOf(b) : String(a).localeCompare(String(b)));
      return keys.map((k) => `<section class="lib-grp"><h3>${esc(grpLab(k))} <span>${M.get(k).length}</span></h3>${wrap(M.get(k))}</section>`).join('');
    };
    // шкала: при большой выборке — гистограмма по десятилетиям (щелчок отбирает десятилетие), отдельные отрезки — при ≤ 150
    const hist = (R) => {
      const D = {}; R.forEach((w) => { const d = decOf(w); D[d] = D[d] || PERK().map(() => 0); D[d][Math.max(0, perIdx(w))]++; });
      const decs = []; for (let d = 1790; d <= 1930; d += 10) decs.push(String(d));
      const mx = Math.max(1, ...Object.values(D).map((a) => a.reduce((x, y) => x + y, 0)));
      return `<div class="lib-hist" role="group" aria-label="${T(`Поездки по десятилетиям`, `Journeys by decade`)}">${decs.map((d) => { const a = D[d] || [], n = a.reduce((x, y) => x + y, 0); let acc = 0;
        return `<button type="button" class="lib-hb${st.dec === d ? ' on' : ''}" data-dec="${d}" ${n ? '' : 'disabled'} title="${T(`поездки ${d}-х: ${n}`, `journeys of the ${d}s: ${n}`)}"><span class="lib-hc">${a.map((x, i) => { const h = (x / mx) * 100; acc += h; return x ? `<i style="height:${h}%;background:var(--p${i + 1})"></i>` : ''; }).join('')}</span><b>${n || ''}</b><small>${d}</small></button>`; }).join('')}</div>
        <p class="small mute">${T('Число публикаций по десятилетию начала поездки; цвет — период. Щёлкните по столбцу, чтобы отобрать десятилетие.', 'Publications by the decade in which the journey began; colour is the period. Click a bar to select that decade.')}</p>`;
    };
    const render = (keepPage) => {
      if (!keepPage) st.p = 1;
      const W0 = base(), R = W0.filter((w) => pass(w)).sort(sorter), col = COLS.find((c) => c.id === st.col);
      document.querySelectorAll('.lib-col').forEach((b) => { b.classList.toggle('on', b.dataset.col === st.col); b.setAttribute('aria-pressed', b.dataset.col === st.col); });
      document.querySelectorAll('.lib-view button').forEach((b) => b.classList.toggle('on', b.dataset.v === st.v));
      $('colNote').hidden = !col; if (col) $('colNote').innerHTML = `<b>${esc(T(col.ru, col.en))}.</b> ${esc(T(...col.d))} <button class="lnk" id="colX">${T('показать все', 'show all')}</button>`;
      if (col) $('colX').onclick = () => { st.col = ''; render(); };
      $('lFac').innerHTML = facHTML(W0);
      const nSel = FAC.reduce((a, f) => a + st.sel[f.k].size, 0);
      $('lFn').textContent = nSel ? ` · ${nSel}` : '';
      const chips = [...FAC.flatMap((f) => [...st.sel[f.k]].map((v) => [f.k, v, f.lab(v)])), ...(st.dec ? [['dec', st.dec, T(`поездки ${st.dec}-х`, `journeys of the ${st.dec}s`)]] : []), ...(st.q ? [['q', st.q, `«${st.q}»`]] : [])];
      $('lChips').innerHTML = chips.length ? chips.map(([k, v, l]) => `<button class="lib-chip" data-ck="${k}" data-cv="${esc(v)}" aria-label="${T('убрать', 'remove')} ${esc(l)}">${esc(l)} ×</button>`).join('') + `<button class="lnk" id="lAll">${T('сбросить всё', 'clear all')}</button>` : '';
      const per = PAGE[st.v] || 1e9, pages = Math.max(1, Math.ceil(R.length / per)); st.p = Math.min(st.p, pages);
      const S = st.v === 'time' ? R : R.slice((st.p - 1) * per, st.p * per);
      $('lc').textContent = !R.length ? '' : pages > 1 ? T(`${fmt((st.p - 1) * per + 1)}–${fmt((st.p - 1) * per + S.length)} из ${nPub(R.length)}`, `${fmt((st.p - 1) * per + 1)}–${fmt((st.p - 1) * per + S.length)} of ${nPub(R.length)}`) : nPub(R.length);
      $('lv').innerHTML = !R.length ? `<p class="mute">${T('Ничего не найдено — ослабьте фильтры.', 'Nothing found — relax the filters.')}</p>`
        : st.v === 'table' ? grouped(S, table)
        : st.v === 'time' ? hist(R) + (R.length <= 150 ? timeline(R) : `<p class="small mute">${T(`Чтобы увидеть каждую публикацию на шкале, сузьте выборку до 150 (сейчас ${R.length}): выберите десятилетие, период или другие фильтры.`, `To see each publication on the timeline, narrow the selection to 150 (now ${R.length}): pick a decade, a period or other filters.`)}</p>`)
        : st.v === 'cards' ? grouped(S, (ws) => `<div class="lib-grid">${ws.map(card).join('')}</div>`) : grouped(S, (ws) => `<ul class="lib-list">${ws.map(row).join('')}</ul>`);
      const pg = (n, l = n, on = false) => `<button data-p="${n}"${on ? ' aria-current="page" class="on"' : ''}${n < 1 || n > pages ? ' disabled' : ''}>${l}</button>`;
      const near = [...new Set([1, st.p - 2, st.p - 1, st.p, st.p + 1, st.p + 2, pages])].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b);
      $('lPg').innerHTML = st.v === 'time' || pages < 2 ? '' : pg(st.p - 1, '‹') + near.map((n, i) => (i && n - near[i - 1] > 1 ? '<span>…</span>' : '') + pg(n, n, n === st.p)).join('') + pg(st.p + 1, '›');
      save();
    };
    let tm; $('lq').addEventListener('input', (e) => { clearTimeout(tm); tm = setTimeout(() => { st.q = e.target.value.trim(); render(); if (window.LibTabs) window.LibTabs.update(st.q); }, 200); });
    if (window.LibTabs) window.LibTabs.update(st.q);
    $('lSort').addEventListener('change', (e) => { st.sort = e.target.value; render(); });
    $('lGrp').addEventListener('change', (e) => { st.grp = e.target.value; render(); });
    document.querySelectorAll('.lib-view button').forEach((b) => b.addEventListener('click', () => { st.v = b.dataset.v; render(); }));
    document.querySelectorAll('.lib-col').forEach((b) => b.addEventListener('click', () => { st.col = st.col === b.dataset.col ? '' : b.dataset.col; render(); }));
    V.querySelectorAll('.lib-cont-x').forEach((b) => b.addEventListener('click', () => { const H = LS.get('is:contHide') || {}, p = POS()[b.dataset.hide] || {}; H[b.dataset.hide] = p.t || 0; LS.set('is:contHide', H); const w = b.closest('.lib-cont-w'), box = b.closest('.lib-cont'); w.remove(); if (box && !box.querySelector('.lib-cont-w')) box.remove(); }));
    $('lFbtn').addEventListener('click', () => { const o = !$('lFac').classList.contains('open'); $('lFac').classList.toggle('open', o); $('lFbtn').setAttribute('aria-expanded', o); });
    $('lFac').addEventListener('change', (e) => { const x = e.target; if (!x.dataset.f) return; st.sel[x.dataset.f][x.checked ? 'add' : 'delete'](x.value); render(); });
    $('lFac').addEventListener('click', (e) => { const m = e.target.dataset.more, c = e.target.dataset.clr;
      if (m) { st.open[m] = !st.open[m]; render(true); } if (c) { st.sel[c].clear(); render(); } });
    $('lChips').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return;
      if (b.id === 'lAll') { FAC.forEach((f) => st.sel[f.k].clear()); st.dec = ''; st.q = ''; $('lq').value = ''; }
      else if (b.dataset.ck === 'dec') st.dec = ''; else if (b.dataset.ck === 'q') { st.q = ''; $('lq').value = ''; } else st.sel[b.dataset.ck].delete(b.dataset.cv);
      render(); });
    $('lPg').addEventListener('click', (e) => { const b = e.target.closest('button[data-p]'); if (!b || b.disabled) return; st.p = +b.dataset.p; render(true); $('lc').scrollIntoView({block: 'start', behavior: 'smooth'}); });
    $('lv').addEventListener('click', (e) => { const h = e.target.closest('[data-dec]'); if (h) { st.dec = st.dec === h.dataset.dec ? '' : h.dataset.dec; render(); return; }
      const tr = e.target.closest('tr[data-id]'); if (tr && e.target.tagName !== 'A') location.hash = 'book-' + toH(tr.dataset.id); });
    render(true);
  }

  // ===================================================== страница книги =====================================================
  // отклики в печати (data/reception.json): только те, чей текст доступен; ссылка ведёт на страницу скана, где стоит отклик
  const MON = EN ? ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
    : ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
  const MONG = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
  const recDate = (d) => { const [y, m, a] = d.split('-'); return a ? `${+a} ${EN ? MON[m - 1] : MONG[m - 1]} ${y}` : m ? `${MON[m - 1]} ${y}` : y; };
  function receptionHTML(R) {
    if (!R.length) return '';
    const t = (r, k) => (EN && r[k + 'e']) || r[k];   // английская форма русских изданий и имён
    const li = (r) => `<li><a href="${esc(r.u)}" target="_blank" rel="noopener" data-noi18n>${esc(t(r, 'j'))}</a>, ${esc(recDate(r.d))}${r.v ? `, ${T('т.', 'vol.')} ${esc(r.v)}` : ''}${r.n ? `, ${T('№', 'no.')} ${esc(r.n)}` : ''}${r.w ? `, <span data-noi18n>${esc(t(r, 'w'))}</span>` : ''}${r.r ? ` <span data-noi18n>(${esc(t(r, 'r'))})</span>` : ''}${
      r.k === 'mention' ? ` · ${T('упоминание', 'mention')}` : r.k === 'reprint' ? ` · ${T('перепечатка или извлечение', 'reprint or extract')}` : ''}${
      r.a === 'journey' ? ` · ${T('о поездке или авторе', 'on the journey or the author')}` : r.a === 'other' ? ` · ${T('о другой книге автора', 'on another book by the author')}` : ''}</li>`;
    const list = (L) => { const top = L.length > 10 ? 8 : L.length;
      return `<ul class="bk-pubs">${L.slice(0, top).map(li).join('')}</ul>${L.length > top ? `<details class="bk-more"><summary class="small">${T('Показать остальные', 'Show the rest')} (${L.length - top})</summary><ul class="bk-pubs">${L.slice(top).map(li).join('')}</ul></details>` : ''}`; };
    const ru = R.filter((r) => r.ru), ab = R.filter((r) => !r.ru), ys = R.map((r) => r.d.slice(0, 4)).sort(), y0 = ys[0], y1 = ys[ys.length - 1];
    return `<h2 id="bkRec">${T('Отклики в печати', 'Reception in the press')} <span class="mute small">${R.length}</span></h2>
      <p class="small mute">${T('Рецензии, заметки и упоминания', 'Reviews, notices and mentions')}, ${y0}${y1 !== y0 ? '–' + y1 : ''}. ${T('Ссылка открывает страницу издания с откликом; список неполный.', 'Each link opens the page with the text; the list is not exhaustive.')}</p>
      ${ru.length ? `<h3 style="font-size:15px;margin:14px 0 6px">${T('В России', 'In Russia')} <span class="mute small">${ru.length}</span></h3>${list(ru)}` : ''}${ab.length ? `${ru.length ? `<h3 style="font-size:15px;margin:14px 0 6px">${T('За рубежом', 'Outside Russia')} <span class="mute small">${ab.length}</span></h3>` : ''}${list(ab)}` : ''}`;
  }
  // перечень остановок: длинный (книга прочитана целиком) свёрнут, на виду — ночёвки; соседние повторы сливаются
  function routeList(r) {
    const seq = (L) => L.map((s) => s[1]).filter((n, i, a) => n !== a[i - 1]).map(esc).join(' → '), L = r.stops, full = L.some((s) => s[9]);
    if (!full) return `<p class="small">${seq(L.filter(inBox))}</p>`;
    const c = (k) => L.filter((s) => s[9] === k).length, li = (s) => `<li>${s[4] ? `<a href="#book-${toH(r.work)}-p${s[4].split('_p')[1]}">${esc(s[1])}</a>` : esc(s[1])}${s[10] ? ` <span class="mute">${esc(s[10].replace('(ст. ст.)', T('(ст. ст.)', '(O.S.)')))}</span>` : ''}${s[9] === 'passed' ? ` <span class="mute">· ${T('проездом', 'passed')}</span>` : ''}</li>`;
    return `<p class="small">${T(`Книга прочитана целиком: ночёвок ${c('stay')}, остановок ${c('stop')}, проезжих мест ${c('passed')}.`, `Read in full: ${c('stay')} overnight stays, ${c('stop')} stops, ${c('passed')} places passed.`)}</p><details class="bk-stops"><summary>${T('Все места по порядку', 'All places in order')} (${L.length})</summary><ol class="small">${L.map(li).join('')}</ol></details>`;
  }
  async function bookPage(id) {
    const [works, B, routes, SN, pubs, ill, groups, REC] = await Promise.all([get('works.json'), get('books.json').catch(() => ({})), getRoutes(), get('source_notes.json').catch(() => ({})),
      get('publications.json').catch(() => []), get('illustrations.json').catch(() => ({items: []})), get('groups.json'), get('reception.json').catch(() => ({}))]);
    const w = works.find((x) => x.id === id); if (!w) return library();
    const b = B[id] || {src: []}, BK = await get('books/' + id + '.json').catch(() => ({toc: [], skip: []}));
    const r0 = routes.find((x) => x.work === id); const r = r0 && r0.method === 'manual' ? {...r0, stops: r0.stops.filter(inBox)} : null;
    const GID = Object.fromEntries(groups.map((g) => [g.name, g]));
    const pos = POS()[id];
    const ills = (ill.items || []).filter((x) => x.w === id);
    const myPubs = (Array.isArray(pubs) ? pubs : []).filter((p) => (p.works || []).includes(id));   // по полю works, а не по номеру в списке
    const vols = b.src.filter((s) => s.ia).length;
    const bib = w.bib || {};
    // место : издательство, как в описании (несколько мест или издателей — через «;», попарно, если их поровну)
    const imprintTxt = (() => { const P = String(bib.place || w.place || '').split(' ; ').filter(Boolean), Q = String(bib.publisher || '').split(' ; ').filter(Boolean);
      return Q.length > 1 && Q.length === P.length ? P.map((x, i) => x + ': ' + Q[i]).join('; ') : [P.join('; '), Q.join('; ')].filter(Boolean).join(': '); })();
    const MB = (n) => (n ? (n / 1048576 >= 10 ? Math.round(n / 1048576) : (n / 1048576).toFixed(1)).toString().replace('.', EN ? '.' : ',') + T(' МБ', ' MB') : '');
    V.innerHTML = `<section class="band bk"><div class="wrap">${crumbs([[T('Библиотека', 'Library'), '#library'], [w.label]], 'book-' + toH(id))}
      <span class="Z3988" title="${esc('ctx_ver=Z39.88-2004&rft_val_fmt=info:ofi/fmt:kev:mtx:book&rft.genre=book&rft.btitle=' + encodeURIComponent(w.title || w.label) + '&rft.au=' + encodeURIComponent(w.author) + '&rft.date=' + (bib.ed_year || w.year) + '&rft.place=' + encodeURIComponent(w.place || '') + '&rft.pub=' + encodeURIComponent(w.publisher || '') + (bib.edition ? '&rft.edition=' + encodeURIComponent(bib.edition) : '') + '&rft_id=' + encodeURIComponent(SITE_URL + '#book-' + toH(w.id)))}"></span>
      <div class="bk-hero">${coverHTML(w, B, 'lg')}
        <div class="bk-info">
          <p class="bk-kick">${esc(w.label)}</p>
          <h1 class="bk-title" lang="${esc(w.lang)}" data-noi18n>${esc(w.title || w.label)}</h1>
          <p class="bk-author"><b>${esc(w.author)}</b> <span class="mute">${esc(femRu(w, ruOf(NAT_RU, w.nationality || '')))}${w.role ? ' · ' + esc(femRu(w, ruOf(ROLE_RU, w.role))) : ''}</span></p>
          <dl class="bk-dl">
            <dt>${T('Издание', 'Edition')}</dt><dd><span data-noi18n>${esc(imprintTxt)}${bib.ed_year ? ', ' + bib.ed_year : T(', год не указан', ', undated')}${bib.edition ? ', ' + esc(bib.edition) : ''}${bib.part ? ', ' + esc(bib.part) : vols > 1 ? T(`, ${vols} тома`, `, ${vols} vols`) : ''}</span>${bib.note ? `<br><span class="small mute">${esc(T(bib.note, bib.note_en || bib.note))}</span>` : ''}</dd>
            ${bib.contrib ? `<dt>${/^(recueillis|compiled)/i.test(bib.contrib) ? T('Составитель', 'Compiler') : /translat|traduit|übers|překlad|edited|herausg|toimittanut/i.test(bib.contrib) ? T('Перевод, редакция', 'Translation, editing') : T('На титуле также', 'Also on the title page')}</dt><dd lang="${esc(w.lang)}" data-noi18n>${esc(bib.contrib.replace(/ ; /g, '; '))}</dd>` : ''}
            ${bib.series ? `<dt>${T('Серия', 'Series')}</dt><dd lang="${esc(w.lang)}" data-noi18n>${esc(bib.series.replace(/ ; /g, ', '))}</dd>` : ''}
            <dt>${T('Язык', 'Language')}</dt><dd>${esc(lang(w.lang))}${w.translation ? T(` (перевод; оригинал — ${lang(w.orig_lang)})`, ` (translation; original in ${lang(w.orig_lang)})`) : ''}</dd>
            <dt>${T('Поездка', 'Journey')}</dt><dd>${w.j0 ? yr(w.j0) : '?'}${w.j1 && w.j1 !== w.j0 ? '–' + yr(w.j1) : ''} · ${esc(stay(w.stay))} · ${esc(PER[w.period] || '')}</dd>
            <dt>${T('Текст', 'Text')}</dt><dd>${fmt(w.words)} ${T('слов, из них о Сибири', 'words, of which about Siberia')} ${fmt(w.words_sib)} · <span class="bk-q q-${esc(b.ocr || 'good')}" title="${esc((OCR[b.ocr] || OCR.good)[1])}">${esc((OCR[b.ocr] || OCR.good)[0])}</span></dd>
          </dl>
          <div class="bk-act">
            <a class="btn primary" href="#book-${toH(id)}-read">${pos && pos.p ? T('Продолжить чтение', 'Continue reading') : T('Читать', 'Read')}</a>
            ${pos && pos.p ? `<a class="btn" href="#book-${toH(id)}-p${esc(pos.p)}" data-start="1">${T('с начала', 'from the start')}</a>` : ''}
            <button id="bkCite">${T('Цитировать', 'Cite')}</button>
            <a class="btn" href="#concordance?w=${esc(id)}">${T('Конкорданс книги', 'Concordance of the book')}</a>
          </div>
          ${pos && pos.p ? `<p class="small mute">${T('Вы остановились на абзаце', 'You stopped at paragraph')} ${+pos.p} (${Math.round(pos.pct || 0)} %).</p>` : ''}
        </div>
      </div>
      <div class="bk-grid">
        <div class="bk-col">
          <h2>${vols ? T('Издание в Internet Archive', 'The edition in the Internet Archive') : T('Источник текста', 'Source of the text')}</h2>
          <ul class="bk-files">${b.src.map((s, i) => s.ia ? `<li><span>${vols > 1 ? T('Том ', 'Vol. ') + (i + 1) : T('Издание', 'Edition')}</span>
              <a href="https://archive.org/details/${encodeURIComponent(s.ia)}" target="_blank" rel="noopener">${T('листать скан', 'browse the scan')}</a>
              ${s.pdf ? `<a href="https://archive.org/download/${encodeURIComponent(s.ia)}/${encodeURIComponent(s.pdf)}" target="_blank" rel="noopener">PDF${s.size ? ` · ${MB(s.size)}` : ''}</a>` : ''}</li>`
            : `<li><span>${T('Источник', 'Source')}</span><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.url.replace(/^https?:\/\/(www\.)?/, '').split('/')[0])}</a></li>`).join('')}</ul>
          ${vols ? `<p class="small mute">${T('Сканы и PDF хранятся в Internet Archive и скачиваются оттуда. Текст на этом сайте получен из этих сканов, очищен и разбит на абзацы с постоянными номерами.', 'Scans and PDFs are kept in and downloaded from the Internet Archive. The text on this site was produced from these scans, cleaned and divided into permanently numbered paragraphs.')}</p>` : `<p class="small mute">${T('Текст взят из Project Gutenberg, где он выверен добровольцами по печатному изданию, и разбит на абзацы с постоянными номерами. Сканов этого издания на сайте нет.', 'The text comes from Project Gutenberg, where volunteers proofread it against the printed edition; on this site it is divided into permanently numbered paragraphs. There are no scans of this edition on the site.')}</p>`}
          ${BK.toc.length ? `<h2>${T('Оглавление', 'Contents')}</h2><ol class="bk-toc">${BK.toc.map((e) => `<li><a href="#book-${toH(id)}-p${e.p}"><span>${esc(e.n)}</span>${e.t ? ` <span lang="${esc(w.lang)}" data-noi18n>${esc(e.t)}</span>` : ''}</a></li>`).join('')}</ol><p class="small mute">${T('Оглавление собрано автоматически по заголовкам глав в тексте.', 'The table of contents was compiled automatically from chapter headings in the text.')}</p>` : ''}
          ${receptionHTML(REC[id] || [])}
        </div>
        <div class="bk-col">
          <h2>${T('Народы в книге', 'Peoples in the book')}</h2>
          <p class="small mute">${fmt(w.mentions)} ${T('упоминаний', 'mentions')} · ${fmt(w.per10k, 1)} ${T('на 10 тыс. слов', 'per 10,000 words')}</p>
          <div class="chips">${w.top_groups.map((g) => { const G = GID[g[0]]; return G ? `<a class="chip" href="#concordance?g=${esc(G.id)}&w=${esc(id)}">${esc(EN ? G.name_en : G.name)} · ${g[1]}</a>` : `<span class="chip">${esc(g[0])} · ${g[1]}</span>`; }).join('')}</div>
          <h2>${T('Маршрут', 'Route')}</h2>
          ${r ? `<div class="bk-map" id="bkMap"></div>${routeList(r0)}` : ''}
          <p class="small"><a href="#atlas?work=${esc(id)}">${r ? T('Открыть в атласе →', 'Open in the atlas →') : T('География книги в атласе →', 'Geography of the book in the atlas →')}</a></p>
          ${myPubs.length ? `<h2>${T('Статьи проекта об этой книге', 'Project articles on this book')}</h2><ul class="bk-pubs">${myPubs.map((p) => `<li>${esc(p.authors)} ${EN && p.title_en ? esc(p.title_en).replace(/\*([^*]+)\*/g, '<i>$1</i>') : esc(p.title)} // ${esc(p.venue)}${p.year ? '. ' + p.year : ''}${p.pages ? '. ' + (EN ? esc(p.pages).replace(/Т\./g, 'Vol.').replace(/№\s*/g, 'no. ').replace(/С\./g, 'pp.') : esc(p.pages)) : ''}. ${p.doi ? `<a href="https://doi.org/${esc(p.doi)}">DOI ${esc(p.doi)}</a>` : `<span class="mute">${p.status === 'accepted' ? T('принята к печати', 'accepted for publication') : ''}</span>`}</li>`).join('')}</ul>` : ''}
          ${SN[id] ? `<h2>${T('Критика источника', 'Source criticism')}</h2><p class="small src-note" data-noi18n>${esc(typeof SN[id] === 'string' ? SN[id] : T(SN[id].ru, SN[id].en))}</p>` : ''}
        </div>
      </div>
      ${ills.length ? `<h2>${T('Иллюстрации из книги', 'Illustrations from the book')} <span class="mute small">${ills.length}</span></h2><div class="bk-ill">${ills.slice(0, 10).map((x) => `<a href="#book-${toH(id)}-p${esc(x.p)}" title="${esc(x.c || '')}"><img loading="lazy" src="${esc(x.t)}" alt="${esc(x.c || T('Иллюстрация', 'Illustration'))}" width="${x.tw}" height="${x.th}"></a>`).join('')}</div>
        ${ills.length > 10 ? `<p class="small"><a href="#illustrations?w=${esc(id)}">${T('Все иллюстрации книги →', 'All illustrations of the book →')}</a></p>` : ''}` : ''}
      <p class="small bk-rep">${reportLinks(w.label, [`${T('Книга', 'Book')}: ${w.label} (${w.id})`, `${SITE_URL}#book-${toH(w.id)}`])}</p>
    </div></section>`;
    document.getElementById('bkCite').addEventListener('click', () => citeDialog(w, 0));
    const startBtn = V.querySelector('[data-start]'); if (startBtn) startBtn.addEventListener('click', (e) => { e.preventDefault(); const P = POS(); delete P[id]; LS.set('is:pos', P); location.hash = 'book-' + toH(id) + '-read'; });
    if (startBtn) startBtn.setAttribute('href', `#book-${toH(id)}-read`);
    if (r && r.stops.length > 1) {
      const el = document.getElementById('bkMap');
      const B0 = r.stops.filter((s) => s[2] != null), xs = B0.map((s) => (s[2] < -100 ? s[2] + 360 : s[2])), ys = B0.map((s) => s[3]);
      const pad = (a, b, k) => [Math.min(...a) - k, Math.max(...a) + k];
      const [lx0, lx1] = pad(xs, xs, 4), [ly0, ly1] = pad(ys, ys, 3);
      try {
        if (!window.Atlas2) await new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'assets/atlas2.js?v=109'; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
        if (!el.isConnected) return;
        const pv = await window.Atlas2.preview(el, {routes: [r0], works, ind: [], areaGeo: null, bounds: [[lx0, ly0], [lx1, ly1]], onWork: () => { location.hash = 'atlas?work=' + id; }});
        setDestroy(() => pv.destroy());
      } catch (e) { el.remove(); }
    }
  }

  // ===================================================== читалка =====================================================
  const RDEF = {fs: 19, lh: 1.7, ff: 'serif', th: 'site', wd: 'n', g: true, pl: false, pid: false, pg: true, only: false};
  async function reader(id, par, resume) {
    const [works, groups, routes, B] = await Promise.all([get('works.json'), get('groups.json'), getRoutes(), get('books.json').catch(() => ({}))]);
    const w = works.find((x) => x.id === id); if (!w) return library();
    const b = B[id] || {}, BK = await get('books/' + id + '.json').catch(() => ({toc: [], skip: []}));
    const SKIP = new Set(BK.skip || []);
    // абзацы, разорванные границей страницы: продолжение показывается внутри головного абзаца (номер продолжения сохраняется как якорь);
    // служебные строки — оглавления, предметные указатели, колонтитулы — приглушены
    const JOIN = BK.join || {}, AUX = new Set(BK.aux || []), EDN = BK.ednote || {};
    const joinedText = (n) => [n, ...(CONTS[n] || [])].map((x) => (PARA[IDX[x]] || [])[4] || '').filter(Boolean).reduce((a, t) => (!a ? t : /[^-]-\s*$/.test(a) ? a.replace(/-\s*$/, '') + t.trimStart() : a.trimEnd() + ' ' + t.trimStart()), '');
    const CONTS = {}; Object.entries(JOIN).sort((a, z) => a[0].localeCompare(z[0])).forEach(([c, h]) => (CONTS[h] ||= []).push(c));
    const GN = Object.fromEntries(groups.map((g) => [g.id, g.name])), GE = Object.fromEntries(groups.map((g) => [g.id, EN ? g.name_en : g.name]));
    const r0 = routes.find((x) => x.work === id);
    const S = {...RDEF, ...LS.get('is:reader', {})};
    const saveS = () => LS.set('is:reader', S);
    const ico = {toc: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 5h14M3 10h14M3 15h9"/></svg>', find: '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5.5"/><path d="m13 13 4.5 4.5"/></svg>',
      aa: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M2 16 6.5 4 11 16M3.7 12h5.6M12 16l3-8 3 8M12.9 13.6h4.2"/></svg>', scan: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 2h7l4 4v12H5zM12 2v4h4M8 10h5M8 13h5"/></svg>',
      map: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M2 5l5-2 6 2 5-2v12l-5 2-6-2-5 2zM7 3v12M13 5v12"/></svg>', cite: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 11c0-4 2-6 5-7M4 11h4v5H4zM11 11c0-4 2-6 5-7M11 11h4v5h-4z"/></svg>'};
    V.innerHTML = `<section class="rdx" id="rdx">
      <div class="rd-top"><div class="wrap rd-top-in">
        <h1 class="sr-only rd-h1" data-noi18n>${esc(w.label)}. <span lang="${esc(w.lang)}">${esc(w.title_short || w.title || '')}</span> — ${T('чтение', 'reading')}</h1>
        <a class="rd-back" href="#book-${toH(id)}" title="${T('К странице книги', 'To the book page')}">← <span>${esc(w.label)}</span></a>
        <span class="rd-ttl" lang="${esc(w.lang)}" data-noi18n>${esc(w.title_short || '')}</span>
        <div class="rd-tools" role="toolbar" aria-label="${T('Инструменты чтения', 'Reading tools')}">
          <button data-d="toc" title="${T('Оглавление', 'Contents')}">${ico.toc}<span>${T('Оглавление', 'Contents')}</span></button>
          <button data-d="find" title="${T('Поиск в книге', 'Search in the book')}">${ico.find}<span>${T('Поиск', 'Search')}</span></button>
          <button data-d="aa" title="${T('Вид текста', 'Text display')}">${ico.aa}<span>${T('Вид', 'Display')}</span></button>
          <button id="scanBtn" hidden aria-pressed="false" title="${T('Скан страницы рядом с текстом', 'Scanned page beside the text')}">${ico.scan}<span>${T('Скан', 'Scan')}</span></button>
          <button id="mapBtn" aria-pressed="false" title="${T('Карта маршрута рядом с текстом', 'Route map beside the text')}">${ico.map}<span>${T('Карта', 'Map')}</span></button>
          <button id="citeBtn" title="${T('Цитировать абзац, который читается сейчас', 'Cite the paragraph being read')}">${ico.cite}<span>${T('Цитировать', 'Cite')}</span></button>
        </div></div>
        <div class="rd-prog" aria-hidden="true"><i id="rdBar"></i></div>
      </div>
      <div class="wrap"><div class="rd" id="rd">
        <div class="rd-main">
          <div id="rdNote"></div>
          <div class="text rd-text" id="txt" lang="${esc(w.lang)}" data-noi18n><p class="mute">${T('Загрузка текста…', 'Loading the text…')}</p></div>
          <div class="rd-end" id="rdEnd" hidden><p>${T('Конец книги.', 'End of the book.')}</p><p><a href="#book-${toH(id)}">${T('К странице книги', 'To the book page')}</a> · <a href="#library">${T('В библиотеку', 'To the library')}</a></p><p class="small" id="repLn"></p></div>
        </div>
        <figure class="scan" id="scan" hidden aria-live="polite"></figure>
        <figure class="bookmap" id="bmap" hidden data-noi18n></figure>
      </div></div>
      <aside class="rd-drawer" id="drw" hidden aria-label="${T('Панель читалки', 'Reader panel')}"><div class="rd-dh"><b id="drwT"></b><button class="rd-x" id="drwX" aria-label="${T('Закрыть', 'Close')}">×</button></div><div class="rd-db" id="drwB"></div></aside>
      <div class="rd-pop" id="ppop" hidden role="menu"></div>
      <div class="rd-toast" id="rdToast" hidden></div>
    </section>`;
    const $ = (i) => document.getElementById(i);
    const rdx = $('rdx'), txtEl = $('txt');
    const applyS = () => {
      rdx.style.setProperty('--rd-fs', S.fs + 'px'); rdx.style.setProperty('--rd-lh', S.lh);
      rdx.dataset.ff = S.ff; rdx.dataset.th = S.th; rdx.dataset.wd = S.wd;
      rdx.classList.toggle('no-g', !S.g); rdx.classList.toggle('show-pl', S.pl); rdx.classList.toggle('show-pid', S.pid); rdx.classList.toggle('no-pg', !S.pg);
    };
    applyS();
    let T0;
    try { T0 = await (C['t:' + id] ||= fetch('texts/' + id + '.json').then((x) => x.json())); } catch (e) { txtEl.innerHTML = `<p class="mute">${T('Текст не найден.', 'Text not found.')}</p>`; return; }
    const PARA = T0.p.filter((p) => !SKIP.has(p[0]) && (p[4].match(/\p{L}/gu) || []).length >= 4);
    const IDX = Object.fromEntries(PARA.map((p, i) => [p[0], i]));
    const notes = [];
    if (SKIP.size) notes.push(T(`Служебный текст оцифровщика в начале книги скрыт (${SKIP.size} абз.).`, `The digitiser’s boilerplate at the start of the book is hidden (${SKIP.size} para.).`));
    if (b.ocr === 'fair') notes.push(T('Текст получен автоматическим распознаванием скана и местами содержит ошибки — сверяйте со сканом страницы (кнопка «Скан»).', 'The text was produced by optical character recognition and contains errors in places — check against the scanned page (the “Scan” button).'));
    $('rdNote').innerHTML = notes.length ? `<p class="rd-note small">${notes.map(esc).join(' ')}</p>` : '';
    // страницы сканов Internet Archive: [номер абзаца, том, страница]
    let PG = null; if (b.scan !== false) try { const r = await fetch('data/pages/' + id + '.json', {cache: 'no-cache'}); if (r.ok) PG = await r.json(); } catch (e) { PG = null; }
    const pageOf = (n) => { if (!PG) return null; const k = +n; let lo = 0, hi = PG.s.length - 1, a = null; while (lo <= hi) { const m = (lo + hi) >> 1; if (PG.s[m][0] <= k) { a = m; lo = m + 1; } else hi = m - 1; } return a == null ? PG.s[0] : PG.s[a]; };
    const starts = new Set(PG ? PG.s.map((x) => x[0]) : []);
    const PM = {}; try { const r = await fetch('data/geo/' + id + '.json'); if (r.ok) (await r.json()).m.forEach(([n, pl, a, z]) => (PM[n] ||= []).push([a, z, pl])); } catch (e) {}

    // ---------- текст ----------
    // титульные листы, штампы библиотек, экслибрисы: короткие абзацы до первого абзаца связного текста (от 40 слов)
    // не скрываются, а сворачиваются в один блок, чтобы чтение начиналось с текста автора
    const FRONT = (() => { const k = PARA.findIndex((p) => p[1] === 't' && p[4].split(/\s+/).length >= 40); return k > 3 && k < 120 ? new Set(PARA.slice(0, k).map((p) => p[0])) : new Set(); })();
    const render = () => {
      const at = {};
      const html = PARA.filter((p) => !S.only || p[3] || p[1] === 'h').map((p) => {
        const [n, type, , sib, text, ms] = p; let out = '', pos = 0;
        ms.map(([a, z, g]) => [a, z, 0, g]).concat((PM[+n] || []).map(([a, z, pl]) => [a, z, 1, pl])).sort((x, y) => x[0] - y[0] || x[2] - y[2]).forEach(([a, z, k, g]) => { if (a < pos) return;
          out += esc(text.slice(pos, a)) + (k ? `<span class="plm" data-pl="${esc(g)}">${esc(text.slice(a, z))}</span>` : `<mark class="${hg && GN[g] === hg ? 'sel' : ''}" title="${esc(GE[g] || GN[g] || g)}">${esc(text.slice(a, z))}</mark>`); pos = z; });
        out += esc(text.slice(pos));
        const pg = starts.has(+n) ? pageOf(n) : null;
        const mk = pg ? `<a class="pgm" href="https://archive.org/details/${encodeURIComponent(PG.v[pg[1]])}/page/n${pg[2]}/mode/1up" target="_blank" rel="noopener" data-v="${pg[1]}" data-n="${pg[2]}" title="${T('Страница скана в Internet Archive', 'Scanned page in the Internet Archive')}">${PG.v.length > 1 ? T('т.', 'v.') + (pg[1] + 1) + ' ' : ''}${T('с.', 'p.')} ${pg[2] + 1}</a>` : '';
        if (JOIN[n]) return `\u0001${JOIN[n]}\u0002<span id="p${n}" class="jc${sib ? ' sib' : ''}"><button class="pid" data-p="${n}" aria-label="${T('Абзац', 'Paragraph')} ${+n} (${T('продолжение после разрыва страницы', 'continued after a page break')}): ${T('ссылка, цитирование', 'link, citation')}">${+n}</button>${mk}${out}</span>`;
        return `${FRONT.has(n) && n === [...FRONT][0] ? `<details class="rd-front" id="rdFront"><summary>${(b.ocr === 'pg' ? T('Титульный лист, посвящение', 'Title page, dedication') : T('Титульные листы, штампы библиотек, посвящение', 'Title pages, library stamps, dedication'))} (${FRONT.size} ${T('абз.', 'para.')})</summary>` : ''}<p id="p${n}" class="${type === 'h' ? 'h' : ''}${sib ? ' sib' : ''}${AUX.has(n) ? ' aux' : ''}${EDN[n] ? ' ednote' : ''}"><button class="pid" data-p="${n}" aria-label="${T('Абзац', 'Paragraph')} ${+n}: ${T('ссылка, цитирование', 'link, citation')}">${+n}</button>${mk}${EDN[n] ? `<span class="edn-by" lang="${EN ? 'en' : 'ru'}">${esc(T(EDN[n][0], EDN[n][1]))}</span>` : ''}${out}</p>${FRONT.has(n) && n === [...FRONT][FRONT.size - 1] ? '</details>' : ''}`;
      }).reduce((acc, h) => {
        // продолжение вставляется в головной абзац (между ними могут стоять сноски и подписи к иллюстрациям — они остаются после абзаца)
        if (h[0] !== '\u0001') { const m = h.match(/<p id="p(\d+)"/); if (m) at[m[1]] = acc.length; acc.push(h); return acc; }
        const e = h.indexOf('\u0002'), hd = h.slice(1, e), c = h.slice(e + 1), i = at[hd], k = i != null ? acc[i].lastIndexOf('</p>') : -1;
        if (k >= 0) acc[i] = acc[i].slice(0, k) + ' ' + c + acc[i].slice(k); else acc.push(`<p>${c}</p>`); return acc; }, []).join('');
      txtEl.innerHTML = html || `<p class="mute">${T('Нет абзацев.', 'No paragraphs.')}</p>`;
      $('rdEnd').hidden = false;
      if (q) markQuery();
      watch(); if (mapOn) { curP = null; watchMap(); }
    };
    let hg = '', q = '';
    // подсветка запроса поиска: обходит текстовые узлы, не ломая разметку народов и мест
    const markQuery = () => {
      txtEl.querySelectorAll('mark.q').forEach((m) => m.replaceWith(...m.childNodes)); txtEl.normalize();
      if (q.length < 3) return;
      const re = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
      const tw = document.createTreeWalker(txtEl, NodeFilter.SHOW_TEXT, {acceptNode: (n) => (n.parentElement.closest('.pid,.pgm') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT)});
      const nodes = []; while (tw.nextNode()) nodes.push(tw.currentNode);
      for (const n of nodes) { const t = n.nodeValue; re.lastIndex = 0; if (!re.test(t)) continue; re.lastIndex = 0;
        const f = document.createDocumentFragment(); let last = 0, m;
        while ((m = re.exec(t))) { f.append(t.slice(last, m.index)); const k = document.createElement('mark'); k.className = 'q'; k.textContent = m[0]; f.append(k); last = m.index + m[0].length; }
        f.append(t.slice(last)); n.replaceWith(f); }
    };

    // ---------- позиция чтения ----------
    const anchorP = () => { const ps = [...txtEl.querySelectorAll('p[id]')]; const y = innerHeight * 0.3; return ps.find((el) => el.getBoundingClientRect().bottom > y) || ps[0]; };
    // абзац, к которому пришёл читатель (по ссылке -pNNNNN или переходом внутри книги): пока он на экране,
    // «Цитировать» и «Сообщить об ошибке» относятся к нему, а не к верхнему абзацу экрана
    let pinP = null;
    const onScreen = (el) => { if (!el || !el.isConnected) return false; const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; };
    const curPara = () => { const a = onScreen(pinP) ? pinP : (curP || anchorP()); return a ? +a.id.slice(1) : 0; };
    let posT = 0;
    const onScroll = () => {
      if (!txtEl.isConnected) return; const a = anchorP(); if (!a) return;
      const i = IDX[a.id.slice(1)] ?? 0, p = (100 * i) / Math.max(1, PARA.length - 1);
      $('rdBar').style.width = p.toFixed(1) + '%';
      clearTimeout(posT); posT = setTimeout(() => { const P = POS(); P[id] = {p: a.id.slice(1), pct: p, t: Date.now()}; LS.set('is:pos', P); repUpd(); tocCur(); }, 500);
    };
    addEventListener('scroll', onScroll, {passive: true});
    const goPara = (n, pl, smooth = true) => { const el = document.getElementById('p' + String(n).padStart(5, '0')); if (!el) return false; const fd = el.closest('details'); if (fd) fd.open = true;
      el.scrollIntoView({block: 'start', behavior: smooth && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'auto'});
      el.classList.add('hit'); setTimeout(() => el.classList.remove('hit'), 1800); pinP = el;
      if (pl) el.querySelectorAll(`.plm[data-pl="${CSS.escape(pl)}"]`).forEach((m) => { m.classList.add('flash'); setTimeout(() => m.classList.remove('flash'), 1600); }); return true; };
    const toast = (h, ms = 5000) => { const t = $('rdToast'); t.innerHTML = h; t.hidden = false; clearTimeout(t._t); t._t = setTimeout(() => (t.hidden = true), ms); };
    // один раз: как открыть похожие места у других авторов (смысловой слой)
    if (!LS.get('is:simtip')) { LS.set('is:simtip', 1); setTimeout(() => { if ($('rdToast') && $('rdToast').hidden) toast(T('<b>Совет.</b> Наведите на абзац — слева появится его номер. Нажмите на номер → «≈ Похожие у других авторов»: как то же описали другие путешественники, на любом языке.', '<b>Tip.</b> Hover over a paragraph — its number appears on the left. Click it → “≈ Similar passages by other authors”: how other travellers described the same thing, in any language.'), 12000); }, 2500); }

    // ---------- скан рядом с текстом ----------
    let scanOn = false, shown = '';
    const scanEl = $('scan'), btn = $('scanBtn');
    const showScan = (v, n) => {
      if (!scanOn || !PG) return; const key = v + ':' + n; if (key === shown) return; shown = key;
      const ia = PG.v[v], url = `https://archive.org/details/${encodeURIComponent(ia)}/page/n${n}/mode/1up`;
      scanEl.innerHTML = `<div class="scan-bar"><button type="button" data-s="-1" aria-label="${T('Предыдущая страница', 'Previous page')}">←</button><span class="small">${T('страница скана', 'scan page')} ${n + 1}${PG.v.length > 1 ? T(', том ', ', vol. ') + (v + 1) : ''}</span><button type="button" data-s="1" aria-label="${T('Следующая страница', 'Next page')}">→</button><button type="button" class="x" aria-label="${T('Закрыть скан', 'Close the scan')}">×</button></div>
        <a href="${url}" target="_blank" rel="noopener" class="scan-img"><span class="small mute">${T('Загрузка скана…', 'Loading the scan…')}</span><img alt="${T('Скан страницы', 'Scan of page')} ${n + 1}" src="https://archive.org/download/${encodeURIComponent(ia)}/page/n${n}_w900.jpg" onload="this.previousElementSibling.remove()" onerror="this.previousElementSibling.textContent='${T('Скан не загрузился — откройте страницу в Internet Archive', 'The scan did not load — open the page in the Internet Archive')}'"></a>
        <figcaption class="small mute"><a href="${url}" target="_blank" rel="noopener">${T('Открыть в Internet Archive', 'Open in the Internet Archive')}</a> · ${T('соответствие страницы тексту установлено автоматически', 'the page was matched to the text automatically')}</figcaption>`;
      scanEl.querySelectorAll('[data-s]').forEach((x) => x.addEventListener('click', () => showScan(v, Math.max(0, n + +x.dataset.s))));
      scanEl.querySelector('.x').addEventListener('click', () => toggleScan(false));
    };
    let io = null;
    const watch = () => {
      if (io) io.disconnect(); if (!scanOn) return;
      io = new IntersectionObserver((es) => { const e = es.filter((x) => x.isIntersecting).sort((a, z) => a.boundingClientRect.top - z.boundingClientRect.top)[0]; if (e) { const pg = pageOf(e.target.id.slice(1)); if (pg) showScan(pg[1], pg[2]); } }, {rootMargin: '-20% 0px -60% 0px'});
      txtEl.querySelectorAll('p[id]').forEach((el) => io.observe(el));
    };
    const toggleScan = (on) => {
      const a = anchorP(); scanOn = on; shown = ''; btn.classList.toggle('on', on); btn.setAttribute('aria-pressed', on); scanEl.hidden = !on;
      $('rd').classList.toggle('with-scan', on);
      if (a) a.scrollIntoView({block: 'center'});
      if (on) { const pg = pageOf(a ? a.id.slice(1) : (PG.s[0] || [0])[0]); if (pg) showScan(pg[1], pg[2]); setTimeout(watch, 400); } else watch();
    };
    if (PG) { btn.hidden = false; btn.addEventListener('click', () => { if (!scanOn && mapOn) toggleMap(false); toggleScan(!scanOn); }); }

    // ---------- карта рядом с текстом ----------
    let mapOn = false, RD = null, vis = new Set(), io2 = null, rafR = 0, curP = null;
    const mapEl = $('bmap'), mbtn = $('mapBtn');
    const plOf = (el) => [...new Set((PM[+el.id.slice(1)] || []).map((x) => x[2]))];
    const track = () => { cancelAnimationFrame(rafR); rafR = requestAnimationFrame(() => {
      if (!mapOn || !RD) return; const y = innerWidth <= 960 ? mapEl.getBoundingClientRect().bottom + 48 : innerHeight * 0.4;
      const ps = [...vis].filter((el) => el.isConnected).sort((a, z) => a.getBoundingClientRect().top - z.getBoundingClientRect().top);
      const cur = ps.find((el) => el.getBoundingClientRect().bottom > y) || ps[ps.length - 1]; if (!cur) return;
      if (curP !== cur) { curP && curP.classList.remove('cur'); cur.classList.add('cur'); curP = cur; }
      RD.setPara(+cur.id.slice(1), plOf(cur));
    }); };
    const watchMap = () => { if (io2) io2.disconnect(); vis = new Set(); if (!mapOn) return;
      io2 = new IntersectionObserver((es) => { es.forEach((e) => (e.isIntersecting ? vis.add(e.target) : vis.delete(e.target))); track(); });
      txtEl.querySelectorAll('p[id]').forEach((el) => io2.observe(el)); };
    addEventListener('scroll', track, {passive: true});
    const toggleMap = async (on) => {
      const a = anchorP(); mapOn = on; mbtn.classList.toggle('on', on); mbtn.setAttribute('aria-pressed', on); mapEl.hidden = !on;
      $('rd').classList.toggle('with-map', on); try { localStorage.setItem('bookmap', on ? '1' : '0'); } catch (e) {}
      if (a) a.scrollIntoView({block: 'center'});
      if (!on) { if (RD) { RD.destroy(); RD = null; } if (curP) { curP.classList.remove('cur'); curP = null; } watchMap(); return; }
      if (scanOn) toggleScan(false);
      if (!window.Atlas2) await new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'assets/atlas2.js?v=109'; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
      if (!mapOn) return;
      RD = await window.Atlas2.reader(mapEl, {work: id, route: r0, PL: Object.fromEntries((await get('places.json')).map((p) => [p.id, p])), bookgeo: (await get('bookgeo.json'))[id], period: w.period,
        onClose: () => toggleMap(false),
        onStop: (i) => { const s = r0.stops[i]; if (s && s[4]) goPara(+s[4].split('_p')[1], s[0]); },
        onPlace: (pl) => { const ns = Object.keys(PM).map(Number).filter((k) => PM[k].some((x) => x[2] === pl)).sort((a, z) => a - z); if (!ns.length) return; const c = curP ? +curP.id.slice(1) : 0; goPara(ns.find((k) => k > c) ?? ns[0], pl); }});
      if (!mapOn) { RD.destroy(); RD = null; return; }
      watchMap(); track();
    };
    mbtn.addEventListener('click', () => toggleMap(!mapOn));
    txtEl.addEventListener('mouseover', (e) => { if (!RD) return; const m = e.target.closest('.plm'); RD.hover(m ? m.dataset.pl : null); });

    // ---------- цитирование и меню абзаца ----------
    $('citeBtn').addEventListener('click', () => citeDialog(w, curPara()));
    const repUpd = () => { if (!txtEl.isConnected) return; const n = curPara(); $('repLn').innerHTML = reportLinks(`${w.label}, ${T('абз.', 'para.')} ${n}`, [`${T('Книга', 'Book')}: ${w.label} (${w.id})`, `${T('Абзац', 'Paragraph')}: ${n}`, `${SITE_URL}#book-${toH(w.id)}-p${pad5(n)}`]); };
    const pop = $('ppop');
    const closePop = () => { pop.hidden = true; };
    txtEl.addEventListener('click', (e) => {
      const a = e.target.closest('a.pgm'); if (a && !e.metaKey && !e.ctrlKey) { e.preventDefault(); if (!scanOn) toggleScan(true); showScan(+a.dataset.v, +a.dataset.n); return; }
      const pb = e.target.closest('button.pid'); if (!pb) return;
      const n = JOIN[pb.dataset.p] || pb.dataset.p, url = `${SITE_URL}#book-${toH(id)}-p${n}`, pg = pageOf(n), r = pb.getBoundingClientRect();
      pop.innerHTML = `<p class="small mute">${T('Абзац', 'Paragraph')} ${+n}${pg ? ` · ${T('с.', 'p.')} ${pg[2] + 1}${(() => { const c = CONTS[n]; const q = c && pageOf(c[c.length - 1]); return q && q[1] === pg[1] && q[2] > pg[2] ? '–' + (q[2] + 1) : ''; })()} ${T('скана', 'of the scan')}` : ''}</p>
        <button role="menuitem" data-a="link">${I('link')}<span class="lbl">${T('Скопировать ссылку на абзац', 'Copy a link to the paragraph')}</span></button><button role="menuitem" data-a="cite">${I('cite')}${T('Цитировать абзац', 'Cite the paragraph')}</button>${window.Excerpts ? `<button role="menuitem" data-a="xc">${I('star')}<span class="lbl">${Excerpts.has(id, n) ? T('Убрать из выписок', 'Remove from excerpts') : T('В выписки', 'Add to excerpts')}</span></button>` : ''}
        <button role="menuitem" data-a="sim">${I('similar')}${T('Похожие у других авторов', 'Similar passages by other authors')}</button>${pg ? `<button role="menuitem" data-a="scan">${I('scan')}${T('Показать скан страницы', 'Show the scanned page')}</button>` : ''}<a role="menuitem" class="btn" href="${esc(reportHref(n))}" target="_blank" rel="noopener">${I('flag')}${T('Сообщить об ошибке в тексте', 'Report an error in the text')}</a>`;
      pop.hidden = false; pop.style.top = (scrollY + r.bottom + 6) + 'px'; pop.style.left = Math.max(8, Math.min(innerWidth - 300, r.left)) + 'px';
      pop.querySelector('[data-a="link"]').onclick = async (ev) => { const lb = ev.currentTarget.querySelector('.lbl'); try { await navigator.clipboard.writeText(url); lb.textContent = T('Ссылка скопирована', 'Link copied'); } catch (x) { lb.textContent = url; } setTimeout(closePop, 900); };
      pop.querySelector('[data-a="cite"]').onclick = () => { closePop(); citeDialog(w, +n); };
      const xb = pop.querySelector('[data-a="xc"]'); if (xb) xb.onclick = () => { const on = Excerpts.toggle({w: id, p: n, txt: joinedText(n), q: T('читалка', 'reader')}); xb.querySelector('.lbl').textContent = on ? T('Добавлено в выписки', 'Added to excerpts') : T('Убрано из выписок', 'Removed from excerpts'); setTimeout(closePop, 700); };
      pop.querySelector('[data-a="sim"]').onclick = () => { closePop(); simP = n; drwMode = ''; openD('sim'); };
      const sb = pop.querySelector('[data-a="scan"]'); if (sb) sb.onclick = () => { closePop(); if (!scanOn) toggleScan(true); showScan(pg[1], pg[2]); };
      pop.querySelector('button').focus();
    });
    const reportHref = (n) => { const d = document.createElement('div'); d.innerHTML = reportLinks(`${w.label}, ${T('абз.', 'para.')} ${+n}`, [`${T('Книга', 'Book')}: ${w.label} (${w.id})`, `${T('Абзац', 'Paragraph')}: ${+n}`, `${SITE_URL}#book-${toH(w.id)}-p${n}`]); return d.querySelector('a').href; };
    const docClick = (e) => { if (!pop.hidden && !pop.contains(e.target) && !e.target.closest('button.pid')) closePop(); };
    document.addEventListener('click', docClick);

    // ---------- панель: оглавление, поиск, вид ----------
    const drw = $('drw'); let drwMode = '', simP = null;
    const tocCur = () => { if (drwMode !== 'toc' || !BK.toc.length) return; const c = curPara(); let k = -1; BK.toc.forEach((e, i) => { if (+e.p <= c) k = i; }); drw.querySelectorAll('.rd-toc a').forEach((a, i) => a.classList.toggle('cur', i === k)); };
    const openD = (m) => {
      if (drwMode === m && !drw.hidden) return closeD();
      drwMode = m; drw.hidden = false; rdx.classList.add('d-open');
      document.querySelectorAll('[data-d]').forEach((x) => x.classList.toggle('on', x.dataset.d === m));
      const tb = $('drwB');
      if (m === 'toc') {
        $('drwT').textContent = T('Оглавление', 'Contents');
        tb.innerHTML = BK.toc.length ? `<ol class="rd-toc">${BK.toc.map((e) => `<li><a href="#" data-p="${e.p}"><span>${esc(e.n)}</span>${e.t ? ` <span lang="${esc(w.lang)}">${esc(e.t)}</span>` : ''}</a></li>`).join('')}</ol><p class="small mute">${T('Собрано автоматически по заголовкам глав.', 'Compiled automatically from chapter headings.')}</p>`
          : `<p class="small">${T('В этой книге главы не размечены. Перейти к части книги:', 'Chapters are not marked in this book. Go to a part of the book:')}</p><div class="rd-jump">${[0, 10, 20, 30, 40, 50, 60, 70, 80, 90].map((x) => `<button data-pct="${x}">${x} %</button>`).join('')}</div>`;
        tb.querySelectorAll('[data-p]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); if (S.only) { S.only = false; saveS(); render(); } goPara(a.dataset.p, null, false); if (innerWidth <= 960) closeD(); }));
        tb.querySelectorAll('[data-pct]').forEach((a) => a.addEventListener('click', () => { const p = PARA[Math.floor((+a.dataset.pct / 100) * (PARA.length - 1))]; if (S.only) { S.only = false; saveS(); render(); } goPara(p[0], null, false); if (innerWidth <= 960) closeD(); }));
        tocCur();
      } else if (m === 'find') {
        $('drwT').textContent = T('Поиск в книге', 'Search in the book');
        tb.innerHTML = `<input type="search" id="fq" value="${esc(q)}" placeholder="${T('слово или фраза, от 3 букв', 'word or phrase, 3+ letters')}" aria-label="${T('Поиск в книге', 'Search in the book')}"><p class="small mute" id="fqn"></p><p class="small" id="fqAll"></p><ol class="rd-hits" id="fqh"></ol>`;
        const run = () => { q = $('fq').value.trim(); markQuery(); const hits = [];
          if (q.length >= 3) { const re = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'); for (const p of PARA) { const t = p[4], m = t.search(re); if (m >= 0) { hits.push([p[0], t.slice(Math.max(0, m - 60), m), t.slice(m, m + q.length), t.slice(m + q.length, m + q.length + 80)]); if (hits.length >= 300) break; } } }
          $('fqAll').innerHTML = q.length >= 3 ? `<a href="#concordance?m=w&q=${encodeURIComponent(q.includes(' ') ? '"' + q + '"' : q)}">${T('Искать во всём корпусе (конкорданс) →', 'Search the whole corpus (concordance) →')}</a>` : '';
          $('fqn').textContent = q.length < 3 ? '' : hits.length ? T(`Абзацев с совпадениями: ${hits.length}${hits.length >= 300 ? '+' : ''}`, `Paragraphs with matches: ${hits.length}${hits.length >= 300 ? '+' : ''}`) : T('Ничего не найдено.', 'Nothing found.');
          $('fqh').innerHTML = hits.map(([n, a, m, z]) => `<li><a href="#" data-p="${n}"><span class="mute small">${T('абз.', 'para.')} ${+n}</span> …${esc(a)}<mark>${esc(m)}</mark>${esc(z)}…</a></li>`).join('');
          $('fqh').querySelectorAll('[data-p]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); if (S.only) { S.only = false; saveS(); render(); } goPara(a.dataset.p, null); if (innerWidth <= 960) closeD(); })); };
        let tm; $('fq').addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(run, 250); }); $('fq').focus(); if (q) run();
      } else if (m === 'sim') {
        $('drwT').textContent = T('Похожие у других авторов', 'Similar passages by other authors');
        tb.innerHTML = `<p class="small mute">${T('Загрузка…', 'Loading…')}</p>`;
        const n0 = simP || curPara();
        (async () => { await window.semLoad(); if (drwMode === 'sim') await window.Semantic.similarPanel(tb, window.semCtx(), id, n0); })().catch(() => { tb.innerHTML = `<p class="small">${T('Не удалось загрузить данные.', 'Could not load the data.')}</p>`; });
      } else if (m === 'aa') {
        $('drwT').textContent = T('Вид текста', 'Text display');
        const seg = (k, arr) => `<div class="seg rd-seg" data-k="${k}">${arr.map(([v, t]) => `<button data-v="${v}" class="${String(S[k]) === String(v) ? 'on' : ''}">${t}</button>`).join('')}</div>`;
        const chk = (k, t) => `<label class="chk"><input type="checkbox" data-c="${k}"${S[k] ? ' checked' : ''}> ${t}</label>`;
        tb.innerHTML = `<p class="rd-lab">${T('Размер шрифта', 'Font size')}</p><div class="rd-fs"><button data-fs="-1" aria-label="${T('Меньше', 'Smaller')}">A−</button><b>${S.fs}</b><button data-fs="1" aria-label="${T('Больше', 'Larger')}">A+</button></div>
          <p class="rd-lab">${T('Шрифт', 'Typeface')}</p>${seg('ff', [['serif', T('с засечками', 'serif')], ['sans', T('без засечек', 'sans-serif')]])}
          <p class="rd-lab">${T('Межстрочный интервал', 'Line spacing')}</p>${seg('lh', [[1.5, T('плотный', 'tight')], [1.7, T('обычный', 'normal')], [1.95, T('свободный', 'loose')]])}
          <p class="rd-lab">${T('Ширина колонки', 'Column width')}</p>${seg('wd', [['n', T('узкая', 'narrow')], ['w', T('широкая', 'wide')]])}
          <p class="rd-lab">${T('Фон', 'Background')}</p>${seg('th', [['site', T('как на сайте', 'as the site')], ['paper', T('бумага', 'paper')]])}
          <p class="rd-lab">${T('Показывать', 'Show')}</p>${chk('g', T('названия народов (подсветка)', 'names of peoples (highlight)'))}${chk('pl', T('названия мест (подчёркивание)', 'place names (underline)'))}${chk('pg', T('номера страниц скана', 'page numbers of the scan'))}${chk('pid', T('номера абзацев', 'paragraph numbers'))}
          <p class="rd-lab">${T('Текст', 'Text')}</p>${chk('only', T('только абзацы о Сибири', 'only paragraphs about Siberia'))}
          <p class="rd-lab">${T('Выделить народ', 'Emphasise a people')}</p><select id="hgSel"><option value="">—</option>${[...new Set(w.top_groups.map((g) => g[0]))].map((n) => `<option${n === hg ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select>
          <p class="small mute">${T('Настройки запоминаются в этом браузере.', 'Settings are remembered in this browser.')}</p>`;
        tb.querySelectorAll('[data-fs]').forEach((x) => x.addEventListener('click', () => { S.fs = Math.max(14, Math.min(26, S.fs + +x.dataset.fs)); tb.querySelector('.rd-fs b').textContent = S.fs; const a = anchorP(); saveS(); applyS(); if (a) a.scrollIntoView({block: 'center'}); }));
        tb.querySelectorAll('.rd-seg').forEach((sg) => sg.querySelectorAll('button').forEach((x) => x.addEventListener('click', () => { const k = sg.dataset.k; S[k] = k === 'lh' ? +x.dataset.v : x.dataset.v; sg.querySelectorAll('button').forEach((y) => y.classList.toggle('on', y === x)); const a = anchorP(); saveS(); applyS(); if (a) a.scrollIntoView({block: 'center'}); })));
        tb.querySelectorAll('[data-c]').forEach((x) => x.addEventListener('change', () => { const k = x.dataset.c; S[k] = x.checked; saveS(); applyS(); if (k === 'only') { const a = anchorP(); render(); if (a && document.getElementById(a.id)) document.getElementById(a.id).scrollIntoView({block: 'center'}); } }));
        $('hgSel').addEventListener('change', (e) => { hg = e.target.value; const a = anchorP(); render(); if (a && document.getElementById(a.id)) document.getElementById(a.id).scrollIntoView({block: 'center'}); });
      }
    };
    const closeD = () => { drw.hidden = true; drwMode = ''; rdx.classList.remove('d-open'); document.querySelectorAll('[data-d]').forEach((x) => x.classList.remove('on')); };
    document.querySelectorAll('[data-d]').forEach((x) => x.addEventListener('click', () => openD(x.dataset.d)));
    $('drwX').addEventListener('click', closeD);
    const onKey = (e) => { if (e.key === 'Escape') { if (!pop.hidden) closePop(); else if (!drw.hidden) closeD(); } };
    document.addEventListener('keydown', onKey);
    setDestroy(() => { clearTimeout(posT); removeEventListener('scroll', track); removeEventListener('scroll', onScroll); document.removeEventListener('click', docClick); document.removeEventListener('keydown', onKey); if (io2) io2.disconnect(); if (io) io.disconnect(); if (RD) RD.destroy(); });

    // ---------- старт ----------
    render();
    let target = par ? String(par).padStart(5, '0') : null;
    if (!target && resume) { const p = POS()[id]; if (p && p.p && IDX[p.p] != null && IDX[p.p] > 0) { target = p.p; setTimeout(() => toast(`${T('Продолжаем с абзаца', 'Continuing from paragraph')} ${+p.p}. <button class="lnk" id="fromStart">${T('Читать с начала', 'Read from the start')}</button>`, 7000), 300);
      setTimeout(() => { const f = $('fromStart'); if (f) f.onclick = () => { scrollTo(0, 0); $('rdToast').hidden = true; }; }, 350); } }
    if (target && SKIP.has(target)) target = null;
    if (target) { const el = document.getElementById('p' + target); if (el && el.closest('details')) el.closest('details').open = true; if (el) { el.scrollIntoView({block: 'center'}); if (par) el.classList.add('hit-on'); pinP = el; } else if (S.only) { S.only = false; render(); const e2 = document.getElementById('p' + target); if (e2) { e2.scrollIntoView({block: 'center'}); pinP = e2; } } }
    onScroll(); setTimeout(repUpd, 600);
    let fromMap = null; try { fromMap = sessionStorage.getItem('from:book-' + toH(id)); } catch (e) {}
    const wantMap = (fromMap && /^#atlas(\?|$)/.test(fromMap)) || (() => { try { return localStorage.getItem('bookmap') === '1'; } catch (e) { return false; } })();
    if (wantMap && innerWidth > 960) toggleMap(true);
  }
  return {library, bookPage, reader};
};
