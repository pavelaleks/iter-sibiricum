/* Страница «Аналитика» (#analytics). window.Analytics.render(V, ctx).
   Всё строится по выверенным данным сайта: works.json, groups.json, analytics.json, ngram_en.json, reuse.json.
   Разделы: корпус на шкале времени; народы по десятилетиям; кто о ком пишет; Ngram; характерные слова периодов;
   дискурсы (разрезы и примеры); темы; общие отрывки (пары книг и параллельное чтение).
   Каждая ячейка и каждое слово ведут в конкорданс, к книге или к карточке народа.
   Состояние разделов хранится в адресе: #analytics?hm=…&wm=…&ng=…&kw=…&dd=…&dc=…&td=…&rp=… */
window.Analytics = (() => {
  async function render(V, C) {
    const {get, esc, toH, fmt, EN, PER, NAT, getV} = C;
    const T = (ru, en) => (EN ? en : ru);
    const L = (s) => (EN ? (window.I18N_EN || {})[s] || LX[s] || s : s);   // подписи из данных
    const LX = {'Байкал, горы, ландшафт': 'Baikal, mountains, landscape', 'охота, медведь': 'hunting, bears', 'водка, торговцы и долги': 'vodka, traders and debts', 'весь корпус': 'whole corpus', 'женщины': 'women', 'мужчины': 'men', 'британцы против переводов': 'British authors vs translations'};
    const [A, works, groups, reuse, VF] = await Promise.all([get('analytics.json'), get('works.json'), get('groups.json'), get('reuse.json'), getV()]);
    const W = Object.fromEntries(works.map((w) => [w.id, w])); const G = Object.fromEntries(groups.map((g) => [g.id, g]));
    const gN = (id) => (EN ? G[id].name_en || G[id].name : G[id].name);
    const SA = !!(VF.sample_annotation && VF.sample_annotation.verified);
    const PK = Object.keys(PER);                                   // 'P1 до 1855' …
    const PC = {[PK[0]]: 'var(--p1)', [PK[1]]: 'var(--p2)', [PK[2]]: 'var(--p3)', [PK[3]]: 'var(--p4)', [PK[4]]: 'var(--p5)'};
    const perOf = (ru) => PK.find((k) => ru && ru.startsWith(PER[k])) || '';   // «до 1855 (Николай I…)» → 'P1 до 1855'
    const perShort = (k) => (PER[k] || k).replace('1856–1880', '1856–80').replace('1881–1904', '1881–04').replace('1905–1917', '1905–17').replace('1918–1930', '1918–30');
    // ячейка тепловой карты: доля тёмно-лазурного (--seq) и цвет текста с контрастом ≥ 4,5:1 (WCAG 1.4.3).
    // При 62–76% ни тёмный, ни белый текст не читается — такие значения сдвигаются к ближайшей границе.
    // Малые выборки: фон не выше 40%, пунктирная рамка (class="few") вместо прозрачности, которая гасила и текст.
    const cell = (a, few) => { let p = few ? Math.min(40, Math.sqrt(a) * 92) : Math.sqrt(a) * 92; if (p > 62 && p < 76) p = p < 69 ? 62 : 76;
      return {style: `background:color-mix(in srgb,var(--seq) ${p.toFixed(0)}%,transparent)`, inv: p >= 76, few}; };
    const q0 = new URLSearchParams(location.hash.split('?')[1] || '');
    const st = {hm: q0.get('hm') || 'indigenous', hs: q0.get('hs') || 'peak', hn: q0.get('hn') !== 'g', wm: q0.get('wm') || 'nat', ng: q0.get('ng') || '', kw: q0.get('kw') || PK[0], dd: q0.get('dd') || 'period', dc: q0.get('dc') || '', td: q0.get('td') || 'period', rk: q0.get('rk') || '', rp: q0.get('rp') || ''};
    const save = () => { const o = {}; const D = {hm: 'indigenous', hs: 'peak', wm: 'nat', kw: PK[0], dd: 'period', td: 'period'};
      Object.entries(st).forEach(([k, v]) => { if (k === 'hn') { if (!v) o.hn = 'g'; } else if (v && v !== D[k]) o[k] = v; });
      const s = new URLSearchParams(o).toString(); history.replaceState(null, '', '#analytics' + (s ? '?' + s : '')); };
    const seg = (id, opts, cur) => `<div class="seg an-seg" id="${id}" role="group">${opts.map(([v, t]) => `<button type="button" data-v="${esc(v)}" class="${v === cur ? 'on' : ''}" aria-pressed="${v === cur}">${t}</button>`).join('')}</div>`;
    const onSeg = (id, fn) => document.getElementById(id).addEventListener('click', (e) => { const b = e.target.closest('button[data-v]'); if (!b) return; [...b.parentNode.children].forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); fn(b.dataset.v); save(); });
    // OCR: знаки-артефакты (■, ^, _, * …) и номера сносок убираются из отрывков; в читалке текст дан как в источнике
    const clean = (s) => String(s || '').replace(/[■□▪●•®©¤¦§^_*|\\{}<>#@~`]+/g, ' ').replace(/\[\d+\]/g, '').replace(/\s+([;:,.!?])/g, '$1').replace(/([“„"«])\s+/g, '$1').replace(/\s{2,}/g, ' ').replace(/^[\s\]\[)(,.;:'"-]+(?=[A-Za-zÀ-ÿ])/, '').trim();
    const pidH = (pid) => { const [w, p] = pid.split('_p'); return `#book-${toH(w)}-p${p}`; };
    const cc = (o) => '#concordance?' + new URLSearchParams(Object.entries(o).filter(([, v]) => v)).toString();
    // подсказка
    let tip = document.getElementById('anTip'); if (!tip) { tip = document.createElement('div'); tip.id = 'anTip'; tip.className = 'an-tip'; tip.setAttribute('role', 'tooltip'); document.body.appendChild(tip); }
    const showTip = (e, html) => { tip.innerHTML = html; tip.style.display = 'block'; const r = tip.getBoundingClientRect(); let x = e.clientX + 14, y = e.clientY + 14; if (x + r.width > innerWidth - 8) x = e.clientX - r.width - 14; if (y + r.height > innerHeight - 8) y = e.clientY - r.height - 14; tip.style.left = Math.max(8, x) + 'px'; tip.style.top = Math.max(8, y) + 'px'; };
    const hideTip = () => { tip.style.display = 'none'; };
    const tipOn = (el) => { el.addEventListener('mousemove', (e) => { const t = e.target.closest('[data-tip]'); if (t) showTip(e, t.dataset.tip); else hideTip(); }); el.addEventListener('mouseleave', hideTip);
      // подсказка и для клавиатуры (WCAG 1.4.13): по фокусу показывается рядом с ячейкой, Esc закрывает
      el.addEventListener('focusin', (e) => { const t = e.target.closest('[data-tip]') || e.target.closest('td,g')?.querySelector('[data-tip]'); if (!t) return; const r = t.getBoundingClientRect(); showTip({clientX: r.right, clientY: r.bottom}, t.dataset.tip); });
      el.addEventListener('focusout', hideTip); el.addEventListener('keydown', (e) => { if (e.key === 'Escape') hideTip(); }); };
    const S = A.summary; const sib = works.reduce((s, w) => s + w.words_sib, 0);
    const langs = new Set(works.map((w) => w.lang)).size;
    const kpi = [[fmt(works.length), T('книг в корпусе', 'books in the corpus'), '#library'], [fmt(S.words_total / 1e6, 1) + T(' млн', 'M'), T('слов текста', 'words of text'), '#concordance?m=w'], [fmt(sib / 1e6, 1) + T(' млн', 'M'), T('слов — в абзацах о Сибири', 'words in paragraphs on Siberia'), '#scope'], [fmt(S.mentions_siberia), T('упоминаний народов и групп в Сибири', 'mentions of peoples and groups in Siberia'), '#concordance'], [fmt(groups.length), T('народов и групп', 'peoples and groups'), '#peoples'], [fmt(langs), T('языков источников', 'source languages'), '#library']];
    const NAV = [['an-corpus', T('Корпус', 'Corpus')], ['an-time', T('Народы во времени', 'Peoples over time')], ['an-who', T('Кто о ком пишет', 'Who writes about whom')], ['an-ngram', 'Ngram'], ['an-kw', T('Характерные слова', 'Distinctive words')], ['an-disc', T('Дискурсы', 'Discourses')], ['an-topics', T('Темы', 'Topics')], ['an-reuse', T('Общие отрывки', 'Shared passages')]].concat(SA ? [['analytics-eval', T('Оценки', 'Evaluations')]] : []);
    const H = (id, h, lead) => `<section class="an-sec" id="${id}"><div class="an-h"><h2>${h}</h2>${lead ? `<p>${lead}</p>` : ''}</div>`;

    V.innerHTML = `<section class="band an"><div class="wrap">
      <h1>${T('Аналитика', 'Analytics')}</h1>
      <p class="lede">${T('Количественный взгляд на корпус: кто, когда и куда ехал, о каких народах писали в разные десятилетия и авторы из разных стран, какими словами, о чём и с какими общими источниками. Все показатели считаются по абзацам о Сибири; любую клетку или слово можно открыть в конкордансе и прочитать сами тексты.', 'A quantitative view of the corpus: who travelled when and where, which peoples were written about in different decades and by authors from different countries, in what words, on what topics and with which shared sources. All figures are computed on paragraphs about Siberia; any cell or word opens in the concordance so that the texts themselves can be read.')}</p>
      <div class="an-kpi">${kpi.map(([n, t, h]) => `<a href="${h}"><b>${n}</b><span>${t}</span></a>`).join('')}</div>
      <nav class="an-nav" aria-label="${T('Разделы аналитики', 'Analytics sections')}">${NAV.map(([id, t]) => `<a href="#analytics-${id}" data-to="${id}">${t}</a>`).join('')}<a href="#analytics/motifs" class="an-ext">${T('Карта мотивов', 'Map of motifs')} →</a></nav>

      ${H('an-corpus', T('Корпус на шкале времени', 'The corpus on a timeline'), T('Каждая книга — отрезок от начала до конца поездки, по строкам — страна автора. Цвет — тип поездки, толщина — объём текста о Сибири. Нажмите на отрезок, чтобы открыть книгу.', 'Each book is a bar from the start to the end of the journey; rows are the author’s country. Colour is the type of journey, thickness is the amount of text on Siberia. Click a bar to open the book.'))}
        <div class="an-legend" id="tlL"></div><div class="an-chart" id="tl"></div>
        <div class="an-mini" id="tlM"></div></section>

      ${H('an-time', T('Народы во времени', 'Peoples over time'), T('Частота упоминаний на 1 млн слов текста о Сибири по десятилетиям поездок. Видно, когда тот или иной народ попадал в поле зрения европейцев: волны соответствуют маршрутам, экспедициям и событиям. Нажмите на название, чтобы открыть карточку народа, на клетку — чтобы прочитать абзацы.', 'Mentions per million words of text on Siberia, by decade of travel. It shows when each people came into European view: the waves follow routes, expeditions and events. Click a name to open the profile, a cell to read the paragraphs.'))}
        <div class="ctl">${seg('hmC', [['indigenous', T('Коренные народы', 'Indigenous peoples')], ['settler', T('Русские и переселенцы', 'Russians and settlers')], ['social', T('Ссыльные и другие', 'Exiles and others')], ['neighbour', T('Соседи и иностранцы', 'Neighbours and foreigners')]], st.hm)}
          ${seg('hmS', [['peak', T('по времени пика', 'by peak decade')], ['n', T('по числу упоминаний', 'by mentions')]], st.hs)}
          <label class="an-chk"><input type="checkbox" id="hmN"${st.hn ? ' checked' : ''}> ${T('цвет по строке', 'colour by row')}</label></div>
        <div class="scroll" id="hm"></div>
        <p class="small mute" id="hmF"></p></section>

      ${H('an-who', T('Кто о ком пишет', 'Who writes about whom'), T('Сколько раз народ упомянут на 10 тыс. слов текста о Сибири у авторов из разных стран, в разные периоды или при разных типах поездки. Цвет показывает, у кого внимание к народу выше. Бледные столбцы — меньше трёх книг: такие числа зависят от одного-двух авторов. Нажмите на клетку, чтобы открыть эти абзацы в конкордансе.', 'Mentions of a people per 10,000 words of text on Siberia, by authors from different countries, in different periods or on different types of journey. Colour shows who paid the most attention to the people. Pale columns have fewer than three books: their figures depend on one or two authors. Click a cell to open these paragraphs in the concordance.'))}
        <div class="ctl">${seg('wmD', [['nat', T('страна автора', 'author’s country')], ['per', T('период', 'period')], ['stay', T('тип поездки', 'type of journey')]], st.wm)}</div>
        <div class="scroll" id="wm"></div></section>

      ${H('an-ngram', T('Ngram: слова по годам', 'Ngram: words over time'), T('Частота на миллион слов в англоязычных абзацах о Сибири по году издания. Выберите набор или введите свои слова через запятую (до шести; сочетания — до трёх слов). Наведите на график, чтобы увидеть значения; нажмите на слово в легенде, чтобы открыть его в конкордансе.', 'Frequency per million words in English paragraphs on Siberia, by year of publication. Pick a set or type your own words separated by commas (up to six; phrases of up to three words). Hover over the chart to see the values; click a word in the legend to open it in the concordance.'))}
        <div class="chips an-pre" id="ngP"></div>
        <div class="ctl"><input type="text" id="ngq" list="ngl" aria-label="${T('Слова через запятую', 'Words separated by commas')}" style="min-width:min(100%,420px)"><datalist id="ngl"></datalist><label>${T('сглаживание', 'smoothing')} <select id="ngs"><option value="0">${T('нет', 'none')}</option><option value="5" selected>±5 ${T('лет', 'years')}</option><option value="10">±10 ${T('лет', 'years')}</option></select></label></div>
        <div class="an-chart" id="ngc"></div><div class="an-ngl" id="ngLg"></div></section>

      ${H('an-kw', T('Характерные слова', 'Distinctive words'), T('Слова, которые рядом с названиями коренных народов (±60 знаков) в книгах одного периода встречаются заметно чаще, чем в остальных книгах (англоязычные тексты, включая переводы; логарифмическое правдоподобие G², 25 самых значимых слов). Красная точка — частота в выбранной группе книг, светлая — в остальных, на 10 тыс. слов. Нажмите на слово, чтобы увидеть его контексты.', 'Words that occur noticeably more often near names of indigenous peoples (±60 characters) in the books of one period than in the other books (English texts, including translations; log-likelihood G², 25 most significant words). Red dot — frequency in the selected group of books, light dot — in the others, per 10,000 words. Click a word to see its contexts.'))}
        <div class="ctl">${seg('kwC', PK.map((k) => [k, esc(PER[k])]).concat([['brit', T('британцы и переводы', 'British vs translations')]]), st.kw)}</div>
        <div class="an-kw" id="kw"></div></section>

      ${H('an-disc', T('Дискурсы', 'Discourses'), T('Доля абзацев о коренных народах, где встречаются слова-маркеры одной из тем колониального письма (поиск по правилам на 9 языках; маркеры указывают на тему, а не на позицию автора). Точка — доля, отрезок — 95%-й интервал по книгам, пунктир — весь корпус. Выберите разрез, нажмите на панель — ниже появятся примеры.', 'Share of paragraphs on indigenous peoples containing marker words of a theme of colonial writing (rule-based search in 9 languages; markers indicate a theme, not the author’s position). Dot — share, bar — 95% interval by books, dashed line — whole corpus. Pick a breakdown; click a panel to see examples below.'))}
        <div class="ctl">${seg('ddD', [['period', T('период', 'period')], ['nat_group', T('страна автора', 'author’s country')], ['stay_type', T('тип поездки', 'type of journey')], ['gender', T('автор', 'author')]], st.dd)}</div>
        <div class="an-disc" id="dc"></div>
        <div class="an-ex" id="dcE"></div></section>

      ${H('an-topics', T('Темы абзацев о коренных народах', 'Topics of paragraphs on indigenous peoples'), T('Тематическая модель (NMF, 18 тем) по англоязычным абзацам. Число — доля темы в процентах; насыщенность цвета — сравнение внутри столбца. Нажмите на заголовок столбца, чтобы упорядочить темы, на ключевое слово — чтобы открыть его в конкордансе.', 'Topic model (NMF, 18 topics) on English paragraphs. The number is the share of the topic in per cent; colour intensity compares within a column. Click a column header to sort, a keyword to open it in the concordance.'))}
        <div class="ctl">${seg('tdD', [['period', T('по периодам', 'by period')], ['stay', T('по типу поездки', 'by type of journey')]], st.td)}</div>
        <div class="scroll" id="topT"></div>
        <p class="small">${T('Темы абзацев на всех языках корпуса, найденные по смыслу текста, — на', 'Topics of paragraphs in all languages of the corpus, found by meaning, are on the')} <a href="#analytics/motifs">${T('карте мотивов', 'map of motifs')} →</a></p></section>

      ${H('an-reuse', T('Общие отрывки', 'Shared passages'), T('Пары абзацев из разных книг с четырьмя и более общими фрагментами по 8 слов (англоязычные тексты). Слева — какие книги чаще всего повторяют более ранние; выберите пару, затем отрывок — оба текста откроются рядом, общие места выделены. Цитата это, общий источник или пересказ, решает чтение обоих отрывков. Вид совпадения определяется по правилу: названа ли фамилия автора-источника в абзаце, сноске или соседних абзацах; источник мог быть указан и в другом месте книги. Одинаковые пометки библиотек и каталоги издателей исключены.', 'Pairs of paragraphs from different books sharing four or more 8-word fragments (English texts). On the left: which books most often repeat earlier ones; pick a pair, then a passage — both texts open side by side with the shared wording highlighted. Whether it is a quotation, a common source or a paraphrase is decided by reading both passages. The kind of overlap is assigned by a rule: whether the source author’s surname appears in the paragraph, a footnote or the neighbouring paragraphs; the source may also be acknowledged elsewhere in the book. Identical library notices and publishers’ catalogues are excluded.'))}
        <div class="an-kpi an-kpi-s" id="rpK"></div>
        <div class="an-rp"><div><div class="an-rpl" id="rpL"></div></div><div id="rpD"></div></div>
        <p class="small mute">${T('Сеть всех заимствований и ссылок на предшественников — в разделе', 'The network of all borrowings and references to predecessors is in')} <a href="#links?m=i">${T('«Связи» → «На кого опираются»', 'Networks → “Whom they rely on”')}</a>. ${T('Знаки-артефакты распознавания (■, ^ и т. п.) в отрывках на этой странице скрыты; в читалке текст дан как в источнике.', 'OCR artefacts (■, ^ etc.) are hidden in the passages on this page; the reader shows the text as in the source.')}</p></section>

      ${SA ? `<section class="an-sec" id="analytics-eval">${C.evalHTML ? C.evalHTML() : ''}</section>` : ''}
    </div></section>`;

    // навигация по разделам: плавная прокрутка без смены маршрута; подсветка текущего раздела
    const nav = V.querySelector('.an-nav');
    nav.addEventListener('click', (e) => { const a = e.target.closest('a[data-to]'); if (!a) return; e.preventDefault(); document.getElementById(a.dataset.to)?.scrollIntoView({behavior: 'smooth', block: 'start'}); });
    const secs = NAV.map(([id]) => document.getElementById(id)).filter(Boolean);
    const io = new IntersectionObserver((es) => { es.forEach((en) => { if (en.isIntersecting) nav.querySelectorAll('a').forEach((a) => a.classList.toggle('on', a.dataset.to === en.target.id)); }); }, {rootMargin: '-30% 0px -60% 0px'});
    secs.forEach((s) => io.observe(s));
    const ros = [];
    const watch = (el, fn) => { fn(); let w0 = el.clientWidth; const ro = new ResizeObserver(() => { if (!document.body.contains(el)) { ro.disconnect(); return; } if (Math.abs(el.clientWidth - w0) > 4) { w0 = el.clientWidth; fn(); } }); ro.observe(el); ros.push(ro); };

    // ---------- 1. корпус на шкале времени ----------
    const STY = {transit: ['транзит', 'transit', '#3f7296'], expedition: ['экспедиция', 'expedition', '#3c7a5a'], sea: ['морское плавание', 'sea voyage', '#1d6a7a'], exile: ['ссылка, плен', 'exile, captivity', '#a3173a'], war: ['война, интервенция', 'war, intervention', '#9a6b1f'], resident: ['долгое проживание', 'long residence', '#6a5a9e'], other: ['компиляция', 'compilation', '#8e9aa6']};
    const styK = (w) => ({'транзит': 'transit', 'экспедиция': 'expedition', 'морское плавание': 'sea', 'ссылка': 'exile', 'плен': 'exile', 'война/интервенция': 'war', 'долгое проживание': 'resident'})[w.stay_ru] || 'other';
    document.getElementById('tlL').innerHTML = Object.entries(STY).filter(([k]) => works.some((w) => styK(w) === k)).map(([k, v]) => `<span><i style="background:${v[2]}"></i>${T(v[0], v[1])} <em>${works.filter((w) => styK(w) === k).length}</em></span>`).join('');
    const natOrd = Object.entries(works.reduce((a, w) => ((a[w.nat] = (a[w.nat] || 0) + 1), a), {})).sort((a, b) => b[1] - a[1]).map(([k]) => k);
    const natN = (k) => L(NAT[k] || k);
    const NS = {british: ['Брит.', 'UK'], german: ['Герм./Австр.', 'Ger./Aus.'], french: ['Фр./Бельг.', 'Fr./Belg.'], scandinavian: ['Сканд.', 'Scand.'], finnish: ['Финл.', 'Finland'], polish: ['Польша', 'Poland'], italian: ['Италия', 'Italy'], central_european: ['Центр. Евр.', 'Centr. Eur.'], dutch: ['Нидерл.', 'Neth.']};
    const tlEl = document.getElementById('tl'); tipOn(tlEl);
    const drawTL = () => {
      const w = tlEl.clientWidth || 900, ml = w < 600 ? 92 : 150, mr = 10, x0 = 1795, x1 = 1932;
      const X = (y) => ml + (y - x0) / (x1 - x0) * (w - ml - mr);
      const th = (b) => Math.max(3, Math.min(9, 2 + Math.sqrt(b.words_sib / 4000)));
      let y = 22; const rows = []; const marks = [];
      natOrd.forEach((n, ri) => {
        const B = works.filter((b) => b.nat === n).sort((a, b) => a.j0 - b.j0); const lanes = [];
        B.forEach((b) => { const s = X(b.j0), e = Math.max(X(b.j1 + 1) - 1, s + 5); let li = lanes.findIndex((end) => end < s - 3); if (li < 0) { li = lanes.length; lanes.push(0); } lanes[li] = e; marks.push({b, s, e, li, ri}); });
        rows.push({n, y, h: Math.max(30, lanes.length * 11 + 10), c: B.length}); y += rows[rows.length - 1].h;
      });
      const h = y + 50; const ry = Object.fromEntries(rows.map((r, i) => [i, r.y]));
      const ticks = [1800, 1820, 1840, 1860, 1880, 1900, 1920].filter((t) => w > 600 || t % 40 === 0);
      const evs = [[1822, T('реформа Сперанского', 'Speransky reform')], [1858, T('Айгун: Приамурье', 'Aigun: the Amur')], [1891, T('начало Транссиба', 'Trans-Siberian begins')], [1905, T('после 1905: переселение', 'after 1905: resettlement')], [1918, T('Гражданская война', 'Civil War')]];
      tlEl.innerHTML = `<svg viewBox="0 0 ${w} ${h}" height="${h}" role="group" aria-label="${T('Книги корпуса на шкале времени', 'Books of the corpus on a timeline')}">
        ${PK.map((k, i) => { const b = [[1795, 1856], [1856, 1881], [1881, 1905], [1905, 1918], [1918, 1932]][i]; return `<rect x="${X(b[0])}" y="14" width="${X(b[1]) - X(b[0])}" height="${h - 44}" fill="${PC[k]}" opacity=".06"/><text x="${(X(b[0]) + X(b[1])) / 2}" y="10" text-anchor="middle" font-size="10.5" fill="${PC[k]}" font-weight="600">${w > 700 ? esc(PER[k]) : i + 1}</text>`; }).join('')}
        ${evs.filter(() => w > 700).map(([yr, t], i) => `<line x1="${X(yr)}" x2="${X(yr)}" y1="14" y2="${h - 30}" stroke="var(--mute)" stroke-dasharray="2 3" opacity=".5"/><text x="${X(yr) + 3}" y="${h - 22 - (i % 2) * 11}" font-size="10" fill="var(--mute)">${esc(t)}</text>`).join('')}
        ${rows.map((r, i) => `<line x1="${ml}" x2="${w - mr}" y1="${r.y + r.h - 2}" y2="${r.y + r.h - 2}" stroke="var(--line)"/><text x="${ml - 8}" y="${r.y + 12}" text-anchor="end" font-size="12" fill="var(--ink)">${esc(w < 600 && NS[r.n] ? T(...NS[r.n]) : natN(r.n))}</text><text x="${ml - 8}" y="${r.y + 25}" text-anchor="end" font-size="10.5" fill="var(--mute)">${r.c}</text>`).join('')}
        ${ticks.map((t) => `<text x="${X(t)}" y="${h - 6}" text-anchor="middle" font-size="11" fill="var(--mute)">${t}</text>`).join('')}
        ${marks.map(({b, s, e, li, ri}) => `<a href="#book-${toH(b.id)}" aria-label="${esc(b.label)}"><rect x="${s}" y="${ry[ri] + 6 + li * 11 + (9 - th(b)) / 2}" width="${e - s}" height="${th(b)}" rx="2" fill="${STY[styK(b)][2]}" data-tip="${esc(`<b>${esc(b.label)}</b><br>${esc(b.title_short || b.title || '')}<br><span>${T('поездка', 'journey')} ${Math.round(b.j0)}${b.j1 > b.j0 ? '–' + Math.round(b.j1) : ''} · ${T(STY[styK(b)][0], STY[styK(b)][1])} · ${fmt(b.words_sib)} ${T('слов о Сибири', 'words on Siberia')}</span>`)}"/></a>`).join('')}
      </svg>`;
    };
    watch(tlEl, drawTL);
    // мини-итоги: книги и слова по периодам, языки
    const byPer = PK.map((k) => { const B = works.filter((w) => w.period === k); return [k, B.length, B.reduce((s, w) => s + w.words_sib, 0)]; });
    const mxP = Math.max(...byPer.map((r) => r[2]));
    const byLang = Object.entries(works.reduce((a, w) => ((a[w.lang] = (a[w.lang] || 0) + 1), a), {})).sort((a, b) => b[1] - a[1]);
    const LN = {en: ['английский', 'English'], fr: ['французский', 'French'], de: ['немецкий', 'German'], fi: ['финский', 'Finnish'], it: ['итальянский', 'Italian'], da: ['датский', 'Danish'], no: ['норвежский', 'Norwegian'], pl: ['польский', 'Polish'], cs: ['чешский', 'Czech'], sv: ['шведский', 'Swedish']};
    const tr = works.filter((w) => w.translation).length, fem = works.filter((w) => w.gender === 'f').length;
    document.getElementById('tlM').innerHTML = `<div><h3>${T('Текст о Сибири по периодам', 'Text on Siberia by period')}</h3><ul class="an-bars">${byPer.map(([k, n, s]) => `<li><a href="${cc({per: k, sib: '1', m: 'w'})}">${esc(PER[k])}</a><span class="b"><i style="width:${(100 * s / mxP).toFixed(1)}%;background:${PC[k]}"></i></span><b>${fmt(s / 1e6, 2)} ${T('млн', 'M')}</b><em>${n} ${T('кн.', 'bks')}</em></li>`).join('')}</ul></div>
      <div><h3>${T('Языки текстов', 'Languages of the texts')}</h3><ul class="an-bars">${byLang.map(([k, n]) => `<li><a href="#library?lang=${esc(k)}">${esc(LN[k] ? T(...LN[k]) : k)}</a><span class="b"><i style="width:${(100 * n / byLang[0][1]).toFixed(1)}%"></i></span><b>${n}</b></li>`).join('')}</ul>
      <p class="small mute">${T(`${tr} книг — переводы (в корпусе их текст на языке перевода); ${fem} книг написаны женщинами.`, `${tr} books are translations (the corpus holds the translated text); ${fem} books were written by women.`)}</p></div>`;

    // ---------- 2. народы × десятилетия ----------
    const DEC = groups[0].series.map((s) => s[0]);
    const decW = A.marker_words || {};
    const thin = (d) => (decW[d] || 0) < 100000;
    const hmEl = document.getElementById('hm'); tipOn(hmEl);
    const drawHM = () => {
      const cats = st.hm === 'neighbour' ? ['neighbour', 'foreign'] : st.hm === 'social' ? ['social', 'generic'] : [st.hm];
      let R = groups.filter((g) => cats.includes(g.category) && g.mentions >= 20);
      const peak = (g) => { let bi = 0; g.series.forEach((s, i) => { if (!thin(s[0]) && s[2] > g.series[bi][2]) bi = i; }); return bi; };
      const cent = (g) => { let a = 0, b = 0; g.series.forEach((s, i) => { if (!thin(s[0])) { a += i * s[2]; b += s[2]; } }); return b ? a / b : 0; };
      R.sort(st.hs === 'n' ? (a, b) => b.mentions - a.mentions : (a, b) => peak(a) - peak(b) || cent(a) - cent(b));
      const gmax = Math.max(...R.flatMap((g) => g.series.filter((s) => !thin(s[0])).map((s) => s[2])));
      const mxN = Math.max(...R.map((g) => g.mentions));
      hmEl.innerHTML = `<table class="an-hm"><caption class="sr-only">${T('Упоминания народов по десятилетиям, на 1 млн слов', 'Mentions of peoples by decade, per million words')}</caption><thead><tr><td></td>${DEC.map((d) => `<th class="${thin(d) ? 'thin' : ''}" title="${fmt(decW[d] || 0)} ${T('слов текста о Сибири', 'words of text on Siberia')}">${d}${EN ? 's' : '-е'}${thin(d) ? '*' : ''}</th>`).join('')}<th class="n">${T('всего', 'total')}</th></tr></thead><tbody>${R.map((g) => {
        const mx = st.hn ? Math.max(...g.series.filter((s) => !thin(s[0])).map((s) => s[2]), 1) : gmax;
        return `<tr><th scope="row"><a href="#people-${toH(g.id)}">${esc(gN(g.id))}</a></th>${g.series.map(([d, n, v]) => { const a = Math.min(1, v / mx); const op = thin(d) ? 0.45 : 1;
          return `<td${n ? ` data-tip="${esc(`<b>${esc(gN(g.id))}, ${d}${EN ? 's' : '-е'}</b><br>${fmt(n)} ${T('упом.', 'mentions')} · ${fmt(v, 0)} ${T('на 1 млн слов', 'per million words')}${thin(d) ? `<br><span>${T('в этом десятилетии мало текста', 'little text in this decade')}</span>` : ''}`)}"` : ''}>${n ? `<a href="${cc({g: g.id, sib: '1'})}" style="${cell(a, thin(d)).style}"${thin(d) ? ' class="few"' : ''} aria-label="${v >= 1000 ? fmt(v / 1000, 1) + T(' тыс.', 'k') : fmt(v, 0)} ${T('на 1 млн слов', 'per million words')} — ${esc(gN(g.id))}, ${d}${EN ? 's' : '-е'}; ${fmt(n)} ${T('упом.', 'mentions')}"><span${cell(a, thin(d)).inv ? ' class="inv"' : ''}>${v >= 1000 ? fmt(v / 1000, 1) + T(' тыс.', 'k') : fmt(v, 0)}</span></a>` : '<span class="z">·</span>'}</td>`; }).join('')}
          <td class="tot"><span class="b"><i style="width:${(100 * g.mentions / mxN).toFixed(1)}%"></i></span>${fmt(g.mentions)} <em>${g.works} ${T('кн.', 'bks')}</em></td></tr>`; }).join('')}</tbody></table>`;
      document.getElementById('hmF').innerHTML = T(`* Десятилетия, в которых меньше 100 тыс. слов текста о Сибири (${DEC.filter(thin).join(', ')}): частоты там зависят от одной-двух книг, такие клетки светлее и обведены пунктиром; при упорядочивании и выборе цвета они не учитываются. Числа в клетках — упоминания на 1 млн слов («1,2 тыс.» — 1200).`, `* Decades with less than 100,000 words on Siberia (${DEC.filter(thin).join(', ')}): figures depend on one or two books; such cells are lighter and outlined with a dashed line; they are ignored for ordering and colour. Cell numbers are mentions per million words (“1.2k” = 1,200).`);
    };
    drawHM();
    onSeg('hmC', (v) => { st.hm = v; drawHM(); }); onSeg('hmS', (v) => { st.hs = v; drawHM(); });
    document.getElementById('hmN').addEventListener('change', (e) => { st.hn = e.target.checked; drawHM(); save(); });

    // ---------- 3. кто о ком пишет ----------
    const wmEl = document.getElementById('wm'); tipOn(wmEl);
    const STAYN = Object.fromEntries(works.map((w) => [w.stay, w.stay_ru]));
    const drawWM = () => {
      const dim = st.wm; const key = (w) => (dim === 'nat' ? w.nat : dim === 'per' ? w.period : w.stay);
      let cols = [...new Set(works.map(key))];
      if (dim === 'per') cols = PK.filter((k) => cols.includes(k)); else cols.sort((a, b) => works.filter((w) => key(w) === b).length - works.filter((w) => key(w) === a).length);
      const cw = Object.fromEntries(cols.map((c) => [c, works.filter((w) => key(w) === c)]));
      const cWords = Object.fromEntries(cols.map((c) => [c, cw[c].reduce((s, w) => s + w.words_sib, 0)]));
      cols = cols.filter((c) => cWords[c] > 0);
      const cName = (c) => (dim === 'nat' ? natN(c) : dim === 'per' ? PER[c] : L(STAYN[c] || c));
      const R = groups.filter((g) => g.mentions >= 60 && g.category !== 'generic').sort((a, b) => (a.category === 'indigenous' ? 0 : 1) - (b.category === 'indigenous' ? 0 : 1) || b.mentions - a.mentions);
      const val = (g, c) => { let n = 0, k = 0; g.by_work.forEach(([w, m]) => { if (W[w] && key(W[w]) === c) { n += m; k++; } }); return [n, k, cWords[c] ? n / cWords[c] * 1e4 : 0]; };
      const cat0 = R.findIndex((g) => g.category !== 'indigenous');
      wmEl.innerHTML = `<table class="an-hm an-wm"><caption class="sr-only">${T('Кто о ком пишет: упоминания на 10 тыс. слов', 'Who writes about whom: mentions per 10,000 words')}</caption><thead><tr><td></td>${cols.map((c) => `<th class="${cw[c].length < 3 ? 'thin' : ''}"><span>${esc(cName(c))}</span><em>${cw[c].length} ${T('кн.', 'bks')}</em></th>`).join('')}</tr></thead><tbody>${R.map((g, i) => {
        const V2 = cols.map((c) => val(g, c)); const mx = Math.max(...V2.filter((v, j) => cw[cols[j]].length >= 3).map((v) => v[2]), 0.0001);
        return `${i === cat0 ? `<tr class="sep"><th colspan="${cols.length + 1}">${T('Русские, переселенцы, ссыльные, соседи', 'Russians, settlers, exiles, neighbours')}</th></tr>` : ''}<tr><th scope="row"><a href="#people-${toH(g.id)}">${esc(gN(g.id))}</a></th>${V2.map(([n, k, v], j) => { const c = cols[j]; const few = cw[c].length < 3; const a = Math.min(1, v / mx);
          return `<td>${n ? `<a href="${cc({g: g.id, [dim]: c})}" data-tip="${esc(`<b>${esc(gN(g.id))} — ${esc(cName(c))}</b><br>${fmt(n)} ${T('упом.', 'mentions')} ${T('в', 'in')} ${k} ${T('из', 'of')} ${cw[c].length} ${T('книг', 'books')}<br>${fmt(v, 2)} ${T('на 10 тыс. слов', 'per 10,000 words')}`)}" aria-label="${v < 0.05 ? '<0,1' : fmt(v, v < 10 ? 1 : 0)} ${T('на 10 тыс. слов', 'per 10,000 words')} — ${esc(gN(g.id))}, ${esc(cName(c))}; ${fmt(n)} ${T('упом.', 'mentions')}" style="${cell(a * a, few).style}"${few ? ' class="few"' : ''}><span${cell(a * a, few).inv ? ' class="inv"' : ''}>${v < 0.05 ? '<0,1' : fmt(v, v < 10 ? 1 : 0)}</span></a>` : '<span class="z">·</span>'}</td>`; }).join('')}</tr>`; }).join('')}</tbody></table>`;
    };
    drawWM(); onSeg('wmD', (v) => { st.wm = v; drawWM(); });

    // ---------- 4. Ngram ----------
    const NG = await get('ngram_en.json');
    const PRE = [[T('Ссылка и каторга', 'Exile and penal servitude'), 'convicts, exiles, prisoners, political exiles'], [T('Переселение', 'Settlement'), 'settlers, colonists, peasants, cossacks'], [T('Язык иерархии', 'Language of hierarchy'), 'natives, savage, civilised, civilized, race, tribes'], [T('Народы', 'Peoples'), 'buriats, yakuts, ostiaks, kirghiz, samoyedes, gilyaks'], [T('Торговля и вера', 'Trade and faith'), 'shaman, vodka, brandy, tribute']].map(([t, q]) => [t, q.split(', ').filter((w) => NG.ngrams[w]).join(', ')]);
    if (!st.ng) st.ng = PRE[0][1];
    document.getElementById('ngP').innerHTML = PRE.map(([t, q]) => `<button type="button" class="chip" data-q="${esc(q)}">${esc(t)}</button>`).join('');
    const ngq = document.getElementById('ngq'); ngq.value = st.ng;
    document.getElementById('ngl').innerHTML = Object.keys(NG.ngrams).map((k) => `<option value="${esc(k)}">`).join('');
    const COL = ['#a3173a', '#3f7296', '#3c7a5a', '#9a6b1f', '#6a5a9e', '#6b7785'];
    const ngEl = document.getElementById('ngc');
    const drawNG = () => {
      const sm = +document.getElementById('ngs').value;
      const words = ngq.value.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean).slice(0, 6);
      const years = Object.keys(NG.year_totals).map(Number).sort((a, b) => a - b); const y0 = years[0], y1 = years[years.length - 1];
      const series = words.map((wd) => { const c = NG.ngrams[wd] || {}; const pts = []; for (let y = y0; y <= y1; y++) { let n = 0, t = 0; for (let k = y - sm; k <= y + sm; k++) if (NG.year_totals[k]) { t += NG.year_totals[k]; n += c[k] || 0; } if (t > 20000) pts.push([y, n / t * 1e6]); } return {wd, pts, found: !!NG.ngrams[wd]}; });
      const w = ngEl.clientWidth || 800, h = 300, m = {l: 44, r: 12, t: 12, b: 28};
      const x = d3.scaleLinear().domain([y0, y1]).range([m.l, w - m.r]);
      const ymax = d3.max(series.flatMap((s) => s.pts.map((p) => p[1]))) || 1; const y = d3.scaleLinear().domain([0, ymax]).nice().range([h - m.b, m.t]);
      const line = d3.line().x((p) => x(p[0])).y((p) => y(p[1])).curve(d3.curveMonotoneX);
      ngEl.innerHTML = `<svg viewBox="0 0 ${w} ${h}" height="${h}" role="img" aria-label="${T('Частоты слов по годам', 'Word frequencies by year')}">
        ${y.ticks(4).map((t) => `<line x1="${m.l}" x2="${w - m.r}" y1="${y(t)}" y2="${y(t)}" stroke="var(--line)"/><text x="${m.l - 6}" y="${y(t) + 4}" text-anchor="end" font-size="11" fill="var(--mute)">${fmt(t)}</text>`).join('')}
        ${x.ticks(Math.max(3, Math.floor(w / 90))).map((t) => `<text x="${x(t)}" y="${h - 8}" text-anchor="middle" font-size="11" fill="var(--mute)">${t}</text>`).join('')}
        ${series.map((s, i) => `<path d="${line(s.pts) || ''}" fill="none" stroke="${COL[i]}" stroke-width="2.2"/>`).join('')}
        <line id="ngX" y1="${m.t}" y2="${h - m.b}" stroke="var(--mute)" stroke-dasharray="3 3" style="display:none"/>
        <rect x="${m.l}" y="${m.t}" width="${w - m.l - m.r}" height="${h - m.t - m.b}" fill="transparent" id="ngR"/></svg>`;
      document.getElementById('ngLg').innerHTML = series.map((s, i) => s.found ? `<a href="${cc({m: 'w', q: s.wd.includes(' ') ? `"${s.wd}"` : s.wd, lang: 'en', sib: '1'})}"><i style="background:${COL[i]}"></i>${esc(s.wd)}</a>` : `<span class="mute"><i></i>${esc(s.wd)} — ${T('нет в словаре n-грамм (включены n-граммы с частотой от 30)', 'not in the n-gram dictionary (n-grams with frequency 30+ are included)')}</span>`).join('');
      const R = document.getElementById('ngR'), X = document.getElementById('ngX');
      R.addEventListener('mousemove', (e) => { const b = R.getBoundingClientRect(); const yr = Math.round(x.invert(m.l + (e.clientX - b.left) * (w - m.l - m.r) / b.width)); X.setAttribute('x1', x(yr)); X.setAttribute('x2', x(yr)); X.style.display = '';
        showTip(e, `<b>${yr}</b>${series.map((s, i) => { const p = s.pts.find((q) => q[0] === yr); return p ? `<br><i class="dot" style="background:${COL[i]}"></i>${esc(s.wd)}: ${fmt(p[1], 0)}` : ''; }).join('')}<br><span>${T('на 1 млн слов', 'per million words')}</span>`); });
      R.addEventListener('mouseleave', () => { X.style.display = 'none'; hideTip(); });
    };
    watch(ngEl, drawNG);
    const ngSet = () => { st.ng = ngq.value; save(); drawNG(); };
    ngq.addEventListener('change', ngSet); document.getElementById('ngs').addEventListener('change', drawNG);
    document.getElementById('ngP').addEventListener('click', (e) => { const b = e.target.closest('[data-q]'); if (b) { ngq.value = b.dataset.q; ngSet(); } });

    // ---------- 5. характерные слова ----------
    const KC = Object.fromEntries([...new Set(A.keyness.map((k) => k.contrast))].map((c) => [perOf(c) || 'brit', c]));
    const drawKW = () => {
      const R = A.keyness.filter((k) => k.contrast === KC[st.kw] && k.direction === '+').sort((a, b) => b.g2 - a.g2);
      const mx = Math.max(...R.map((k) => Math.max(k.a_per10k, k.b_per10k)), 1); const half = Math.ceil(R.length / 2);
      const lab = st.kw === 'brit' ? [T('британские авторы', 'British authors'), T('переводы на английский', 'translations into English')] : [esc(PER[st.kw]), T('остальные периоды', 'other periods')];
      const li = (k) => `<li><a href="${cc({m: 'w', q: k.word, lang: 'en', per: st.kw === 'brit' ? '' : st.kw, nat: st.kw === 'brit' ? 'british' : ''})}">${esc(k.word)}</a><span class="db" title="G² = ${fmt(k.g2, 1)}"><i class="a" style="left:${(100 * Math.min(k.a_per10k, k.b_per10k) / mx).toFixed(1)}%;width:${(100 * Math.abs(k.a_per10k - k.b_per10k) / mx).toFixed(1)}%"></i><b style="left:${(100 * k.a_per10k / mx).toFixed(1)}%"></b><s style="left:${(100 * k.b_per10k / mx).toFixed(1)}%"></s></span><em>${fmt(k.a_per10k, 1)} · ${fmt(k.b_per10k, 1)}</em></li>`;
      document.getElementById('kw').innerHTML = R.length ? `<ol class="an-kwl">${R.slice(0, half).map(li).join('')}</ol><ol class="an-kwl" start="${half + 1}">${R.slice(half).map(li).join('')}</ol>
        <p class="small mute an-kwk"><span class="k"><b></b> ${lab[0]}</span> &nbsp; <span class="k"><s></s> ${lab[1]}</span> — ${T('частота на 10 тыс. слов', 'frequency per 10,000 words')}</p>` : `<p class="mute">${T('Нет данных.', 'No data.')}</p>`;
    };
    if (!KC[st.kw]) st.kw = PK[0];
    drawKW(); onSeg('kwC', (v) => { st.kw = v; drawKW(); });

    // ---------- 6. дискурсы ----------
    const DR = A.discourse.filter((d) => d.discourse !== 'civilizing_colonization');
    const DS = [...new Set(DR.map((d) => d.discourse))];
    const dName = (d) => L(DR.find((r) => r.discourse === d).discourse_ru);
    const dcEl = document.getElementById('dc'); tipOn(dcEl);
    const SH = {'Великобритания': ['Брит.', 'UK'], 'Германия/Австрия': ['Герм.', 'Ger.'], 'Франция/Бельгия': ['Фр.', 'Fr.'], 'Скандинавия': ['Сканд.', 'Scand.'], 'Финляндия': ['Финл.', 'Fin.'], 'Польша': ['Польша', 'Pol.'], 'транзит': ['транзит', 'transit'], 'экспедиция': ['экспед.', 'exped.'], 'морское плавание': ['море', 'sea'], 'ссылка': ['ссылка', 'exile'], 'долгое проживание': ['прожив.', 'resid.'], 'война/интервенция': ['война', 'war']};
    const drawDC = () => {
      const dim = st.dd; let keys = [...new Set(DR.filter((d) => d.dimension === dim).map((d) => d.key))];
      if (dim === 'period') keys.sort((a, b) => PK.indexOf(perOf(a)) - PK.indexOf(perOf(b)));
      else keys.sort((a, b) => DR.filter((d) => d.key === b && d.dimension === dim).reduce((s, d) => s + d.paragraphs, 0) - DR.filter((d) => d.key === a && d.dimension === dim).reduce((s, d) => s + d.paragraphs, 0));
      const kl = (k) => (dim === 'period' ? perShort(perOf(k)) : L(k));
      dcEl.innerHTML = DS.map((ds) => {
        const R = keys.map((k) => DR.find((d) => d.dimension === dim && d.key === k && d.discourse === ds)).filter(Boolean); const all = DR.find((d) => d.dimension === 'all' && d.discourse === ds);
        const ym = Math.max(1, ...R.map((r) => 100 * r.hi)); const pw = 300, ph = 150, x0 = 30, x1 = pw - 8, yb = ph - 34, yt = 10;
        const X = (j) => x0 + (j + .5) * (x1 - x0) / keys.length, Y = (v) => yb - (v / ym) * (yb - yt);
        return `<button type="button" class="an-dp${ds === st.dc ? ' on' : ''}" data-d="${esc(ds)}" aria-pressed="${ds === st.dc}"><span class="t">${esc(dName(ds))}</span><span class="v">${T('весь корпус', 'whole corpus')}: ${fmt(100 * all.share, 1)}%</span>
          <svg viewBox="0 0 ${pw} ${ph}" role="img" aria-label="${esc(dName(ds))}"><line x1="${x0}" x2="${x1}" y1="${yb}" y2="${yb}" stroke="var(--line)"/><text x="${x0 - 4}" y="${yt + 8}" text-anchor="end" font-size="10.5" fill="var(--mute)">${fmt(ym, 0)}%</text>
          <line x1="${x0}" x2="${x1}" y1="${Y(100 * all.share)}" y2="${Y(100 * all.share)}" stroke="var(--mute)" stroke-dasharray="3 3"/>
          ${R.map((r) => { const j = keys.indexOf(r.key); const few = r.works < 3; return `<g data-tip="${esc(`<b>${esc(dName(ds))}</b><br>${esc(kl(r.key))}: ${fmt(100 * r.share, 1)}% (${fmt(100 * r.lo, 1)}–${fmt(100 * r.hi, 1)})<br><span>${fmt(r.paragraphs)} ${T('абзацев', 'paragraphs')}, ${r.works} ${T('книг', 'books')}</span>`)}" opacity="${few ? .4 : 1}"><rect x="${X(j) - 12}" y="${yt}" width="24" height="${yb - yt}" fill="transparent"/><line x1="${X(j)}" x2="${X(j)}" y1="${Y(100 * r.lo)}" y2="${Y(100 * r.hi)}" stroke="var(--acc2)" stroke-opacity=".55" stroke-width="2.5"/><circle cx="${X(j)}" cy="${Y(100 * r.share)}" r="4.5" fill="var(--acc2)"/></g>`; }).join('')}
          ${keys.map((k, j) => `<text x="${X(j)}" y="${ph - 20}" text-anchor="middle" font-size="9.5" fill="var(--mute)">${esc(keys.length > 4 ? (SH[k] ? T(...SH[k]) : String(kl(k)).slice(0, 8)) : kl(k))}</text>`).join('')}</svg></button>`;
      }).join('');
    };
    const LANGW = {en: 'EN', fr: 'FR', de: 'DE', fi: 'FI', it: 'IT', da: 'DA', no: 'NO', pl: 'PL', cs: 'CS'};
    const drawEx = () => {
      const el = document.getElementById('dcE'); if (!st.dc) { el.innerHTML = `<p class="mute">${T('Нажмите на панель дискурса, чтобы увидеть примеры абзацев.', 'Click a discourse panel to see example paragraphs.')}</p>`; return; }
      const E = A.discourse_examples.filter((e) => e.discourse === st.dc); const lim = +(el.dataset.lim || 4);
      el.innerHTML = `<h3>${esc(dName(st.dc))} <span class="mute small">${T('примеры', 'examples')}: ${E.length}</span></h3><div class="an-exl">${E.slice(0, lim).map((e) => { const wid = e.pid.split('_p')[0]; const w = W[wid];
        return `<figure class="an-q"><blockquote lang="${esc(w ? w.lang : 'en')}">${esc(clean(e.quote))}</blockquote><figcaption><span class="lg">${LANGW[w && w.lang] || ''}</span> <a href="#book-${toH(wid)}">${esc(e.work)}</a> · ${esc(perShort(perOf(e.period)))} · <a href="${pidH(e.pid)}">${T('читать абзац', 'read the paragraph')} →</a></figcaption></figure>`; }).join('')}</div>
        ${E.length > lim ? `<button type="button" class="btnlike" id="dcMore">${T('Ещё примеры', 'More examples')} (${E.length - lim})</button>` : ''} <a class="btnlike" href="${cc({m: 'w', sib: '1'})}">${T('Искать свои слова в конкордансе', 'Search your own words in the concordance')}</a>`;
      document.getElementById('dcMore')?.addEventListener('click', () => { el.dataset.lim = lim + 6; drawEx(); });
    };
    drawDC(); drawEx();
    onSeg('ddD', (v) => { st.dd = v; drawDC(); });
    dcEl.addEventListener('click', (e) => { const b = e.target.closest('[data-d]'); if (!b) return; st.dc = st.dc === b.dataset.d ? '' : b.dataset.d; document.getElementById('dcE').dataset.lim = 4; drawDC(); drawEx(); save(); if (st.dc) document.getElementById('dcE').scrollIntoView({behavior: 'smooth', block: 'nearest'}); });

    // ---------- 7. темы ----------
    const TP = A.topics; let tSort = -1;
    const drawTP = () => {
      let keys = [...new Set(TP.shares.filter((s) => s.dimension === st.td).map((s) => s.key))];
      if (st.td === 'period') keys.sort((a, b) => PK.indexOf(perOf(a)) - PK.indexOf(perOf(b)));
      const sh = (k, t) => (TP.shares.find((s) => s.dimension === st.td && s.key === k && s.topic === t) || {share: 0});
      const mx = Object.fromEntries(keys.map((k) => [k, Math.max(...TP.labels.map((l, t) => sh(k, t).share))]));
      const ord = TP.labels.map((l, t) => t); if (tSort >= 0 && keys[tSort]) ord.sort((a, b) => sh(keys[tSort], b).share - sh(keys[tSort], a).share);
      const kl = (k) => (st.td === 'period' ? esc(PER[perOf(k)] || k) : esc(L(k)));
      document.getElementById('topT').innerHTML = `<table class="an-hm an-tp"><thead><tr><th>${T('Тема', 'Topic')}</th>${keys.map((k, i) => `<th class="srt${i === tSort ? ' on' : ''}"><button type="button" data-i="${i}">${kl(k)}${i === tSort ? ' ↓' : ''}</button><em>${fmt(sh(k, 0).paragraphs || 0)} ${T('абз.', 'para.')}</em></th>`).join('')}</tr></thead><tbody>${ord.map((t) => `<tr><th><b>${esc(L(TP.labels[t]))}</b><span class="kw">${TP.words[t].slice(0, 7).map((w) => `<a href="${cc({m: 'w', q: w, lang: 'en', sib: '1'})}">${esc(w)}</a>`).join(', ')}</span></th>${keys.map((k) => { const s = sh(k, t); const a = s.share / mx[k];
        return `<td><span class="cell" style="${cell(a * a, false).style}" title="${fmt(100 * s.share, 1)}%${s.lo != null ? ` (${fmt(100 * s.lo, 1)}–${fmt(100 * s.hi, 1)})` : ''}"><span${cell(a * a, false).inv ? ' class="inv"' : ''}>${fmt(100 * s.share, 1)}</span></span></td>`; }).join('')}</tr>`).join('')}</tbody></table>`;
    };
    drawTP(); onSeg('tdD', (v) => { st.td = v; tSort = -1; drawTP(); });
    document.getElementById('topT').addEventListener('click', (e) => { const b = e.target.closest('button[data-i]'); if (!b) return; tSort = +b.dataset.i === tSort ? -1 : +b.dataset.i; drawTP(); });

    // ---------- 8. общие отрывки ----------
    const au = (id) => (W[id] ? W[id].author : id);
    const kindOf = (r) => (au(r.b) === au(r.s) ? 'self' : r.kind);
    const KN = {'цитата с указанием автора': [T('цитата с указанием автора', 'quotation with the author named'), '#3c7a5a'], 'цитата в кавычках': [T('цитата в кавычках', 'quotation in quotation marks'), '#3f7296'], 'совпадение без указания источника': [T('совпадение без указания источника', 'match without a named source'), '#a3173a'], self: [T('самоповтор автора', 'author’s self-repetition'), '#6b7785']};
    const kc = Object.keys(KN).map((k) => [k, reuse.filter((r) => kindOf(r) === k).length]);
    const drawRK = () => { document.getElementById('rpK').innerHTML = `<a href="#" data-k="" class="${st.rk ? '' : 'on'}"><b>${fmt(reuse.length)}</b><span>${T('пар абзацев', 'paragraph pairs')} · ${new Set(reuse.map((r) => r.b + '|' + r.s)).size} ${T('пар книг', 'book pairs')}</span></a>${kc.map(([k, n]) => `<a href="#" data-k="${esc(k)}" class="${st.rk === k ? 'on' : ''}"><b style="color:${KN[k][1]}">${fmt(n)}</b><span>${KN[k][0]}</span></a>`).join('')}`; };
    const drawRP = () => {
      const R = reuse.filter((r) => !st.rk || kindOf(r) === st.rk);
      const P = {}; R.forEach((r) => { const k = r.b + '|' + r.s; (P[k] ||= {b: r.b, s: r.s, rows: [], n: 0}).rows.push(r); P[k].n += r.n; });
      const PL = Object.values(P).sort((a, b) => b.rows.length - a.rows.length || b.n - a.n); const mx = PL.length ? PL[0].rows.length : 1;
      if (!P[st.rp]) { const f = PL.find((p) => au(p.b) !== au(p.s)) || PL[0]; st.rp = f ? f.b + '|' + f.s : ''; }
      const yr = (id) => (W[id] ? Math.round(W[id].year) : '');
      document.getElementById('rpL').innerHTML = `<h3>${T('Пары книг', 'Book pairs')} <span class="mute small">${T('позднейшая ← источник', 'later ← source')}</span></h3><ul class="an-pairs">${PL.slice(0, 40).map((p) => { const k = p.b + '|' + p.s; const ks = {}; p.rows.forEach((r) => (ks[kindOf(r)] = (ks[kindOf(r)] || 0) + 1));
        return `<li><button type="button" data-p="${esc(k)}" class="${k === st.rp ? 'on' : ''}"><span class="nm">${esc(W[p.b] ? W[p.b].label : p.b)} <span class="mute">←</span> ${esc(W[p.s] ? W[p.s].label : p.s)}</span><span class="sb">${Object.keys(KN).filter((x) => ks[x]).map((x) => `<i style="width:${(100 * ks[x] / mx).toFixed(1)}%;background:${KN[x][1]}"></i>`).join('')}</span><b>${p.rows.length}</b></button></li>`; }).join('')}</ul>${PL.length > 40 ? `<p class="small mute">${T('и ещё', 'and')} ${PL.length - 40} ${T('пар с одним-двумя отрывками', 'more pairs with one or two passages')}</p>` : ''}`;
      const p = P[st.rp]; if (!p) { document.getElementById('rpD').innerHTML = ''; return; }
      const rows = p.rows.sort((a, b) => b.n - a.n);
      document.getElementById('rpD').innerHTML = `<div class="an-rph"><h3><a href="#book-${toH(p.b)}">${esc(W[p.b]?.label || p.b)}</a> ← <a href="#book-${toH(p.s)}">${esc(W[p.s]?.label || p.s)}</a></h3><p class="small mute">${esc(W[p.b]?.title_short || '')} · ${esc(W[p.s]?.title_short || '')}</p></div>${rows.slice(0, 10).map((r, i) => pairHTML(r, i === 0)).join('')}${rows.length > 10 ? `<button type="button" class="btnlike" id="rpMore">${T('Показать все отрывки', 'Show all passages')} (${rows.length})</button>` : ''}`;
      document.getElementById('rpMore')?.addEventListener('click', (e) => { e.target.outerHTML = rows.slice(10).map((r) => pairHTML(r, false)).join(''); });
    };
    // общие места: последовательности из 4 и более совпадающих слов (без учёта регистра и знаков)
    const tok = (s) => [...clean(s).matchAll(/[\p{L}\p{N}'’-]+|[^\p{L}\p{N}'’-]+/gu)].map((m) => m[0]);
    const nk = (t) => t.toLowerCase().replace(/[’']/g, "'");
    const shared = (a, b) => {
      const A1 = tok(a), B1 = tok(b); const wa = A1.map((t, i) => [t, i]).filter(([t]) => /\p{L}/u.test(t)), wb = B1.map((t, i) => [t, i]).filter(([t]) => /\p{L}/u.test(t));
      const G4 = (ws) => { const m = new Map(); for (let i = 0; i + 4 <= ws.length; i++) m.set(ws.slice(i, i + 4).map((x) => nk(x[0])).join(' '), i); return m; };
      const ga = G4(wa), gb = G4(wb); const ha = new Set(), hb = new Set();
      ga.forEach((i, k) => { if (gb.has(k)) { for (let j = 0; j < 4; j++) ha.add(wa[i + j][1]); const jb = gb.get(k); for (let j = 0; j < 4; j++) hb.add(wb[jb + j][1]); } });
      const mk = (T1, H1) => { let o = '', on = false; T1.forEach((t, i) => { const h = H1.has(i) || (on && !/\p{L}/u.test(t) && H1.has(i + 1)); if (h && !on) { o += '<mark>'; on = true; } if (!h && on) { o += '</mark>'; on = false; } o += esc(t); }); return o + (on ? '</mark>' : ''); };
      return [mk(A1, ha), mk(B1, hb)];
    };
    const pairHTML = (r, open) => { const [ha, hb] = shared(r.bt, r.st); const k = kindOf(r);
      return `<details class="an-pair"${open ? ' open' : ''}><summary><span class="kd" style="background:${KN[k][1]}"></span>${KN[k][0]} · ${r.n} ${T('общих 8-грамм', 'shared 8-grams')}<span class="mute"> — ${esc(clean(r.bt).slice(0, 90))}…</span></summary>
        <div class="an-two"><figure class="an-q"><figcaption><a href="${pidH(r.bp)}">${esc(W[r.b]?.label || r.b)}, ${T('абзац', 'paragraph')} ${+r.bp.split('_p')[1]}</a></figcaption><blockquote lang="${esc(W[r.b]?.lang || 'en')}">${ha}…</blockquote></figure>
        <figure class="an-q"><figcaption><a href="${pidH(r.sp)}">${esc(W[r.s]?.label || r.s)}, ${T('абзац', 'paragraph')} ${+r.sp.split('_p')[1]}</a></figcaption><blockquote lang="${esc(W[r.s]?.lang || 'en')}">${hb}…</blockquote></figure></div></details>`; };
    drawRK(); drawRP();
    document.getElementById('rpK').addEventListener('click', (e) => { const a = e.target.closest('[data-k]'); if (!a) return; e.preventDefault(); st.rk = a.dataset.k; st.rp = ''; drawRK(); drawRP(); save(); });
    document.getElementById('rpL').addEventListener('click', (e) => { const b = e.target.closest('[data-p]'); if (!b) return; st.rp = b.dataset.p; drawRP(); save(); if (innerWidth < 900) document.getElementById('rpD').scrollIntoView({behavior: 'smooth', block: 'start'}); });

    if (C.afterEval) C.afterEval();
    // переход к разделу по старым и новым ссылкам: #analytics-ngram, #analytics-an-ngram
    const m = location.hash.match(/^#analytics-(an-)?([\w-]+)/);
    if (m) { const map = {ngram: 'an-ngram', disc: 'an-disc', topics: 'an-topics', reuse: 'an-reuse', eval: 'analytics-eval', rel: 'analytics-eval'}; const id = m[1] ? 'an-' + m[2] : map[m[2]] || m[2]; const t = document.getElementById(id); if (t) setTimeout(() => t.scrollIntoView(), 50); }
  }
  return {render};
})();
