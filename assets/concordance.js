/* Конкорданс (#concordance; старые адреса #evidence работают): указатель словоупотреблений корпуса в контексте (KWIC).
   Два режима:
   — «народ или место»: размеченные упоминания (data/evidence/g|p/<id>.json; все написания сведены к одному идентификатору);
   — «слово или фраза»: полнотекстовый индекс (data/search/, pipeline/tools/search_index.py; нормализация совпадает с ним).
   Вкладки: контексты (сортировка, группировка, развёртывание абзаца, выписки), распределение (на 10 тыс. слов), сравнение.
   window.Concordance.render(V, ctx). */
window.Concordance = (() => {
  // ---------------- нормализация и разбиение на слова (как в search_index.py) ----------------
  const FOLD = {'ß': 'ss', 'æ': 'ae', 'œ': 'oe', 'ø': 'o', 'ł': 'l', 'đ': 'd', 'ı': 'i', '’': "'"};
  const norm = (s) => s.toLowerCase().replace(/[ßæœøłđı’]/g, (c) => FOLD[c]).normalize('NFD').replace(/\p{Mn}/gu, '');
  const TOK = /[\p{L}\p{Nl}\p{No}]+(?:['’][\p{L}\p{Nl}\p{No}]+)*/gu;
  const tokens = (s) => { const out = []; let m; TOK.lastIndex = 0; while ((m = TOK.exec(s))) out.push({a: m.index, b: m.index + m[0].length, n: norm(m[0])}); return out; };
  const plural = (n, one, few, many) => n % 10 === 1 && n % 100 !== 11 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? few : many;
  const J = (u) => fetch(u).then((r) => { if (!r.ok) throw new Error(u); return r.json(); });

  // ---------------- полнотекстовый индекс ----------------
  const IX = {meta: null, shards: {}, blocks: {}};
  async function meta() {
    if (IX.meta) return IX.meta;
    const m = await J('data/search/meta.json');
    const raw = atob(m.sib); m.sibBits = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) m.sibBits[i] = raw.charCodeAt(i);
    m.split = new Set(m.split); m.offs = m.books.map((b) => b.o);
    m.byId = Object.fromEntries(m.books.map((b) => [b.id, b]));
    return (IX.meta = m);
  }
  const dec = (b64) => { const s = atob(b64), out = []; let prev = -1, cur = 0, sh = 0; for (let i = 0; i < s.length; i++) { const x = s.charCodeAt(i); cur |= (x & 0x7f) << sh; if (x & 0x80) sh += 7; else { prev = prev + cur + 1; out.push(prev); cur = 0; sh = 0; } } return out; };
  const shardKey = (m, t) => (t.length > 2 && m.split.has(t.slice(0, 2)) ? t.slice(0, 3) : t.slice(0, 2));
  const shard = (name) => (IX.shards[name] ||= J(`data/search/ix/${name}.json`));
  async function postings(t) { const m = await meta(), n = m.shards[shardKey(m, t)]; if (!n) return []; const D = await shard(n); return D[t] ? dec(D[t]) : []; }
  async function prefix(p) { const m = await meta(), n = m.shards[shardKey(m, p)]; if (!n) return {ids: [], forms: []}; const D = await shard(n);
    const forms = Object.keys(D).filter((k) => k.startsWith(p)); if (forms.length > 4000) throw new Error('prefix');
    return {ids: union(forms.map((k) => dec(D[k]))), forms}; }
  const union = (Ls) => { const s = new Set(); Ls.forEach((L) => L.forEach((x) => s.add(x))); return [...s].sort((a, b) => a - b); };
  const inter = (A, B) => { const s = new Set(B); return A.filter((x) => s.has(x)); };
  const minus = (A, B) => { const s = new Set(B); return A.filter((x) => !s.has(x)); };
  const locate = (m, gi) => { let lo = 0, hi = m.offs.length - 1; while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (m.offs[mid] <= gi) lo = mid; else hi = mid - 1; } const b = m.books[lo]; return {b, k: gi - b.o}; };
  const pidOf = (b, k) => { for (const [s, n] of b.r) { if (k < n) return s + k; k -= n; } return null; };
  const kOf = (b, pid) => { let k = 0; for (const [s, n] of b.r) { if (pid >= s && pid < s + n) return k + pid - s; k += n; } return null; };
  const block = (w, j) => (IX.blocks[w + '-' + j] ||= J(`data/search/t/${w}-${j}.json`));
  async function paraText(w, pid) { const m = await meta(), b = m.byId[w]; if (!b) return null; const k = kOf(b, +pid); if (k == null) return null; const B = await block(w, Math.floor(k / m.block)); return B[k % m.block][2]; }

  // ---------------- запрос: слова, "фраза", начало*, OR, -исключение ----------------
  function parse(q) {
    const parts = q.match(/-?"[^"]*"?|\S+/g) || [], groups = [], not = [], warn = new Set(); let orNext = false;
    if (/[\u0400-\u04ff]/.test(q)) warn.add('cyr');
    for (let raw of parts) {
      if (raw === 'OR' || raw === '|' || raw === 'ИЛИ') { orNext = true; continue; }
      if (raw === 'AND' || raw === 'И' || raw === '&') continue;                       // «и» — это и так пробел
      if (/^NEAR(\/\d+)?$/i.test(raw) && raw !== raw.toLowerCase()) { warn.add('near'); continue; }   // оператор близости пока не поддерживается
      if (raw === 'or' || raw === 'and') warn.add('lower');
      const neg = raw.startsWith('-') && raw.length > 1; if (neg) raw = raw.slice(1);
      const quoted = raw.startsWith('"'); raw = raw.replace(/^"|"$/g, '');
      const words = (raw.match(/[^\s]+/g) || []).flatMap((x) => { const pre = x.endsWith('*'); const ts = tokens(x.replace(/\*+$/, '')).map((t) => ({t: t.n, pre: false})); if (pre && ts.length) ts[ts.length - 1].pre = true; return ts; });
      if (!words.length) continue;
      // однобуквенные слова не входят в индекс: отдельное слово отбрасывается, во фразе проверяется по тексту
      if (words.every((w) => w.t.length < 2 && !w.pre)) { warn.add('short1'); continue; }
      if (words.some((w) => w.t.length < 2)) warn.add('short1');
      const it = words.length === 1 && !quoted ? {kind: 'term', ...words[0]} : {kind: 'phrase', words};
      if (it.kind === 'term' && it.pre && it.t.length < 3) return {err: 'short'};
      if (neg) { not.push(it); continue; }
      if (orNext && groups.length) groups[groups.length - 1].push(it); else groups.push([it]);
      orNext = false;
    }
    return {groups, not, warn: [...warn]};
  }
  const label = (it) => it.kind === 'term' ? it.t + (it.pre ? '*' : '') : '"' + it.words.map((w) => w.t + (w.pre ? '*' : '')).join(' ') + '"';
  async function itemSet(it, info) {
    if (it.kind === 'term') { if (it.pre) { const r = await prefix(it.t); info.forms[label(it)] = r.forms; return r.ids; } return postings(it.t); }
    const ws = it.words.filter((w) => w.t.length > 1 || w.pre);
    const sets = await Promise.all(ws.map((w) => (w.pre ? prefix(w.t).then((r) => r.ids) : postings(w.t))));
    info.phrase = true; return sets.reduce((a, b) => inter(a, b));
  }
  // совпадения в тексте: [начало, конец] для каждого положительного элемента запроса
  const wm = (w, n) => (w.pre ? n.startsWith(w.t) : n === w.t);
  function spans(text, plan) {
    const T = tokens(text), out = [];
    for (const g of plan.groups) for (const it of g) {
      if (it.kind === 'term') T.forEach((t) => wm(it, t.n) && out.push([t.a, t.b]));
      else for (let i = 0; i + it.words.length <= T.length; i++) if (it.words.every((w, j) => wm(w, T[i + j].n))) out.push([T[i].a, T[i + it.words.length - 1].b]);
    }
    return out.sort((a, b) => a[0] - b[0]);
  }
  const hasIt = (T, it) => it.kind === 'term' ? T.some((t) => wm(it, t.n)) : T.some((_, i) => i + it.words.length <= T.length && it.words.every((w, j) => wm(w, T[i + j].n)));
  const verify = (text, plan) => { const T = tokens(text); return plan.groups.every((g) => g.some((it) => hasIt(T, it))) && !plan.not.some((it) => hasIt(T, it)); };
  const hasPhrase = (plan) => plan.groups.some((g) => g.some((it) => it.kind === 'phrase')) || plan.not.some((it) => it.kind === 'phrase');

  async function render(V, C) {
    const {get, esc, toH, fmt, PER, NAT, EN, citeDialog, SITE_URL, pad5} = C;   // C.pageRef — страница скана для абзаца
    const T = (ru, en) => (EN ? en : ru);
    const nm = (s) => (EN && window.I18N && I18N.tr ? I18N.tr(String(s ?? '')) || s : s);
    V.innerHTML = `<div class="wrap loading">${T('Загрузка…', 'Loading…')}</div>`;
    const [works, groups, places] = await Promise.all([get('works.json'), get('groups.json'), get('places.json')]);
    const W = Object.fromEntries(works.map((w) => [w.id, w])), G = Object.fromEntries(groups.map((g) => [g.id, g])), P = Object.fromEntries(places.map((p) => [p.id, p]));
    const gName = (id) => (G[id] ? (EN ? G[id].name_en : G[id].name) : id), pName = (id) => (P[id] ? nm(P[id].name) : id);
    const j0 = (w) => w.j0 || w.year;
    const LANGN = {en: ['английский', 'English'], fr: ['французский', 'French'], de: ['немецкий', 'German'], fi: ['финский', 'Finnish'], it: ['итальянский', 'Italian'], da: ['датский', 'Danish'], no: ['норвежский', 'Norwegian'], pl: ['польский', 'Polish'], cs: ['чешский', 'Czech']};
    const stayN = Object.fromEntries(works.map((w) => [w.stay, w.stay_ru]));
    const DIM = {
      per: [T('Период поездки', 'Period of journey'), Object.keys(PER), (k) => nm(PER[k]), (w) => w.period],
      nat: [T('Страна автора', 'Author’s country'), [...new Set(works.map((w) => w.nat))], (k) => nm(NAT[k] || k), (w) => w.nat],
      stay: [T('Тип поездки', 'Type of journey'), [...new Set(works.map((w) => w.stay))], (k) => nm(stayN[k]), (w) => w.stay],
      lang: [T('Язык текста', 'Language of the text'), [...new Set(works.map((w) => w.lang))], (k) => (LANGN[k] ? T(...LANGN[k]) : k), (w) => w.lang]};
    const FACETS = ['per', 'nat', 'stay', 'lang'];
    // формы названий групп (для подсветки второго народа и подсказки в режиме слов)
    const formsOf = (id) => [...new Set((G[id].forms || []).map((x) => (Array.isArray(x) ? x[0] : x)))];
    const FORM2G = {}; groups.forEach((g) => formsOf(g.id).forEach((f) => { const k = norm(f); if (k.length > 2) FORM2G[k] = g.id; }));

    // ---------------- состояние в адресе ----------------
    const q0 = new URLSearchParams(location.hash.split('?')[1] || '');
    const st = {m: q0.get('m') === 'w' ? 'w' : 'e', g: G[q0.get('g')] ? q0.get('g') : '', g2: G[q0.get('g2')] ? q0.get('g2') : '', pl: P[q0.get('pl')] ? q0.get('pl') : '', q: q0.get('q') || '', s: q0.get('s') || '',
      w: W[q0.get('w')] ? q0.get('w') : '', sib: q0.get('sib') === '1', v: ['k', 'd', 'c'].includes(q0.get('v')) ? q0.get('v') : 'k', o: ['year', 'book', 'left', 'right'].includes(q0.get('o')) ? q0.get('o') : 'year', gb: q0.get('gb') === '1',
      cmp: DIM[q0.get('cmp')] ? q0.get('cmp') : '', a: q0.get('a') || '', b: q0.get('b') || ''};
    FACETS.forEach((f) => { st[f] = DIM[f][1].includes(q0.get(f)) ? q0.get(f) : ''; });
    if (!q0.get('m') && q0.get('q') && !q0.get('g') && !q0.get('pl')) st.m = 'w';
    const urlObj = () => { const o = {m: st.m === 'w' ? 'w' : '', g: st.m === 'e' ? st.g : '', g2: st.m === 'e' ? st.g2 : '', pl: st.m === 'e' ? st.pl : '', q: st.m === 'w' ? st.q : '', s: st.m === 'e' ? st.s : '', w: st.w, sib: st.sib ? '1' : '', v: st.v === 'k' ? '' : st.v, o: st.o === 'year' ? '' : st.o, gb: st.gb ? '1' : '', cmp: st.v === 'c' ? st.cmp : '', a: st.v === 'c' ? st.a : '', b: st.v === 'c' ? st.b : ''};
      FACETS.forEach((f) => (o[f] = st[f])); return o; };
    const qs = (o) => { const s = new URLSearchParams(Object.entries(o).filter(([, v]) => v)).toString(); return '#concordance' + (s ? '?' + s : ''); };
    // новый запрос или фильтр — новая запись в истории (кнопка «Назад» возвращает к прежней выборке); порядок, вкладка — замена записи
    let curU = location.hash;
    const url = (push) => { const h = qs(urlObj()); if (h === location.hash) return; if (push) history.pushState(null, '', h); else history.replaceState(null, '', h); curU = h; };
    // ссылка на вариант текущей выборки: все условия и фильтры сохраняются, меняется только указанное
    const linkQS = (over) => qs(Object.assign(urlObj(), {v: '', cmp: '', a: '', b: '', o: '', gb: ''}, over));
    const opt = (arr, cur) => arr.map(([v, t]) => `<option value="${esc(v)}"${v === cur ? ' selected' : ''}>${esc(t)}</option>`).join('');
    const CAT = (window.CATS || {})[EN ? 'en' : 'ru'] || {}; const cap = (x) => (x ? x[0].toUpperCase() + x.slice(1) : x);
    const byCat = groups.reduce((a, g) => ((a[g.category] ||= []).push(g), a), {});
    const gOpts = (cur) => ((window.CATS || {}).order || Object.keys(byCat)).filter((c) => byCat[c]).map((c) => `<optgroup label="${esc(cap(CAT[c] || c))}">${opt(byCat[c].slice().sort((x, y) => gName(x.id).localeCompare(gName(y.id), EN ? 'en' : 'ru')).map((g) => [g.id, gName(g.id)]), cur)}</optgroup>`).join('');
    const pOpts = opt(places.slice().sort((a, b) => b.mentions - a.mentions).map((p) => [p.id, `${pName(p.id)} (${fmt(p.mentions)})`]), st.pl);
    const EXE = [
      [T('Буряты в Кяхте', 'Buryats in Kyakhta'), 'g=buryat&pl=kiakhta'],
      [T('Якуты и русские в одном абзаце', 'Yakuts and Russians in one paragraph'), 'g=sakha&g2=russian'],
      [T('Ханты у итальянских и немецких авторов', 'Khanty in Italian and German authors'), 'g=khanty&v=c&cmp=nat&a=italian&b=german'],
      [T('Ссыльные: до и после 1880 года', 'Exiles before and after 1880'), 'g=exiles&v=c&cmp=per&a=P2%201856%E2%80%931880&b=P3%201881%E2%80%931904'],
      [T('Казахи («киргизы»): распределение по времени', 'Kazakhs (“Kirghiz”): distribution in time'), 'g=kazakh_kirghiz&v=d'],
      [T('Казахи и ислам', 'Kazakhs and Islam'), 'g=kazakh_kirghiz&s=' + encodeURIComponent('islam* OR mahomet* OR mohammedan* OR mussulman* OR muselm* OR mullah*')]];
    const EXW = [
      [T('Шаманы на всех языках корпуса', 'Shamans in all languages of the corpus'), 'shaman* OR chaman* OR schaman*'],
      [T('Ясак', 'Yasak (fur tribute)'), 'yasak OR iasak OR jassak OR yassak OR iassak OR jasak'],
      [T('Кирпичный чай', 'Brick tea'), '"brick tea" OR "thé en briques" OR Ziegelthee OR Ziegeltee'],
      [T('Кумыс', 'Kumis'), 'koumiss OR kumis OR kumys OR koumys OR kumiss OR koumis'],
      [T('Декабристы', 'Decembrists'), 'decembrist* OR dekabrist* OR décembrist*']];

    V.innerHTML = `<section class="band cc" data-noi18n><div class="wrap">
      <div class="cc-top"><h1>${T('Конкорданс', 'Concordance')}</h1><button class="lnk cc-about" type="button" id="ccAbout">${T('Что это и как считается ▸', 'What it is and how it counts ▸')}</button></div>
      <div class="cc-intro"><p class="lede">${T(
        'Конкорданс — указатель словоупотреблений корпуса в их контексте (<i>key word in context</i>): каждое найденное место дано строкой, где искомое слово стоит в центре, а слева и справа — его непосредственное окружение. Здесь он построен над 109 изданиями 1802–1930 годов на девяти языках и работает в двух режимах. Поиск по народам и местам опирается на разметку упоминаний: засвидетельствованные написания этнонима или топонима (<i>Ostiak, Ostjak, ostiacco…</i>) сведены к одному идентификатору, поэтому разные написания одного народа или места учитываются вместе. Поиск по словам идёт по полному тексту: словоформа, начало слова, фраза, логические операторы. Единица счёта — абзац; частоты нормированы на объём текста выбранных книг. Нормирование не устраняет различий в составе книг разных периодов и стран: например, среди книг 1881–1904 гг. особенно много британских.',
        'A concordance indexes the words of a corpus in their context (<i>key word in context</i>): each occurrence is shown as a line with the search term in the centre and its immediate surroundings on either side. Here it covers 109 editions of 1802–1930 in nine languages and works in two modes. Search by people or place relies on annotated mentions: the attested spellings of an ethnonym or toponym (<i>Ostiak, Ostjak, ostiacco…</i>) are mapped to one identifier, so different spellings of one people or place are counted together. Word search runs over the full text: word form, word beginning, phrase, Boolean operators. The unit of counting is the paragraph; frequencies are normalised by the volume of text in the selected books. Normalisation does not remove differences in the make-up of the books of different periods and countries: British books, for example, are especially numerous in 1881–1904.')}</p>
      <details class="cc-method"><summary>${T('Методические замечания', 'Notes on method')}</summary>
        <ul>
          <li>${T('<b>Нормализация.</b> Регистр и диакритика не различаются (<i>Tungüsen</i> = <i>Tungusen</i>, <i>ß</i> = <i>ss</i>). Морфология не учитывается: формы ищутся по началу слова (<code>shaman*</code> найдёт <i>shamans, shamanism</i>). Стемминг не применяется сознательно: на текстах с ошибками распознавания он даёт больше ложных совпадений, чем пользы.', '<b>Normalisation.</b> Case and diacritics are ignored (<i>Tungüsen</i> = <i>Tungusen</i>, <i>ß</i> = <i>ss</i>). Morphology is not modelled: forms are found by word beginning (<code>shaman*</code> finds <i>shamans, shamanism</i>). Stemming is deliberately not applied: on texts with OCR errors it produces more false matches than it helps.')}</li>
          <li>${T('<b>Разметка народов и мест.</b> Упоминания выявлены автоматически по словарям форм на языках корпуса; неоднозначные названия сопоставлены с пониженной уверенностью. Формы, по которым найден народ, перечислены над результатом.', '<b>Annotation of peoples and places.</b> Mentions are identified automatically from lexicons of forms in the corpus languages; ambiguous names are mapped with lower confidence. The forms used to find a people are listed above the results.')}</li>
          <li>${T('<b>Распознавание.</b> Большинство текстов получены распознаванием сканов. Искажённые написания не находятся: перечисляйте варианты через OR и сверяйте спорные места со сканом страницы в читалке.', '<b>OCR.</b> Most texts were produced by optical character recognition. Garbled spellings are not found: list variants with OR and check doubtful passages against the page scan in the reader.')}</li>
          <li>${T('<b>Единица и нормировка.</b> Считаются абзацы, а не отдельные словоупотребления. Показываются две меры: доля абзацев (абзацы с совпадением / все абзацы выбранных книг) и частота «на 10 тыс. слов» = число абзацев / объём текста выбранных книг × 10 000; при фильтре «только о Сибири» — абзацы и объём текста о Сибири. Обе меры чувствительны к числу книг: если в группе одна-две книги, сравнение отражает манеру отдельных авторов.', '<b>Unit and normalisation.</b> Paragraphs are counted, not individual tokens. Two measures are shown: the share of paragraphs (paragraphs with a match / all paragraphs of the selected books) and the frequency “per 10,000 words” = number of paragraphs / volume of text of the selected books × 10,000; with “only about Siberia”, the paragraphs and text about Siberia. Both are sensitive to the number of books: with one or two books in a group, a comparison reflects individual authors.')}</li>
          <li>${T('<b>Абзацы о Сибири.</b> Каждому абзацу приписан регион: по местам, названным в нём, а если их нет — по предыдущим абзацам той же главы. «О Сибири» — абзацы, отнесённые к Западной и Восточной Сибири, Якутии и Северо-Востоку, Дальнему Востоку, Камчатке и Чукотке, арктическому побережью и Степному краю (казахские степи). Поэтому описание казахов в Туркестане или бурят в Монголии помечено «вне Сибири».', '<b>Paragraphs about Siberia.</b> Each paragraph is assigned a region from the places it names, or, if it names none, from the preceding paragraphs of the same chapter. “About Siberia” means paragraphs assigned to Western or Eastern Siberia, Yakutia and the North-East, the Far East, Kamchatka and Chukotka, the Arctic coast or the Steppe region (Kazakh steppes). Kazakhs described in Turkestan or Buryats in Mongolia are therefore marked “outside Siberia”.')}</li>
          <li>${T('<b>Абзацы и служебный текст.</b> В распознанном тексте около 12 тыс. абзацев были разорваны границей страницы (часть обрывается на полуслове, продолжение начинается со строчной буквы, иногда через колонтитул). Такие части считаются одним абзацем под номером первой части; номера продолжений сохранены и ведут в тот же абзац читалки. Оглавления, предметные указатели и колонтитулы (около 9 тыс. строк) из поиска и подсчётов исключены. Склейка автоматическая: единичные ошибки возможны. Однобуквенные слова (<i>a, à, e, i</i>) в указатель не входят. Номер страницы в ссылке — страница скана в Internet Archive, а не печатная пагинация.', '<b>Paragraphs and apparatus.</b> About 12,000 paragraphs of the OCR text were split by a page break (one part breaks off mid-sentence, the continuation starts in lower case, sometimes after a running head). Such parts count as one paragraph under the number of the first part; the numbers of continuations are kept and lead to the same paragraph in the reader. Tables of contents, indexes and running heads (about 9,000 lines) are excluded from search and counts. The joining is automatic, so isolated errors are possible. One-letter words (<i>a, à, e, i</i>) are not indexed. The page number in a citation is the page of the scan in the Internet Archive, not the printed pagination.')}</li>
          <li>${T('<b>Воспроизводимость.</b> Адрес страницы хранит запрос и фильтры; номера абзацев постоянны; выборку можно выгрузить в CSV, а каждую строку — процитировать.', '<b>Reproducibility.</b> The page address stores the query and filters; paragraph numbers are permanent; a selection can be exported as CSV and every line cited.')}</li>
        </ul></details></div>
      <div class="cc-modes" role="tablist"><button role="tab" data-m="e">${T('Народ или место', 'People or place')}</button><button role="tab" data-m="w">${T('Слово или фраза', 'Word or phrase')}</button><a role="tab" href="#concordance/meaning" title="${T('Поиск абзацев, близких запросу по смыслу, на всех языках корпуса', 'Find paragraphs close to the query in meaning, in all languages of the corpus')}">${T('По смыслу', 'By meaning')}</a></div>
      <div class="cc-q" id="ccQ"></div>
      <div class="cc-grid nof" id="ccG"><aside class="cc-facets" id="ccF" aria-label="${T('Фильтры', 'Filters')}"></aside><div class="cc-main" id="ccOut"></div></div>
    </div></section>`;
    const $ = (i) => document.getElementById(i);
    const out = $('ccOut');
    // после запроса вступление сворачивается, чтобы результат был на первом экране
    $('ccAbout').onclick = () => { const c = document.querySelector('.cc'); c.classList.toggle('show-intro'); $('ccAbout').textContent = c.classList.contains('show-intro') ? T('Скрыть пояснение ▴', 'Hide the explanation ▴') : T('Что это и как считается ▸', 'What it is and how it counts ▸'); };

    // ---------------- строка запроса ----------------
    function qbar() {
      document.querySelectorAll('[data-m]').forEach((b) => { b.classList.toggle('on', b.dataset.m === st.m); b.setAttribute('aria-selected', b.dataset.m === st.m); });
      $('ccQ').innerHTML = st.m === 'e' ? `<div class="cc-row">
          <label>${T('Народ, группа', 'People, group')}<select id="qG"><option value="">—</option>${gOpts(st.g)}</select></label>
          <label>${T('и ещё народ', 'and another people')}<select id="qG2"${st.g ? '' : ' disabled'}><option value="">—</option>${gOpts(st.g2)}</select></label>
          <label>${T('Место', 'Place')}<select id="qP"><option value="">—</option>${pOpts}</select></label>
          <label class="grow" title="${T('Оставляет только те абзацы о выбранном народе или месте, где встречается это слово. Ищется по полному тексту на языке оригинала: islam* найдёт Islam, islamisch, Islamism; русское «ислам» не найдёт ничего. Синтаксис — как в режиме «Слово или фраза».', 'Keeps only the paragraphs about the selected people or place that contain this word. Searches the full text in the original language: islam* finds Islam, islamisch, Islamism. Syntax as in “Word or phrase” mode.')}">${T('…и в том же абзаце слово', '…and in the same paragraph the word')}<input type="search" id="qS" value="${esc(st.s)}" placeholder="${st.g || st.pl ? 'islam*  ·  mahomet* OR mullah*' : T('сначала выберите народ или место', 'first choose a people or place')}" autocomplete="off" spellcheck="false"${st.g || st.pl ? '' : ' disabled'}></label></div>
          <p class="cc-syn small mute">${T('Слово ищется по полному тексту на языке оригинала (<code>islam*</code>, <code>"brick tea"</code>, <code>yasak OR iasak</code>); оставляются только абзацы о выбранном народе или месте, где оно встречается.', 'The word is searched in the full text in the original language (<code>islam*</code>, <code>"brick tea"</code>, <code>yasak OR iasak</code>); only paragraphs about the selected people or place that contain it are kept.')}</p>
          <p class="cc-ex"><span class="mute">${T('Например:', 'For example:')}</span> ${EXE.map(([t, h]) => `<a href="#concordance?${h}">${esc(t)}</a>`).join(' · ')}</p>`
        : `<form class="cc-row cc-wq" id="qF"><label class="grow">${T('Слово, фраза или выражение', 'Word, phrase or expression')}<input type="search" id="qW" value="${esc(st.q)}" placeholder='shaman*  ·  "brick tea"  ·  yasak OR iasak  ·  -Irkutsk' autocomplete="off" spellcheck="false"></label><button class="primary">${T('Найти', 'Search')}</button></form>
          <p class="cc-syn small mute">${T('Пробел — «и»; <code>OR</code> — «или»; <code>"…"</code> — фраза; <code>слово*</code> — начало слова (от 3 букв); <code>-слово</code> — исключить. Регистр и диакритика не важны.', 'Space means “and”; <code>OR</code> — “or”; <code>"…"</code> — phrase; <code>word*</code> — word beginning (3+ letters); <code>-word</code> — exclude. Case and diacritics do not matter.')}</p>
          <p class="cc-ex"><span class="mute">${T('Например:', 'For example:')}</span> ${EXW.map(([t, q]) => `<a href="#concordance?m=w&q=${encodeURIComponent(q)}">${esc(t)}</a>`).join(' · ')}</p>`;
      const on = (id, ev, f) => { const e = $(id); if (e) e.addEventListener(ev, f); };
      on('qG', 'change', (e) => { st.g = e.target.value; if (!st.g) st.g2 = ''; reset(); });
      on('qG2', 'change', (e) => { st.g2 = e.target.value; reset(); });
      on('qP', 'change', (e) => { st.pl = e.target.value; reset(); });
      let tm; on('qS', 'input', (e) => { clearTimeout(tm); tm = setTimeout(async () => { st.s = e.target.value.trim(); await sFilter(); draw(true); }, 450); });
      on('qF', 'submit', (e) => { e.preventDefault(); st.q = $('qW').value.trim(); reset(); });
    }
    const reset = () => { st.a = st.b = ''; qbar(); run(true); };
    document.querySelectorAll('[data-m]').forEach((b) => b.addEventListener('click', () => { if (st.m === b.dataset.m) return; st.m = b.dataset.m; st.v = 'k'; FACETS.forEach((f) => (st[f] = '')); st.w = ''; qbar(); run(true); if (st.m === 'w') $('qW').focus(); }));

    // ---------------- выборка ----------------
    let ALL = [], plan = null, info = {}, rows = [];
    // возврат из читалки: прокрутка и число показанных строк восстанавливаются (sessionStorage, по адресу выборки)
    let firstDraw = true, lastY = scrollY, restore = null;
    try { const x = JSON.parse(sessionStorage.getItem('cc:pos') || 'null'); if (x && x.u === location.hash) restore = x; } catch (e) {}
    const onScroll = () => { lastY = scrollY; }; window.addEventListener('scroll', onScroll, {passive: true});
    // «Слово в абзаце» в режиме народов: тот же полнотекстовый индекс, что и в режиме слов
    let sKeys = null, sPlan = null, sErr = '', sInfo = null, sApprox = false;
    const toKeys = (m, ids) => new Set(ids.map((gi) => { const {b, k} = locate(m, gi); return b.id + ':' + pad5(pidOf(b, k)); }));
    async function sFilter() {
      sKeys = null; sPlan = null; sErr = ''; sInfo = null; sApprox = false;
      if (st.m !== 'e' || !st.s) return;
      const pl = parse(st.s);
      if (pl.err) { sErr = T('Для поиска по началу слова нужно не меньше трёх букв.', 'A word-beginning search needs at least three letters.'); return; }
      if (!pl.groups.length && !pl.not.length) { if (pl.warn.length) sErr = warnText(pl.warn); return; }
      const m = await meta(), inf = {forms: {}};
      try {
        // отбор идёт внутри уже найденных абзацев о народе / месте
        let keys = new Set(ALL.map((r) => r.w + ':' + r.p));
        if (pl.groups.length) {
          const gsets = await Promise.all(pl.groups.map((g) => Promise.all(g.map((it) => itemSet(it, inf))).then(union)));
          const K = toKeys(m, gsets.sort((a, b) => a.length - b.length).reduce((a, b) => inter(a, b)));
          keys = new Set([...keys].filter((k) => K.has(k)));
        }
        for (const it of pl.not) if (it.kind === 'term') { const K = toKeys(m, await itemSet(it, inf)); keys = new Set([...keys].filter((k) => !K.has(k))); }
        // фразы (и OR с фразой) проверяются по полному тексту абзаца
        if (hasPhrase(pl)) {
          if (keys.size <= 3000) { const keep = new Set(); await Promise.all([...keys].map(async (k) => { const i = k.lastIndexOf(':'); const t = await paraText(k.slice(0, i), k.slice(i + 1)); if (t && verify(t, pl)) keep.add(k); })); keys = keep; }
          else sApprox = true;
        }
        sKeys = keys; sPlan = pl; sInfo = inf;
      } catch (e) { sErr = T('Слишком общее начало слова: добавьте букв.', 'The word beginning is too general: add more letters.'); }
    }
    const sOn = () => st.m === 'e' && !!st.s && (!!sKeys || !!sErr);
    const sPass = (r) => !sOn() || (!!sKeys && sKeys.has(r.w + ':' + r.p));
    const warnText = (W0) => W0.map((k) => ({
      cyr: T('Тексты корпуса — на языках оригинала (английский, немецкий, французский, итальянский, скандинавские, польский, чешский); русские слова в них не встречаются. Ищите по написанию оригинала: <code>shaman*</code>, <code>islam*</code>.', 'The texts are in their original languages; Cyrillic words do not occur in them. Search by the original spelling: <code>shaman*</code>, <code>islam*</code>.'),
      near: T('Оператор близости <code>NEAR</code> пока не поддерживается: условие понято как «оба слова в одном абзаце».', 'The proximity operator <code>NEAR</code> is not supported yet: the condition is read as “both words in one paragraph”.'),
      lower: T('Строчные <code>or</code> / <code>and</code> понимаются как обычные слова; для «или» пишите заглавными: <code>OR</code>.', 'Lower-case <code>or</code> / <code>and</code> are read as ordinary words; for “or” write <code>OR</code> in capitals.'),
      short1: T('Однобуквенные слова (<i>a, à, i, e</i>) не входят в указатель: как отдельное слово они не ищутся, во фразе проверяются по тексту.', 'One-letter words (<i>a, à, i, e</i>) are not indexed: on their own they are not searched; inside a phrase they are checked against the text.')}[k])).join(' ');
    async function evRows(kind, id) { const d = await J(`data/evidence/${kind}/${id}.json`).catch(() => ({r: []})); return d.r; }
    let runTok = 0, pushNext = false;
    async function run(push) {
      const my = ++runTok; pushNext = !!push; firstDraw = true; ALL = []; plan = null; info = {};
      if (st.m === 'e') {
        if (!st.g && !st.pl) return landing();
        out.innerHTML = `<p class="mute">${T('Загрузка…', 'Loading…')}</p>`;
        const [g, g2, p] = await Promise.all([st.g ? evRows('g', st.g) : null, st.g2 ? evRows('g', st.g2) : null, st.pl ? evRows('p', st.pl) : null]);
        const key = (r) => r[0] + ':' + r[1];
        let R = g || p;
        if (g && g2) { const s = new Set(g2.map(key)); R = R.filter((r) => s.has(key(r))); }
        if (g && p) { const s = new Set(p.map(key)); R = R.filter((r) => r[5].includes(st.pl) || s.has(key(r))); }
        ALL = R.filter((r) => W[r[0]]).map((r) => ({w: r[0], p: pad5(r[1]), sib: !!r[2], txt: r[3], sp: r[4], oth: r[5], kind: g ? 'g' : 'p'}));
        await sFilter(); await meta();
      } else {
        if (!st.q) return landing();
        out.innerHTML = `<p class="mute">${T('Поиск по корпусу…', 'Searching the corpus…')}</p>`;
        plan = parse(st.q);
        if (plan.err) { out.innerHTML = `<p>${T('Для поиска по началу слова нужно не меньше трёх букв (<code>sha*</code>).', 'A word-beginning search needs at least three letters (<code>sha*</code>).')}</p>`; return; }
        if (!plan.groups.length) { out.innerHTML = `<p>${T('В запросе нет слов, по которым можно искать.', 'The query contains no searchable words.')}</p>${plan.warn.length ? `<p class="cc-hint cc-warn">${warnText(plan.warn)}</p>` : ''}`; return; }
        const m = await meta(); info = {forms: {}};
        let ids;
        try {
          const gsets = await Promise.all(plan.groups.map((g) => Promise.all(g.map((it) => itemSet(it, info))).then(union)));
          ids = gsets.sort((a, b) => a.length - b.length).reduce((a, b) => inter(a, b));
          for (const it of plan.not) ids = minus(ids, it.kind === 'term' ? await itemSet(it, info) : []);
        } catch (e) { out.innerHTML = `<p>${T('Слишком общее начало слова: уточните его (больше букв).', 'The word beginning is too general: add more letters.')}</p>`; return; }
        ALL = ids.map((gi) => { const {b, k} = locate(m, gi); return {w: b.id, p: pad5(pidOf(b, k)), sib: !!(m.sibBits[gi >> 3] & (1 << (gi & 7))), k, gi}; }).filter((r) => W[r.w]);
        // фразы и исключённые фразы проверяются по тексту абзацев, если блоков немного
        info.approx = false;
        if (hasPhrase(plan)) {
          const need = new Set(ALL.map((r) => r.w + '-' + Math.floor(r.k / m.block)));
          if (need.size <= 260) { await Promise.all([...need].map((x) => { const [w, j] = [x.slice(0, x.lastIndexOf('-')), +x.slice(x.lastIndexOf('-') + 1)]; return block(w, j); }));
            const keep = []; for (const r of ALL) { const B = await block(r.w, Math.floor(r.k / m.block)); r.txt = B[r.k % m.block][2]; if (verify(r.txt, plan)) keep.push(r); } ALL = keep; }
          else info.approx = true;
        }
      }
      if (my !== runTok || !out.isConnected) return;
      draw();
    }
    const pass = (w, ex = {}) => !!w && (!st.w || w.id === st.w) && FACETS.every((f) => (ex[f] !== undefined ? DIM[f][3](w) === ex[f] : !st[f] || DIM[f][3](w) === st[f]));
    const select = (ex) => ALL.filter((r) => pass(W[r.w], ex) && (!st.sib || r.sib) && sPass(r));
    let sibN = null;
    const paraTot = (ex) => { const m = IX.meta; if (!m) return 0;
      if (st.sib && !sibN) { sibN = {}; for (const b of m.books) { let c = 0; for (let gi = b.o; gi < b.o + b.n; gi++) if (m.sibBits[gi >> 3] & (1 << (gi & 7))) c++; sibN[b.id] = c; } }
      return works.filter((w) => pass(w, ex)).reduce((a, w) => a + (m.byId[w.id] ? (st.sib ? sibN[w.id] : m.byId[w.id].n) : 0), 0); };
    const share = (n, ex) => { const t = paraTot(ex); return t ? (100 * n) / t : 0; };
    const pct = (v) => (v >= 10 ? fmt(v, 0) : v >= 1 ? fmt(v, 1) : v >= 0.01 ? fmt(v, 2) : '< ' + fmt(0.01, 2)) + ' %';
    const words = (ex) => works.filter((w) => pass(w, ex)).reduce((a, w) => a + ((st.sib ? w.words_sib : w.words) || 0), 0);
    const per10k = (n, ex) => { const x = words(ex); return x ? (n / x) * 1e4 : 0; };

    // ---------------- фасеты ----------------
    function facets() {
      const cnt = (f) => { const C = {}; const ex = {}; ALL.forEach((r) => { const w = W[r.w]; if (!w || (st.w && w.id !== st.w) || (st.sib && !r.sib)) return; if (!sPass(r)) return; if (!FACETS.every((g) => g === f || !st[g] || DIM[g][3](w) === st[g])) return; const k = DIM[f][3](w); C[k] = (C[k] || 0) + 1; }); return C; };
      const bookC = {}; select({}).forEach((r) => (bookC[r.w] = (bookC[r.w] || 0) + 1));
      $('ccG').classList.remove('nof'); $('ccF').innerHTML = FACETS.map((f) => { const C = cnt(f); const vals = DIM[f][1].filter((k) => C[k] || st[f] === k); if (f !== 'per') vals.sort((a, b) => (C[b] || 0) - (C[a] || 0));   // периоды — по хронологии
          return vals.length ? `<div class="cc-fc"><h3>${esc(DIM[f][0])}</h3><ul>${vals.map((k) => `<li><button data-f="${f}" data-v="${esc(k)}" class="${st[f] === k ? 'on' : ''}"><span>${esc(DIM[f][2](k))}</span><b>${fmt(C[k] || 0)}</b></button></li>`).join('')}</ul></div>` : ''; }).join('')
        + `<div class="cc-fc"><h3>${T('Книга', 'Book')}</h3><select id="fW" aria-label="${T('Книга', 'Book')}"><option value="">${T('все книги', 'all books')}</option>${opt(Object.entries(bookC).sort((a, b) => W[a[0]].year - W[b[0]].year).map(([w, n]) => [w, `${W[w].label} (${n})`]).concat(st.w && !bookC[st.w] ? [[st.w, W[st.w].label]] : []), st.w)}</select></div>
        <label class="chk cc-sib"><input type="checkbox" id="fSib"${st.sib ? ' checked' : ''}> ${T('только абзацы о Сибири', 'only paragraphs about Siberia')}</label>
        ${FACETS.some((f) => st[f]) || st.w || st.sib ? `<button class="lnk" id="fClr">${T('сбросить фильтры', 'clear filters')}</button>` : ''}`;
      $('ccF').querySelectorAll('[data-f]').forEach((b) => b.addEventListener('click', () => { const f = b.dataset.f; st[f] = st[f] === b.dataset.v ? '' : b.dataset.v; draw(true); }));
      $('fW').addEventListener('change', (e) => { st.w = e.target.value; draw(true); });
      $('fSib').addEventListener('change', (e) => { st.sib = e.target.checked; draw(true); });
      const c = $('fClr'); if (c) c.onclick = () => { FACETS.forEach((f) => (st[f] = '')); st.w = ''; st.sib = false; draw(true); };
    }

    // ---------------- стартовая страница режима ----------------
    function landing() {
      url(pushNext); pushNext = false; $('ccF').innerHTML = ''; $('ccG').classList.add('nof'); document.querySelector('.cc').classList.remove('has-q');
      if (st.m === 'e' && st.w) {
        const w = W[st.w], tg = (w.top_groups || []).map((g) => [groups.find((x) => x.name === g[0]), g[1]]).filter((x) => x[0]);
        out.innerHTML = `<h2 class="cc-h2">${esc(w.label)}: ${T('народы в книге', 'peoples in the book')}</h2><p class="small mute">${T('Выберите народ, чтобы увидеть все его контексты в этой книге, или переключитесь на поиск по словам.', 'Choose a people to see all its contexts in this book, or switch to word search.')}</p>
          <div class="chips">${tg.map(([g, n]) => `<a class="chip" href="#concordance?w=${esc(st.w)}&g=${esc(g.id)}">${esc(gName(g.id))} · ${n}</a>`).join('')}</div>`;
        return;
      }
      if (st.m === 'e') {
        const top = groups.filter((g) => g.category === 'indigenous').sort((a, b) => b.mentions - a.mentions).slice(0, 16), tp = places.filter((p) => p.sib).sort((a, b) => b.mentions - a.mentions).slice(0, 16);
        out.innerHTML = `<h2 class="cc-h2">${T('Чаще всего упоминаются', 'Most often mentioned')}</h2><div class="chips">${top.map((g) => `<a class="chip" href="#concordance?g=${esc(g.id)}" title="${T('упоминаний в корпусе', 'mentions in the corpus')}">${esc(gName(g.id))} · ${fmt(g.mentions)}</a>`).join('')}</div>
          <div class="chips" style="margin-top:10px">${tp.map((p) => `<a class="chip" href="#concordance?pl=${esc(p.id)}">${esc(pName(p.id))} · ${fmt(p.mentions)}</a>`).join('')}</div>
          <p class="small mute" style="margin-top:14px">${T('Число на плашке — упоминания названия во всём корпусе; в выдаче считаются абзацы (в одном абзаце бывает несколько упоминаний, а часть упоминаний приходится на служебные места). Условия складываются: «народ + второй народ» — абзацы, где названы оба; «народ + место» — абзацы о народе, где названо и место; «…и в том же абзаце слово» оставляет абзацы, где есть ещё и это слово.', 'The number on a chip is the count of mentions in the whole corpus; results count paragraphs (one paragraph may contain several mentions). Conditions combine: “people + another people” gives paragraphs naming both; “people + place” gives paragraphs about the people that also name the place; “…and in the same paragraph the word” keeps paragraphs that also contain that word.')}</p>`;
      } else {
        const say = (n) => { if (out.isConnected && !ALL.length && st.m === 'w' && !st.q) out.innerHTML = `<p class="mute">${T(`Поиск идёт по всем ${fmt(n)} абзацам корпуса. Введите слово или выражение либо выберите пример выше.`, `The search covers all ${fmt(n)} paragraphs of the corpus. Enter a word or expression or choose an example above.`)}</p>`; };
        out.innerHTML = `<p class="mute">${T('Введите слово или выражение либо выберите пример выше.', 'Enter a word or expression or choose an example above.')}</p>`;
        meta().then((m) => say(m.n)).catch(() => {});
      }
    }

    // ---------------- результат ----------------
    const titleOf = () => st.m === 'e' ? [st.g && gName(st.g), st.g2 && gName(st.g2), st.pl && pName(st.pl)].filter(Boolean).join(' + ') + (st.s ? ` · «${st.s}»` : '') : st.q;
    const qLabel = () => st.m === 'e' ? titleOf() : st.q;
    const nLine = () => { const nb = new Set(rows.map((r) => r.w)).size, sh = share(rows.length, {});
      return `${fmt(rows.length)} ${T(plural(rows.length, 'абзац', 'абзаца', 'абзацев'), rows.length === 1 ? 'paragraph' : 'paragraphs')} ${T('в', 'in')} ${fmt(nb)} ${T(plural(nb, 'книге', 'книгах', 'книгах'), nb === 1 ? 'book' : 'books')}${rows.length ? `${sh ? ` · <span title="${T('доля от всех абзацев выбранных книг', 'share of all paragraphs of the selected books')}">${pct(sh)} ${T('абзацев', 'of paragraphs')}</span>` : ''} · <span title="${T('абзацы с совпадением на 10 тыс. слов текста выбранных книг', 'paragraphs with a match per 10,000 words of the selected books')}">${fmt(per10k(rows.length, {}), 2)} ${T('на 10 тыс. слов', 'per 10,000 words')}</span>` : ''}${info.approx ? ` · <span class="cc-warn">${T('фраза проверяется по тексту при показе: число абзацев уточняется при прокрутке', 'the phrase is checked against the text as lines are shown: the count is refined while scrolling')}</span>` : ''}`; };
    function draw(push) {
      url(push || pushNext); pushNext = false; facets();
      rows = select({});
      const nb = new Set(rows.map((r) => r.w)).size;
      const forms = st.m === 'e' ? [st.g, st.g2].filter(Boolean).map((id) => `<span class="cc-forms"><b>${esc(gName(id))}:</b> ${formsOf(id).slice(0, 14).map((f) => `<i>${esc(f)}</i>`).join(', ')}${formsOf(id).length > 14 ? ' …' : ''}</span>`).join('') : '';
      // для поиска по началу слова — какие словоформы корпуса вошли в выборку (их стоит просмотреть: «chaman*» захватывает и топоним Chamanai)
      const fInfo = st.m === 'w' ? info : sInfo;
      const wforms = fInfo && fInfo.forms ? Object.entries(fInfo.forms).map(([k, F]) => `<details class="cc-forms"><summary><code>${esc(k)}</code> — ${F.length} ${T(plural(F.length, 'словоформа', 'словоформы', 'словоформ'), 'word forms')}</summary><span>${F.slice(0, 120).map(esc).join(', ')}${F.length > 120 ? ' …' : ''}</span></details>`).join('') : '';
      // подсказка: запрос — одна из форм этнонима из словаря
      let hint = '';
      if (st.m === 'w' && plan && plan.groups.length === 1 && plan.groups[0].length === 1 && plan.groups[0][0].kind === 'term') { const it0 = plan.groups[0][0], fk = FORM2G[it0.t] ? it0.t : it0.pre ? Object.keys(FORM2G).find((k) => k.startsWith(it0.t)) : null, gid = fk ? FORM2G[fk] : null;
        if (gid) hint = `<p class="cc-hint">${T(`Это написание этнонима «${esc(gName(gid))}». В режиме «народ или место» учитываются все его формы (${formsOf(gid).length}) сразу:`, `This is a spelling of the ethnonym “${esc(gName(gid))}”. The “people or place” mode covers all its forms (${formsOf(gid).length}) at once:`)} <a href="#concordance?g=${esc(gid)}">${T('открыть', 'open')} →</a></p>`; }
      if (st.m === 'w' && plan && plan.warn && plan.warn.length) hint += `<p class="cc-hint cc-warn">${warnText(plan.warn)}</p>`;
      if (st.m === 'e' && st.s) {
        const sw = parse(st.s).warn || [];
        const inSel = sKeys ? ALL.filter((r) => sKeys.has(r.w + ':' + r.p)).length : 0;
        if (sw.length) hint += `<p class="cc-hint cc-warn">${warnText(sw)}</p>`;
        if (sErr) hint += `<p class="cc-hint cc-warn">${sErr}</p>`;
        else if (!rows.length && inSel) hint += `<p class="cc-hint">${T(`Слово встречается в ${fmt(inSel)} ${plural(inSel, 'абзаце', 'абзацах', 'абзацах')} об этом народе или месте, но их отсекают фильтры слева.`, `The word occurs in ${fmt(inSel)} paragraphs about this people or place, but the filters on the left exclude them.`)} <button class="lnk" id="hClr">${T('сбросить фильтры', 'clear filters')}</button></p>`;
        else if (!rows.length) hint += `<p class="cc-hint">${T(`В этих абзацах нет слова «${esc(st.s)}». Тексты на языке оригинала: попробуйте английское, немецкое, французское написание и звёздочку для окончаний (<code>islam*</code>, <code>mahomet* OR muham*</code>).`, `None of these paragraphs contains “${esc(st.s)}”. Try other spellings and an asterisk for endings (<code>islam*</code>, <code>mahomet* OR muham*</code>).`)}</p>`;
        else if (sKeys && sPlan && !sPlan.groups.length) hint += `<p class="cc-hint">${T(`Исключены абзацы, где встречается <code>${esc(st.s.replace(/(^|\s)-/g, '$1'))}</code>; осталось ${fmt(rows.length)}.`, `Paragraphs containing <code>${esc(st.s.replace(/(^|\s)-/g, '$1'))}</code> are excluded; ${fmt(rows.length)} remain.`)}`
        else if (sKeys) hint += `<p class="cc-hint">${T(`Оставлены абзацы, где встречается <code>${esc(st.s)}</code>: ${fmt(rows.length)}. Под каждой строкой — это слово в своём окружении (синим).`, `Kept the paragraphs containing <code>${esc(st.s)}</code>: ${fmt(rows.length)}. Under each line the word is shown in its own context (blue).`)}${sApprox ? ' <span class="cc-warn">' + T('Фраза проверена не во всех абзацах: выборка велика, число указано с запасом.', 'The phrase was not checked in every paragraph: the count is an upper bound.') + '</span>' : ''}</p>`;
      }
      const links = [];
      if (st.m === 'e' && st.g) { links.push(`<a href="#people-${toH(st.g)}">${T('карточка народа', 'profile of the people')}</a>`); links.push(`<a href="#atlas?g=${esc(st.g)}">${T('на карте', 'on the map')}</a>`); }
      if (st.m === 'e' && st.g && st.g2) { const [a, b] = [st.g, st.g2].sort(); links.push(`<a href="#links?sel=${encodeURIComponent('e:' + a + '|' + b)}">${T('эта связь в сети «Связи»', 'this link in the Networks')}</a>`); }
      else if (st.m === 'e' && st.g) links.push(`<a href="#links?sel=${encodeURIComponent('n:' + st.g)}">${T('связи народа', 'links of the people')}</a>`);
      if (st.w) links.push(`<a href="#book-${toH(st.w)}">${T('страница книги', 'book page')}</a>`);
      if (st.m === 'e' && st.g) links.push(`<a href="#analytics/motifs?g=${encodeURIComponent(st.g)}">${T('о чём о нём пишут: карта мотивов', 'what is written about it: map of motifs')}</a>`);
      if (st.m === 'w' && st.q) links.push(`<a href="#concordance/meaning?q=${encodeURIComponent(st.q.replace(/\*|\bOR\b|"/g, ' ').replace(/\s+/g, ' ').trim())}">≈ ${T('искать по смыслу на всех языках', 'search by meaning in all languages')}</a>`);
      out.innerHTML = `<div class="cc-head"><div><h2>${esc(titleOf())}</h2>
          <p class="cc-n" id="ccN">${nLine()}</p>
          ${forms || wforms ? `<p class="small mute cc-fl">${forms}${wforms}</p>` : ''}${hint}
          ${links.length ? `<p class="small cc-links">${links.join(' · ')}</p>` : ''}</div>
        <div class="cc-tools"><button id="cCsv"${rows.length ? '' : ' disabled'}>CSV</button><button id="cLink">${T('ссылка на выборку', 'link to the selection')}</button></div></div>
        <div class="cc-tabs" role="tablist"><button role="tab" data-v="k">${T('Контексты', 'Contexts')}</button><button role="tab" data-v="d">${T('Распределение', 'Distribution')}</button><button role="tab" data-v="c">${T('Сравнение', 'Comparison')}</button></div>
        <div id="ccV"></div>`;
      out.querySelectorAll('[data-v]').forEach((b) => { b.classList.toggle('on', b.dataset.v === st.v); b.setAttribute('aria-selected', b.dataset.v === st.v); b.onclick = () => { st.v = b.dataset.v; draw(); }; });
      const hc = $('hClr'); if (hc) hc.onclick = () => { FACETS.forEach((f) => (st[f] = '')); st.w = ''; st.sib = false; draw(true); };
      document.querySelector('.cc').classList.add('has-q');
      if (firstDraw) { firstDraw = false; const h = out.querySelector('.cc-head'); if (h && !restore && h.getBoundingClientRect().top > innerHeight * 0.55) window.scrollTo(0, scrollY + h.getBoundingClientRect().top - 120); }
      $('cCsv').onclick = csv;
      $('cLink').onclick = async (e) => { try { await navigator.clipboard.writeText(location.href); e.target.textContent = T('ссылка скопирована', 'link copied'); } catch (x) { prompt('', location.href); } };
      if (!rows.length) { $('ccV').innerHTML = `<p>${T('Нет абзацев, отвечающих условиям. Ослабьте фильтры или измените запрос.', 'No paragraphs match. Relax the filters or change the query.')}</p><div id="ccSug"></div>`;
        const pl0 = st.m === 'w' ? plan : sPlan, q0 = st.m === 'w' ? st.q : st.s;
        if (pl0 && (st.m === 'w' ? !ALL.length : sKeys && !sKeys.size)) suggest(pl0, q0).then((h) => { const e = $('ccSug'); if (e && h) e.innerHTML = h; });
        return; }
      st.v === 'k' ? kwic() : st.v === 'd' ? dist() : compare();
    }

    // похожие словоформы указателя для слов запроса, которых нет в корпусе (опечатка, другое написание)
    const lev = (a, b, mx) => { if (Math.abs(a.length - b.length) > mx) return mx + 1; let p = [...Array(b.length + 1).keys()];
      for (let i = 1; i <= a.length; i++) { const c = [i]; let lo = i; for (let j = 1; j <= b.length; j++) { c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); lo = Math.min(lo, c[j]); } if (lo > mx) return mx + 1; p = c; } return p[b.length]; };
    async function suggest(pl, q) {
      const m = await meta(), out0 = [];
      for (const it of pl.groups.flat().filter((x) => x.kind === 'term' && !x.pre && x.t.length >= 3)) {
        if ((await postings(it.t)).length) continue;
        const mx = it.t.length <= 5 ? 1 : 2, keys = new Set([shardKey(m, it.t), it.t.slice(0, 2)].concat(it.t.length > 2 ? [it.t[0] + it.t[2]] : []));
        const C = []; for (const k of keys) { const n = m.shards[k]; if (!n) continue; const D = await shard(n); for (const [f, v] of Object.entries(D)) { const d = lev(it.t, f, mx); if (d <= mx) C.push([f, d, v.length]); } }
        C.sort((a, b) => a[1] - b[1] || b[2] - a[2]);
        const best = [...new Map(C.map((x) => [x[0], x])).values()].slice(0, 6);
        if (best.length) out0.push(`<p class="cc-hint">${T(`Слова <code>${esc(it.t)}</code> в корпусе нет. Похожие словоформы:`, `The word <code>${esc(it.t)}</code> does not occur in the corpus. Similar word forms:`)} ${best.map(([f]) => { const nq = q.replace(new RegExp(`(^|[\\s"(-])${it.t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=$|[\\s")])`, 'i'), `$1${f}`); return `<a href="${esc(st.m === 'w' ? qs({m: 'w', q: nq}) : linkQS({s: nq}))}">${esc(f)}</a>`; }).join(', ')}</p>`);
      }
      return out0.join('');
    }
    // ---------------- контексты (KWIC) ----------------
    let lim = 60, io = null;
    const hitOf = (r) => { if (st.m === 'e') { const sp = (r.sp || []).slice().sort((a, b) => a[0] - b[0]); return sp[0] || [0, 0]; } const s = spans(r.txt || '', plan); return s[0] || [0, 0]; };
    const sortKey = {
      year: (r) => [j0(W[r.w]), W[r.w].year, r.w, r.p], book: (r) => [W[r.w].label, r.p],
      left: (r) => { const [a] = hitOf(r); const L = tokens((r.txt || '').slice(Math.max(0, a - 80), a)); return [L.length ? L[L.length - 1].n : '', L.length > 1 ? L[L.length - 2].n : '']; },
      right: (r) => { const [, b] = hitOf(r); const R = tokens((r.txt || '').slice(b, b + 80)); return [R[0] ? R[0].n : '', R[1] ? R[1].n : '']; }};
    const cmpArr = (a, b) => { for (let i = 0; i < a.length; i++) { if (a[i] < b[i]) return -1; if (a[i] > b[i]) return 1; } return 0; };
    async function ensureText(R) { if (st.m === 'e') return; const m = await meta(); await Promise.all(R.filter((r) => r.txt == null).map(async (r) => { const B = await block(r.w, Math.floor(r.k / m.block)); r.txt = B[r.k % m.block][2]; })); }
    let kTok = 0;
    async function kwic() {
      const box = $('ccV'), my = ++kTok;
      const needText = st.o === 'left' || st.o === 'right';
      const canLR = st.m === 'e' || rows.length <= 400;
      if ((st.o === 'left' || st.o === 'right') && !canLR) { st.o = 'year'; url(); }
      box.innerHTML = `<div class="cc-kbar"><label>${T('Порядок', 'Order')} <select id="kO">${opt([['year', T('по году поездки', 'by year of journey')], ['book', T('по книге', 'by book')], ['left', T('по слову слева', 'by word on the left')], ['right', T('по слову справа', 'by word on the right')]], st.o)}</select></label>
        <label class="chk"><input type="checkbox" id="kG"${st.gb ? ' checked' : ''}${st.o === 'left' || st.o === 'right' ? ' disabled' : ''}> ${T('группировать по книгам', 'group by book')}</label>
        <span class="small mute">${st.m === 'e' && st.s ? `<mark class="cc-key">${T('народ / место', 'people / place')}</mark> <mark class="cc-key cc-s">${esc(st.s)}</mark> · ` : ''}${T('☆ — в выписки; ▸ — весь абзац', '☆ — add to excerpts; ▸ — whole paragraph')}</span></div>
        ${!canLR ? `<p class="small mute">${T('Сортировка по соседним словам — для выборок до 400 абзацев: сузьте запрос или фильтры.', 'Sorting by neighbouring words is available for selections of up to 400 paragraphs: narrow the query or filters.')}</p>` : ''}
        <ol class="cc-list" id="kL"></ol><p class="more"><button id="kM" hidden>${T('Показать ещё', 'Show more')}</button></p>`;
      if (!canLR) $('kO').querySelectorAll('option[value=left],option[value=right]').forEach((o) => (o.disabled = true));
      $('kO').onchange = (e) => { st.o = e.target.value; if (st.o === 'left' || st.o === 'right') st.gb = false; url(); kwic(); };
      $('kG').onchange = (e) => { st.gb = e.target.checked; url(); kwic(); };
      if (needText && canLR) { box.querySelector('#kL').innerHTML = `<li class="mute">${T('Загрузка текстов…', 'Loading texts…')}</li>`; await ensureText(rows); if (my !== kTok) return; }
      const ord = st.o;
      rows.sort((a, b) => cmpArr(sortKey[ord](a), sortKey[ord](b)));
      lim = restore && restore.lim ? restore.lim : 60; await list();
      if (my !== kTok || !$('kM')) return;
      if (restore) { const y = restore.y; restore = null; requestAnimationFrame(() => window.scrollTo(0, y)); }
      const more = $('kM'); more.onclick = async () => { lim += 60; await list(); };
      if (io) io.disconnect(); io = new IntersectionObserver(async (es) => { if (es[0].isIntersecting && !more.hidden && more.isConnected) { lim += 60; await list(); } }, {rootMargin: '700px'}); io.observe(more);
      $('kL').addEventListener('click', onListClick);
    }
    // показ строк. Каждый вызов привязан к своему отрисованному списку (kTok): если запрос сменился или страница
    // перерисована, старый вызов ничего не пишет — ни строк, ни числа абзацев в шапке
    let listing = 0;
    async function list() {
      const my = kTok, L = $('kL'); if (!L || listing === my) return; listing = my;
      const alive = () => my === kTok && L.isConnected && out.isConnected;
      try {
        let R = rows.slice(0, lim); await ensureText(R); if (!alive()) return;
        // большая выборка с фразой: абзацы без фразы отсеиваются по мере показа
        if (st.m === 'w' && info.approx && plan) { let bad = R.filter((r) => !verify(r.txt || '', plan));
          while (bad.length) { const B = new Set(bad); rows = rows.filter((r) => !B.has(r)); ALL = ALL.filter((r) => !B.has(r)); R = rows.slice(0, lim); await ensureText(R); if (!alive()) return; bad = R.filter((r) => !verify(r.txt || '', plan)); }
          const n = $('ccN'); if (n && alive()) n.innerHTML = nLine(); }
        if (st.m === 'e' && sPlan) { await Promise.all(R.filter((r) => r.full == null).map(async (r) => { r.full = (await paraText(r.w, r.p)) || ''; })); if (!alive()) return; }
        let last = '', h = '';
        R.forEach((r, i) => {
          if (st.gb && (st.o === 'year' || st.o === 'book') && r.w !== last) { const n = rows.filter((x) => x.w === r.w).length; h += `<li class="cc-bk"><a href="#book-${toH(r.w)}">${esc(W[r.w].label)}</a> <span class="mute">${esc(W[r.w].author)} · ${n}</span></li>`; last = r.w; }
          h += line(r, i);
        });
        L.innerHTML = h; $('kM').hidden = rows.length <= lim;
      } finally { if (listing === my) listing = 0; }
    }
    // вторая строка: искомое слово из поля «…и в том же абзаце» в своём окружении (другим цветом)
    function kw2(r) {
      if (st.m !== 'e' || !sPlan || !sPlan.groups.length || !r.full) return '';
      const sp = spans(r.full, sPlan); if (!sp.length) return '';
      const t = r.full, [c, d] = sp[0];
      let L = t.slice(Math.max(0, c - 110), c), Rr = t.slice(d, d + 140);
      if (c > 110) { const s = L.search(/\s/); L = '…' + (s >= 0 && s < 30 ? L.slice(s + 1) : L); }
      if (t.length > d + 140) { const s = Rr.lastIndexOf(' '); Rr = (s > 100 ? Rr.slice(0, s) : Rr) + '…'; }
      L = L.replace(/\s+$/, '\u00a0'); Rr = Rr.replace(/^\s+/, '\u00a0');
      return `<div class="cc-kw cc-kw2" lang="${esc(W[r.w].lang)}"><span class="cc-left"><span>${esc(L)}</span></span><mark class="cc-key cc-s">${esc(t.slice(c, d))}</mark><span class="cc-right">${esc(Rr)}${sp.length > 1 ? ` <span class="mute small">+${sp.length - 1}</span>` : ''}</span></div>`;
    }
    function line(r, i) {
      const w = W[r.w], t = r.txt || '', [a, b] = hitOf(r);
      // контексты обрезаются по границе слова; на узком экране обрезка видна, поэтому ставим многоточие
      let left = t.slice(Math.max(0, a - 110), a), right = t.slice(b, b + 140); const key = t.slice(a, b) || '…';
      if (a > 110) { const s = left.search(/\s/); left = '…' + (s >= 0 && s < 30 ? left.slice(s + 1) : left); }
      if (t.length > b + 140) { const s = right.lastIndexOf(' '); right = (s > 100 ? right.slice(0, s) : right) + '…'; }
      // пробелы у границ ключевого слова — неразрывные: в ячейках сетки краевые пробелы иначе схлопываются
      left = left.replace(/\s+$/, '\u00a0'); right = right.replace(/^\s+/, '\u00a0');
      const more = st.m === 'w' ? spans(t, plan).length - 1 : 0;
      const jy = j0(w) !== w.year ? ` · <span title="${T('год начала поездки (сортировка идёт по нему)', 'year the journey began (used for sorting)')}">${T('поездка', 'journey')} ${j0(w)}</span>` : '';
      return `<li class="cc-l" data-i="${i}"><div class="cc-src"><a href="#book-${toH(r.w)}-p${r.p}" title="${esc(w.author)}, ${esc(w.title_short || '')}">${esc(w.label)}</a><span>${T('абз.', 'para.')} ${+r.p}${jy}${r.sib ? '' : ` · <i title="${T('абзац не о Сибири', 'paragraph not about Siberia')}">${T('вне Сибири', 'outside Siberia')}</i>`}</span></div>
        <div class="cc-kw" lang="${esc(w.lang)}"><span class="cc-left"><span>${esc(left)}</span></span><mark class="cc-key">${esc(key)}</mark><span class="cc-right">${esc(right)}</span></div>${kw2(r)}
        <div class="cc-act">${more > 0 ? `<span class="mute small" title="${T('ещё совпадений в абзаце', 'more matches in the paragraph')}">+${more}</span>` : ''}<button class="cc-exp" aria-expanded="false" title="${T('Весь абзац', 'Whole paragraph')}">▸</button>${window.Excerpts ? Excerpts.star(r.w, r.p) : ''}<button class="cc-cite" title="${T('Цитировать', 'Cite')}">❝</button><a class="cc-sim" href="#concordance/meaning?w=${encodeURIComponent(r.w)}&p=${r.p}" title="${T('Похожие по смыслу абзацы других авторов', 'Paragraphs by other authors similar in meaning')}">≈</a></div>
        <div class="cc-full" hidden></div></li>`;
    }
    async function onListClick(e) {
      const li = e.target.closest('.cc-l'); if (!li) return; const r = rows[+li.dataset.i];
      if (e.target.closest('.cc-cite')) return citeDialog(W[r.w], +r.p);
      const st2 = e.target.closest('.xc-star');
      if (st2) { const full = (await paraText(r.w, r.p)) || r.txt; const on = Excerpts.toggle({w: r.w, p: r.p, txt: full, q: qLabel()}); st2.classList.toggle('on', on); st2.textContent = on ? '★' : '☆'; st2.setAttribute('aria-pressed', on); return; }
      const ex = e.target.closest('.cc-exp');
      if (ex) { const f = li.querySelector('.cc-full'); const open = f.hidden; f.hidden = !open; ex.setAttribute('aria-expanded', open); ex.textContent = open ? '▾' : '▸';
        if (open && !f.dataset.done) { f.innerHTML = `<span class="mute">${T('Загрузка…', 'Loading…')}</span>`; const t = (await paraText(r.w, r.p)) || r.txt || '';
          const sp = st.m === 'w' ? spans(t, plan) : [...(sPlan ? spans(t, sPlan).map(([a, b]) => [a, b, 1]) : []), ...[st.g, st.g2].filter(Boolean).flatMap((id) => { const re = new RegExp('(?:^|[^\\p{L}])(' + formsOf(id).map((x) => x.slice(0, Math.max(4, x.length - 2)).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')\\p{L}*', 'giu'); const o = []; let m; while ((m = re.exec(t))) { const s = m.index + m[0].indexOf(m[1]); o.push([s, m.index + m[0].length]); } return o; })].sort((x, y) => x[0] - y[0]);
          let h = '', pos = 0; for (const [a, b, x] of sp) { if (a < pos) continue; h += esc(t.slice(pos, a)) + (x ? '<mark class="cc-s">' : '<mark>') + esc(t.slice(a, b)) + '</mark>'; pos = b; } h += esc(t.slice(pos));
          f.innerHTML = `<p lang="${esc(W[r.w].lang)}">${h}</p><p class="small"><a href="#book-${toH(r.w)}-p${r.p}">${T('открыть в читалке', 'open in the reader')} →</a></p>`; f.dataset.done = 1; } }
    }

    // ось значений для столбчатых диаграмм: максимум, половина, ноль
    const yAxis = (mx, c = '') => `<div class="cc-yax ${c}" aria-hidden="true"><span>${fmt(mx, mx < 1 ? 2 : 1)}</span><span>${fmt(mx / 2, mx < 1 ? 2 : 1)}</span><span>0</span></div>`;
    // ---------------- распределение ----------------
    function dist() {
      const decs = []; for (let d = 1800; d <= 1920; d += 10) decs.push(d);
      const byD = {}, wD = {}, bD = {};
      rows.forEach((r) => { const d = Math.floor(j0(W[r.w]) / 10) * 10; byD[d] = (byD[d] || 0) + 1; });
      works.filter((w) => pass(w, {})).forEach((w) => { const d = Math.floor(j0(w) / 10) * 10; wD[d] = (wD[d] || 0) + ((st.sib ? w.words_sib : w.words) || 0); bD[d] = (bD[d] || 0) + 1; });
      const nD = Object.fromEntries(decs.map((d) => [d, wD[d] ? (byD[d] || 0) / wD[d] * 1e4 : 0])), mx = Math.max(1e-9, ...Object.values(nD));
      const natRows = {}; rows.forEach((r) => (natRows[W[r.w].nat] = (natRows[W[r.w].nat] || 0) + 1));
      const nat = Object.entries(natRows).map(([k, n]) => [k, n, per10k(n, {nat: k})]).sort((a, b) => b[2] - a[2]);
      const bk = {}; rows.forEach((r) => (bk[r.w] = (bk[r.w] || 0) + 1));
      const books = Object.entries(bk).map(([w, n]) => [w, n, (n / ((st.sib ? W[w].words_sib : W[w].words) || 1)) * 1e4]).sort((a, b) => b[2] - a[2]).slice(0, 15);
      const bar = (v, m) => `<i style="width:${Math.max(1, (100 * v) / (m || 1)).toFixed(1)}%"></i>`;
      let co = '';
      if (st.m === 'e') { const Cn = {}; rows.forEach((r) => (r.oth || []).forEach((x) => { if (x !== st.pl && x !== st.g && x !== st.g2) Cn[x] = (Cn[x] || 0) + 1; })); const top = Object.entries(Cn).sort((a, b) => b[1] - a[1]).slice(0, 12), mm = top.length ? top[0][1] : 1;
        const isG = (rows[0] || {}).kind === 'g';
        co = `<div class="cc-d"><h3>${isG ? T('Места в тех же абзацах', 'Places in the same paragraphs') : T('Народы в тех же абзацах', 'Peoples in the same paragraphs')}</h3><ul class="cc-bars">${top.map(([k, n]) => `<li><a href="${esc(linkQS(isG ? {pl: k} : {g: k, g2: ''}))}">${esc(isG ? pName(k) : gName(k))}</a>${bar(n, mm)}<b>${fmt(n)}</b></li>`).join('')}</ul></div>`; }
      const apx = info.approx ? `<p class="small cc-warn">${T('Фраза в этой выборке проверена не во всех абзацах: распределение — оценка сверху (уточняется по мере просмотра контекстов).', 'The phrase has not been checked in every paragraph of this selection: the distribution is an upper estimate (it is refined as contexts are viewed).')}</p>` : '';
      $('ccV').innerHTML = `${apx}<div class="cc-d cc-dec"><h3>${T('По десятилетиям начала поездки', 'By decade of the start of the journey')} <span class="mute small">${T('абзацев на 10 тыс. слов', 'paragraphs per 10,000 words')}</span></h3>
          <div class="cc-histw">${yAxis(mx)}<div class="cc-hist">${decs.map((d) => `<div${bD[d] === 1 ? ' class="one"' : ''} title="${d}–${d + 9}: ${fmt(byD[d] || 0)} ${T('абз.', 'para.')}, ${bD[d] || 0} ${T('книг', 'books')}, ${fmt(nD[d], 2)}"><i style="height:${((100 * nD[d]) / mx).toFixed(1)}%">${byD[d] ? `<b>${fmt(nD[d], nD[d] < 1 ? 2 : 1)}</b>` : ''}</i><span>${d % 100 === 0 ? d : String(d).slice(2)}</span><em>${bD[d] || '&nbsp;'}</em></div>`).join('')}</div></div>
          <p class="small mute">${T('Высота столбца — абзацы с совпадением на 10 тыс. слов текста книг этого десятилетия; цифра внизу — число книг в выборке за десятилетие. Бледный столбец — за десятилетие одна книга: это манера одного автора, а не тенденция. Пустой столбец при числе книг — предмет в этих книгах не упоминается; без числа — книг нет.', 'Bar height: paragraphs with a match per 10,000 words of the books of that decade; the number below is the number of books in the selection for the decade. A pale bar means a single book in that decade: one author’s manner, not a trend. An empty bar with a book count means the subject is not mentioned in those books; no number means there are no books.')}</p></div>
        <div class="cc-dgrid"><div class="cc-d"><h3>${T('По стране автора', 'By author’s country')} <span class="mute small">${T('на 10 тыс. слов', 'per 10,000 words')}</span></h3><ul class="cc-bars"><li class="hd"><span></span><span></span><b>${T('на 10 тыс.', 'per 10k')}</b><em>${T('абз.', 'para.')}</em></li>${nat.map(([k, n, v]) => `<li><span>${esc(DIM.nat[2](k))}</span>${bar(v, nat[0][2])}<b>${fmt(v, 2)}</b><em>${fmt(n)}</em></li>`).join('')}</ul></div>
          <div class="cc-d"><h3>${T('Книги с наибольшей частотой', 'Books with the highest frequency')} <span class="mute small">${T('на 10 тыс. слов', 'per 10,000 words')}</span></h3><ul class="cc-bars"><li class="hd"><span></span><span></span><b>${T('на 10 тыс.', 'per 10k')}</b><em>${T('абз.', 'para.')}</em></li>${books.map(([w, n, v]) => `<li><a href="${esc(linkQS({w}))}">${esc(W[w].label)}</a>${bar(v, books[0][2])}<b>${fmt(v, 1)}</b><em>${fmt(n)}</em></li>`).join('')}</ul></div>${co}</div>`;
    }

    // ---------------- сравнение ----------------
    async function compare() {
      if (!DIM[st.cmp]) st.cmp = 'nat';
      const d = DIM[st.cmp], cnt = {};
      // число абзацев по значениям выбранного измерения (остальные фильтры действуют)
      ALL.forEach((r) => { const w = W[r.w]; if ((st.w && r.w !== st.w) || (st.sib && !r.sib) || !sPass(r)) return; if (!FACETS.every((g) => g === st.cmp || !st[g] || DIM[g][3](w) === st[g])) return; const k = d[3](w); cnt[k] = (cnt[k] || 0) + 1; });
      const ordd = d[1].slice().sort((x, y) => (cnt[y] || 0) - (cnt[x] || 0));
      if (!d[1].includes(st.a)) st.a = ordd[0]; if (!d[1].includes(st.b) || st.b === st.a) st.b = ordd.find((x) => x !== st.a);
      url();
      const o = d[1].map((k) => [k, `${d[2](k)} (${fmt(cnt[k] || 0)})`]);
      const side = async (v) => { const ex = {[st.cmp]: v}; const R = select(ex), nb = new Set(R.map((r) => r.w)).size;
        const decs = []; for (let x = 1800; x <= 1920; x += 10) decs.push(x); const D = {}, Wd = {}; R.forEach((r) => { const k = Math.floor(j0(W[r.w]) / 10) * 10; D[k] = (D[k] || 0) + 1; }); works.filter((w) => pass(w, ex)).forEach((w) => { const k = Math.floor(j0(w) / 10) * 10; Wd[k] = (Wd[k] || 0) + ((st.sib ? w.words_sib : w.words) || 0); });
        const N = decs.map((x) => (Wd[x] ? (D[x] || 0) / Wd[x] * 1e4 : 0));
        const pick = []; const seen = new Set(); for (const r of R) { if (seen.has(r.w)) continue; seen.add(r.w); pick.push(r); if (pick.length >= 5) break; }
        await ensureText(pick);
        if (st.m === 'e' && sPlan && sPlan.groups.length) await Promise.all(pick.filter((r) => r.full == null).map(async (r) => { r.full = (await paraText(r.w, r.p)) || ''; }));
        const w2 = (r) => { if (!(st.m === 'e' && sPlan && sPlan.groups.length && r.full)) return ''; const sp = spans(r.full, sPlan)[0]; if (!sp) return ''; const f = r.full;
          return `<span class="w2" lang="${esc(W[r.w].lang)}">…${esc(f.slice(Math.max(0, sp[0] - 80), sp[0]))}<mark class="cc-s">${esc(f.slice(sp[0], sp[1]))}</mark>${esc(f.slice(sp[1], sp[1] + 90))}…</span>`; };
        const few = nb > 0 && nb < 3 ? `<p class="small cc-warn">${T(`Всего ${nb} ${plural(nb, 'книга', 'книги', 'книг')}: сравнение отражает манеру ${nb === 1 ? 'одного автора' : 'отдельных авторов'}, а не группы.`, `Only ${nb} ${nb === 1 ? 'book' : 'books'}: the comparison reflects ${nb === 1 ? 'one author' : 'individual authors'} rather than the group.`)}</p>` : '';
        return {N, nb, html: `<h3>${esc(d[2](v))}</h3><p class="cc-n">${fmt(R.length)} ${T(plural(R.length, 'абзац', 'абзаца', 'абзацев'), 'paragraphs')} · ${fmt(nb)} ${T(plural(nb, 'книга', 'книги', 'книг'), 'books')} · <b>${fmt(per10k(R.length, ex), 2)}</b> ${T('на 10 тыс. слов', 'per 10,000 words')}${share(R.length, ex) ? ` · ${pct(share(R.length, ex))} ${T('абзацев', 'of paragraphs')}` : ''}</p>${few}`,
          ex: `<h4>${T('Примеры (по одному из книги)', 'Examples (one per book)')}</h4><ol class="cc-list cc-mini">${pick.map((r) => { const [a, b] = hitOf(r), t = r.txt || ''; return `<li><a href="#book-${toH(r.w)}-p${r.p}">${esc(W[r.w].label)}</a>: <span lang="${esc(W[r.w].lang)}">…${esc(t.slice(Math.max(0, a - 90), a))}<mark>${esc(t.slice(a, b))}</mark>${esc(t.slice(b, b + 110))}…</span>${w2(r)}</li>`; }).join('')}</ol>
            <p class="small"><a href="${esc(linkQS({[st.cmp]: v}))}">${T('все контексты этой группы →', 'all contexts of this group →')}</a></p>`}; };
      $('ccV').innerHTML = `<div class="cc-cmpf"><label>${T('Сравнить по', 'Compare by')} <select id="cD">${opt(Object.entries(DIM).map(([k, x]) => [k, x[0]]), st.cmp)}</select></label><label>A <select id="cA">${opt(o, st.a)}</select></label><label>B <select id="cB">${opt(o, st.b)}</select></label></div><div id="cBox" class="mute">${T('Загрузка…', 'Loading…')}</div>`;
      $('cD').onchange = (e) => { st.cmp = e.target.value; st.a = st.b = ''; compare(); }; $('cA').onchange = (e) => { st.a = e.target.value; compare(); }; $('cB').onchange = (e) => { st.b = e.target.value; compare(); };
      const [A, B] = await Promise.all([side(st.a), side(st.b)]);
      const mx = Math.max(1e-9, ...A.N, ...B.N), decs = []; for (let x = 1800; x <= 1920; x += 10) decs.push(x);
      $('cBox').className = '';
      const nHint = st.m === 'w' && st.cmp === 'nat' ? `<p class="small cc-warn">${T('В поиске по словам страна автора смешивает языки: переводы немецких или скандинавских авторов на английский попадают в «свою» страну. Для слов честнее сравнивать по языку текста.', 'In word search the author’s country mixes languages: English translations of German or Scandinavian authors count under their country. For words, compare by language of the text.')} <button class="lnk" id="cToLang">${T('сравнить по языку', 'compare by language')}</button></p>` : '';
      const apx = info.approx ? `<p class="small cc-warn">${T('Фраза проверена не во всех абзацах: числа — оценка сверху.', 'The phrase has not been checked in every paragraph: the figures are upper estimates.')}</p>` : '';
      $('cBox').innerHTML = `${apx}${nHint}<div class="cc-cmp"><div class="cc-a">${A.html}</div><div class="cc-b">${B.html}</div></div>
        <div class="cc-d"><h3>${T('По десятилетиям, на 10 тыс. слов', 'By decade, per 10,000 words')} <span class="cc-leg"><i class="a"></i>A · ${esc(d[2](st.a))} <i class="b"></i>B · ${esc(d[2](st.b))}</span></h3><div class="cc-histw">${yAxis(mx, 'c2')}<div class="cc-hist cc-hist2">${decs.map((x, i) => `<div title="${x}–${x + 9}: A ${fmt(A.N[i], 2)}, B ${fmt(B.N[i], 2)}"><span class="pair"><i class="a" style="height:${((100 * A.N[i]) / mx).toFixed(1)}%"></i><i class="b" style="height:${((100 * B.N[i]) / mx).toFixed(1)}%"></i></span><span>${x % 100 === 0 ? x : String(x).slice(2)}</span></div>`).join('')}</div></div>
          <p class="small mute">${T('Частота рассчитана по всему объёму текста книг каждой группы, включая книги без упоминаний; поэтому сравнение не зависит от того, сколько книг в группе.', 'Frequency is computed over the full text volume of each group’s books, including books without mentions, so the comparison does not depend on how many books each group has.')}</p></div>
        <div class="cc-cmp cc-cmp2"><div class="cc-a">${A.ex}</div><div class="cc-b">${B.ex}</div></div>`;
      const tl = $('cToLang'); if (tl) tl.onclick = () => { st.cmp = 'lang'; st.a = st.b = ''; compare(); };
    }

    // ---------------- выгрузка ----------------
    async function csv() {
      if (st.m === 'w' && rows.length > 5000 && !confirm(T(`В выборке ${fmt(rows.length)} абзацев; для выгрузки будут загружены их тексты. Продолжить?`, `The selection has ${fmt(rows.length)} paragraphs; their texts will be loaded for the export. Continue?`))) return;
      const btn = $('cCsv'), bt0 = btn.textContent; btn.textContent = T('готовлю…', 'preparing…'); btn.disabled = true;
      await ensureText(rows);
      // в режиме «народ + слово» — ещё и контекст искомого слова (из полного абзаца); для всех строк — страница скана
      if (st.m === 'e' && sPlan) await Promise.all(rows.filter((r) => r.full == null).map(async (r) => { r.full = (await paraText(r.w, r.p)) || ''; }));
      const pgs = C.pageRef ? (await Promise.all(rows.map((r) => C.pageRef(r.w, +r.p).catch(() => null)))).map((x) => (x && !x.none ? x : null)) : [];
      const H = ['work_id', 'author', 'title', 'edition_year', 'journey_start', 'author_country', 'language', 'period', 'period_label', 'journey_type', 'paragraph', 'scan_volume', 'scan_page', 'scan_url', 'about_siberia', 'url', 'left', 'match', 'right'].concat(st.m === 'e' && sPlan ? ['word_left', 'word', 'word_right'] : [], ['query']);
      const qv = (v) => { const s = String(v ?? ''); return /[",\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
      const L = rows.map((r, i) => { const w = W[r.w], t = r.txt || '', [a, b] = hitOf(r), pg = pgs[i];
        let w2 = []; if (st.m === 'e' && sPlan) { const f = r.full || '', sp = spans(f, sPlan)[0]; w2 = sp ? [f.slice(Math.max(0, sp[0] - 200), sp[0]), f.slice(sp[0], sp[1]), f.slice(sp[1], sp[1] + 200)] : ['', '', '']; }
        return [w.id, w.author, w.title || w.label, w.year, j0(w), w.nationality || w.nat, w.lang, String(w.period || '').split(' ')[0], DIM.per[2](w.period), w.stay, +r.p, pg ? pg.vol || 1 : '', pg ? pg.page : '', pg ? pg.url : '', r.sib ? 1 : 0, `${SITE_URL}#book-${toH(w.id)}-p${r.p}`, t.slice(Math.max(0, a - 200), a), t.slice(a, b), t.slice(b, b + 200), ...w2, qLabel()].map(qv).join(','); });
      btn.textContent = bt0; btn.disabled = false;
      const blob = new Blob(['﻿' + H.join(',') + '\n' + L.join('\n')], {type: 'text/csv;charset=utf-8'});
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `iter-sibiricum-concordance-${(st.m === 'e' ? [st.g, st.g2, st.pl] : [st.q]).filter(Boolean).join('-').replace(/[^\p{L}\w-]+/gu, '_').slice(0, 60) || 'all'}.csv`; document.body.appendChild(a); a.click(); setTimeout(() => a.remove(), 300);
    }

    const onX = () => document.querySelectorAll('.cc-l .xc-star').forEach((b) => { const li = b.closest('.cc-l'); const r = rows[+li.dataset.i]; if (!r) return; const on = Excerpts.has(r.w, r.p); b.classList.toggle('on', on); b.textContent = on ? '★' : '☆'; });
    window.addEventListener('excerpts', onX);
    window.addEventListener('hashchange', () => { window.removeEventListener('excerpts', onX); window.removeEventListener('scroll', onScroll); if (io) io.disconnect();
      try { sessionStorage.setItem('cc:pos', JSON.stringify({u: curU, y: lastY, lim, v: st.v})); } catch (e) {} }, {once: true});
    qbar(); run();
  }
  return {render, _norm: norm, _parse: parse};
})();
