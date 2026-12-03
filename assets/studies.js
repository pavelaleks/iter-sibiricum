/* Раздел «Исследования по теме» (#studies) и блоки «Исследования» на страницах книг и народов.
   Данные: data/research.json — собираются автоматически (pipeline/literature/harvest.py, .github/workflows/literature.yml).
   window.Studies.page(V, ctx, params), window.Studies.block(el, ctx, {work}|{group}). */
window.Studies = (() => {
  let DATA = null;
  const load = () => (DATA ||= fetch('data/research.json', {cache: 'no-cache'}).then((r) => (r.ok ? r.json() : {meta: {}, items: []})).catch(() => ({meta: {}, items: []})));
  const TOP = {travel: ['Путешественники и травелоги', 'Travellers and travelogues'], image: ['Образы Сибири и её народов', 'Images of Siberia and its peoples'],
    exp: ['Экспедиции и наука', 'Expeditions and science'], exile: ['Ссылка и каторга', 'Exile and penal servitude'], road: ['Дороги и Транссиб', 'Roads and the Trans-Siberian'],
    steppe: ['Степной край', 'The Steppe'], lang: ['Язык и поэтика путевых текстов', 'Language and poetics of travel texts']};
  const TYP = {article: ['Статья', 'Article'], 'book-chapter': ['Глава в книге', 'Book chapter'], book: ['Монография', 'Monograph'], review: ['Рецензия', 'Review']};
  const LNG = {ru: ['русский', 'Russian'], en: ['английский', 'English'], de: ['немецкий', 'German'], fr: ['французский', 'French'], pl: ['польский', 'Polish'],
    it: ['итальянский', 'Italian'], kk: ['казахский', 'Kazakh'], ja: ['японский', 'Japanese'], zh: ['китайский', 'Chinese'], ko: ['корейский', 'Korean'], es: ['испанский', 'Spanish'], tr: ['турецкий', 'Turkish']};
  const PAGE = 30;

  const css = `
.st-top{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);gap:clamp(20px,3vw,44px);margin-top:22px}
.st-box{border-top:2px solid var(--ink);padding-top:12px}
.st-box h2{font-size:clamp(22px,2.2vw,28px)}
.st-new{list-style:none;padding:0;margin:0}.st-new li{margin:0 0 12px}.st-new a{color:var(--ink);text-decoration:none;font-family:var(--serif);font-size:17px;line-height:1.35}.st-new a:hover{color:var(--acc)}
.st-rows{display:grid;gap:6px}.st-row{display:grid;grid-template-columns:3.3em minmax(0,1fr) 2.6em;gap:10px;align-items:center;font-size:14px}
.st-tr{height:16px;background:var(--bg2);border-radius:3px;overflow:hidden}.st-fl{height:100%;background:var(--acc2)}.st-fl.part{background:repeating-linear-gradient(45deg,var(--acc2) 0 6px,color-mix(in srgb,var(--acc2) 55%,transparent) 6px 12px)}
.st-row b{text-align:right;font-weight:500;font-variant-numeric:tabular-nums}
.st-meta{display:flex;flex-wrap:wrap;gap:8px 18px;align-items:center;font-size:14.5px;color:var(--mute)}
.st-f{margin:10px 0 0}.st-f p{margin:0 0 6px;font-size:13.5px;color:var(--mute)}
.st-f .chips button{min-height:34px;padding:4px 12px;font-size:13.5px}
.st-f .chips button small{opacity:.65;margin-left:5px}
.st-bar{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:18px 0 6px}.st-bar input{flex:1 1 280px;min-height:44px;font:16px var(--sans);padding:0 14px;border:1px solid var(--line);border-radius:var(--r);background:var(--paper);color:var(--ink)}
.st-it{display:grid;grid-template-columns:4.4em minmax(0,1fr);gap:16px;padding:18px 0;border-top:1px solid var(--line)}
.st-y{font-family:var(--serif);font-size:20px;color:var(--mute)}
.st-t{font-family:var(--serif);font-size:18.5px;line-height:1.32;margin:0 0 4px;font-weight:450}
.st-t2{font-size:14.5px;color:var(--mute);margin:0 0 6px}
.st-au{font-size:15px}.st-so{font-size:14px;color:var(--mute)}
.st-tags{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.st-tags a,.st-tags span{font-size:13px;padding:2px 9px;border-radius:999px;background:var(--bg2);text-decoration:none}
.st-tags .w{background:transparent;border:1px solid var(--acc);color:var(--acc)}.st-tags .pr{background:var(--ink);color:var(--bg)}
.st-ab{margin-top:8px}.st-ab summary{cursor:pointer;font-size:14px;color:var(--acc2);min-height:32px;display:flex;align-items:center}
.st-ab p{font-size:15px;line-height:1.55;margin:6px 0 10px;max-width:80ch}.st-ab .l{font-size:12.5px;color:var(--mute);display:block}
.st-ln{display:flex;flex-wrap:wrap;gap:4px 16px;margin-top:6px;font-size:14px}.st-ln button{min-height:30px;padding:0;border:0;background:none;color:var(--acc2);text-decoration:underline;text-underline-offset:.18em;font-size:14px;border-radius:0}
.st-ver{font-size:13.5px;color:var(--mute);margin-top:6px}
.st-more{margin:18px 0}
.st-blk{margin-top:30px}.st-blk ul{list-style:none;padding:0;margin:0}.st-blk li{padding:10px 0;border-top:1px solid var(--line)}.st-blk li a.tt{font-family:var(--serif);font-size:16.5px;color:var(--ink);text-decoration:none}.st-blk li a.tt:hover{color:var(--acc)}
@media(max-width:820px){.st-top{grid-template-columns:minmax(0,1fr)}}
@media(max-width:600px){.st-it{grid-template-columns:minmax(0,1fr);gap:2px}.st-y{font-size:16px}}`;
  const addCss = () => { if (!document.getElementById('st-css')) { const s = document.createElement('style'); s.id = 'st-css'; s.textContent = css; document.head.appendChild(s); } };

  const mainTitle = (r) => (r.lang && r.lang !== 'en' && r.title_alt && guessCyr(r.title_alt) === (r.lang === 'ru' || r.lang === 'kk') ? [r.title_alt, r.title] : [r.title, r.title_alt]);
  const guessCyr = (s) => /[а-яё]/i.test(s || '');
  const auth = (r, T) => (r.authors && r.authors.length ? r.authors.slice(0, 6).join(', ') + (r.authors.length > 6 ? T(' и др.', ' et al.') : '') : T('Авторы не указаны в источнике', 'Authors not given in the source'));
  const venue = (r, C) => [r.venue, r.vol ? (C.EN ? 'vol. ' : 'т. ') + r.vol : '', r.issue ? '№ ' + r.issue : '', r.pages ? (C.EN ? 'pp. ' : 'с. ') + r.pages : ''].filter(Boolean).join(', ');
  const bib = (r) => {
    const k = ((r.authors && r.authors[0] || 'anon').split(/[ ,]/).filter(Boolean).pop() || 'anon').toLowerCase().replace(/[^a-zа-яё]/gi, '') + r.year;
    const typ = r.type === 'book' ? 'book' : r.type === 'book-chapter' ? 'incollection' : 'article';
    const src = typ === 'article' ? 'journal' : typ === 'book' ? 'publisher' : 'booktitle';
    return `@${typ}{${k},\n  author = {${(r.authors || []).join(' and ')}},\n  title = {${r.title}},\n  ${src} = {${r.venue || ''}},\n  year = {${r.year}},${r.vol ? `\n  volume = {${r.vol}},` : ''}${r.issue ? `\n  number = {${r.issue}},` : ''}${r.pages ? `\n  pages = {${r.pages.replace('–', '--')}},` : ''}\n  doi = {${r.doi}}\n}`;
  };

  function item(r, C, W, G) {
    const {esc, toH, EN} = C, T = (ru, en) => (EN ? en : ru);
    const [t1, t2] = mainTitle(r);
    const abs = r.abstracts || [];
    return `<article class="st-it"><div class="st-y">${r.year || ''}</div><div>
      <h3 class="st-t" data-noi18n>${esc(t1)}</h3>${t2 ? `<p class="st-t2" data-noi18n>${esc(t2)}</p>` : ''}
      <div class="st-au" data-noi18n>${esc(auth(r, T))}</div>
      <div class="st-so" data-noi18n>${esc((TYP[r.type] || ['', ''])[EN ? 1 : 0])}${r.type ? ' · ' : ''}${esc(venue(r, C))}${r.lang ? ' · ' + esc((LNG[r.lang] || [r.lang, r.lang])[EN ? 1 : 0]) : ''}</div>
      <div class="st-tags">${r.project ? `<span class="pr">${T('Статья проекта', 'Project article')}</span>` : ''}${(r.works || []).map((w) => `<a class="w" href="#book-${toH(w)}">${T('В корпусе', 'In the corpus')}: ${esc(W[w] ? W[w].label : w)}</a>`).join('')}${(r.groups || []).map((g) => G[g] ? `<a href="#people-${toH(g)}">${esc(EN ? G[g].name_en : G[g].name)}</a>` : '').join('')}${(r.topics || []).map((t) => `<span>${esc((TOP[t] || [t, t])[EN ? 1 : 0])}</span>`).join('')}</div>
      ${abs.length ? `<details class="st-ab"><summary>${T('Аннотация', 'Abstract')}${abs.length > 1 ? ` (${abs.map((a) => esc(a.l)).join(', ')})` : ''}</summary>${abs.map((a) => `<p lang="${esc(a.l)}" data-noi18n><span class="l">${esc((LNG[a.l] || [a.l, a.l])[EN ? 1 : 0])} · ${T('источник', 'source')}: ${esc(a.s || '')}</span>${esc(a.t)}</p>`).join('')}</details>` : ''}
      ${(r.versions || []).length ? `<div class="st-ver">${T('Другая публикация той же работы', 'Another publication of the same work')}: ${r.versions.map((v) => `${esc(v.venue || '')}${v.year ? ', ' + v.year : ''}, <a href="https://doi.org/${esc(v.doi)}" rel="noopener">doi:${esc(v.doi)}</a>`).join('; ')}</div>` : ''}
      <div class="st-ln"><a href="https://doi.org/${esc(r.doi)}" rel="noopener" data-noi18n>doi:${esc(r.doi)}</a>${r.oa_url ? `<a href="${esc(r.oa_url)}" rel="noopener">${T('Открытый доступ', 'Open access')}</a>` : ''}<button type="button" data-bib="${esc(r.doi)}">${T('Копировать BibTeX', 'Copy BibTeX')}</button></div>
    </div></article>`;
  }

  async function page(V, C, params) {
    addCss();
    const {esc, EN, get, fmt} = C, T = (ru, en) => (EN ? en : ru);
    const [D, works, groups] = await Promise.all([load(), get('works.json'), get('groups.json')]);
    const W = Object.fromEntries(works.map((w) => [w.id, w])), G = Object.fromEntries(groups.map((g) => [g.id, g]));
    const items = D.items || [], M = D.meta || {};
    const st = {q: params.get('q') || '', t: new Set((params.get('t') || '').split(',').filter(Boolean)), ty: new Set(), l: new Set(), w: params.get('w') || '', g: params.get('g') || '', n: PAGE};
    const updated = M.updated ? new Date(M.updated + 'T12:00:00').toLocaleDateString(EN ? 'en-GB' : 'ru-RU', {day: 'numeric', month: 'long', year: 'numeric'}) : '';
    const thisYear = new Date().getFullYear();
    const yrs = []; for (let y = +(String(M.since || '2021').slice(0, 4)); y <= thisYear; y++) yrs.push(y);
    const ymax = Math.max(1, ...yrs.map((y) => items.filter((r) => r.year === y).length));
    const lastAdded = items.reduce((m, r) => (r.added > m ? r.added : m), '');
    const fresh = new Set(items.map((r) => r.added)).size > 1 ? items.filter((r) => r.added === lastAdded).slice(0, 8) : [];  // при первом сборе «нового» нет
    const newest = (fresh.length ? fresh : [...items].sort((a, b) => (b.date || String(b.year)).localeCompare(a.date || String(a.year)))).slice(0, 6);
    const cnt = (arr) => arr.reduce((m, x) => (m[x] = (m[x] || 0) + 1, m), {});
    const wc = cnt(items.flatMap((r) => r.works || [])), gc = cnt(items.flatMap((r) => r.groups || []));

    V.innerHTML = `<section class="band"><div class="wrap">
      ${C.crumbs([[T('О ресурсе', 'About'), '#about'], [T('Исследования по теме', 'Research on the topic')]], 'studies')}
      <h1>${T('Исследования по теме', 'Research on the topic')}</h1>
      <p class="lede">${T('Новые научные работы о европейских и других путешественниках в Сибири, об образах Сибири и её народов, об экспедициях, ссылке и дорогах. Библиография собирается автоматически и связана с книгами корпуса и страницами народов.', 'New scholarship on European and other travellers in Siberia, images of Siberia and its peoples, expeditions, exile and roads. The bibliography is compiled automatically and linked to the books of the corpus and the pages of peoples.')}</p>
      <div class="st-meta">${updated ? `<span>${T('Обновлено', 'Updated')} ${esc(updated)}</span>` : ''}<span>${fmt(items.length)} ${T('работ', 'works')} · ${esc(String(M.since || '2021').slice(0, 4))}–${thisYear}</span>
        <a class="btnlike" href="data/research/feed.xml">RSS</a><button type="button" id="stRss">${T('Как подписаться', 'How to subscribe')}</button></div>
      <div id="stRssBox" hidden class="small" style="margin-top:10px;max-width:72ch">${T('Добавьте адрес ленты в программу для чтения RSS (Feedly, Inoreader, Thunderbird и др.). Общая лента:', 'Add a feed address to any RSS reader (Feedly, Inoreader, Thunderbird, etc.). All new works:')} <code>${esc(C.SITE_URL)}data/research/feed.xml</code>. ${T('Есть ленты по отдельной книге корпуса, народу и теме: ссылка «RSS» появляется над списком, когда выбран фильтр.', 'There are also feeds for a single book of the corpus, a people and a topic: the RSS link appears above the list when a filter is selected.')}</div>
      ${items.length ? `<div class="st-top">
        <section class="st-box"><h2>${fresh.length ? T('Новое', 'New') + (lastAdded ? ` <span class="mute small">${esc(new Date(lastAdded + 'T12:00:00').toLocaleDateString(EN ? 'en-GB' : 'ru-RU'))}</span>` : '') : T('Последние работы', 'Latest works')}</h2>
          <ul class="st-new">${newest.map((r) => `<li><a href="#studies?q=${encodeURIComponent(r.doi)}" data-noi18n>${esc(mainTitle(r)[0])}</a><div class="small mute" data-noi18n>${esc(auth(r, T))} · ${esc(r.venue || '')}, ${r.year || ''}</div></li>`).join('')}</ul></section>
        <div style="display:grid;gap:26px;align-content:start">
          <section class="st-box"><h2>${T('Работы по годам', 'Works by year')}</h2><div class="st-rows">${yrs.map((y) => { const n = items.filter((r) => r.year === y).length; return `<div class="st-row"><span>${y}</span><div class="st-tr"><div class="st-fl${y === thisYear ? ' part' : ''}" style="width:${(n / ymax) * 100}%"></div></div><b>${n}</b></div>`; }).join('')}</div>
            <p class="small mute" style="margin-top:8px">${T('Текущий год не завершён: часть работ попадает в индексы с задержкой.', 'The current year is incomplete: some works reach the indexes with a delay.')}</p></section>
          <section class="st-box"><h2>${T('О книгах корпуса пишут', 'Books of the corpus studied')}</h2><div class="chips">${Object.entries(wc).sort((a, b) => b[1] - a[1]).map(([w, n]) => `<button type="button" data-w="${esc(w)}">${esc(W[w] ? W[w].label : w)}<small> ${n}</small></button>`).join('') || `<span class="small mute">${T('Пока нет', 'None yet')}</span>`}</div></section>
        </div></div>` : `<p class="mute" style="margin-top:24px">${T('Первый автоматический сбор ещё не завершён. Раздел заполнится после ближайшего прогона.', 'The first automatic harvest has not finished yet. The section will fill after the next run.')}</p>`}
      ${items.length ? `<section style="margin-top:clamp(30px,4vw,52px)"><h2 id="stCat">${T('Каталог исследований', 'Catalogue of research')}</h2>
        <div class="st-bar"><input type="search" id="stQ" value="${esc(st.q)}" placeholder="${T('Автор, название, журнал, DOI…', 'Author, title, journal, DOI…')}" aria-label="${T('Поиск по каталогу исследований', 'Search the research catalogue')}"></div>
        <div id="stF"></div><p class="small mute" id="stN" aria-live="polite"></p><div id="stL"></div></section>` : ''}
      <p class="small mute" style="margin-top:34px;max-width:80ch">${T('Как собирается раздел. Раз в неделю скрипт опрашивает OpenAlex, Semantic Scholar и Crossref и отбирает научные работы с 2021 г., в названии которых названы Сибирь, её регион или Степной край вместе с темой путешествия, экспедиции, ссылки, дороги или образа. Исключаются работы без DOI, естественнонаучные и туристические, переиздания самих травелогов. Публикации одной работы в разных журналах или на разных языках объединяются. Связи с книгами и народами определяются по названиям и аннотациям. Аннотации даны на языке публикации и, если есть, на английском, по данным указанных источников. Отбор автоматический, поэтому возможны пропуски и случайные записи — сообщите о них, пожалуйста:', 'How the section is compiled. Once a week a script queries OpenAlex, Semantic Scholar and Crossref and selects scholarly works since 2021 whose titles name Siberia, one of its regions or the Steppe together with travel, expeditions, exile, roads or images. Works without a DOI, natural-science and tourism studies, and reprints of the travelogues themselves are excluded. Publications of one work in different journals or languages are merged. Links to books and peoples are detected in titles and abstracts. Abstracts are given in the language of publication and, where available, in English, as supplied by these sources. The selection is automatic, so omissions and stray records are possible; please report them:')} ${C.reportLinks(T('Исследования по теме', 'Research on the topic'), [T('Раздел «Исследования по теме»', 'Research on the topic'), C.SITE_URL + '#studies'])}</p>
    </div></section>`;

    const $ = (id) => document.getElementById(id);
    $('stRss').addEventListener('click', () => { $('stRssBox').hidden = !$('stRssBox').hidden; });
    if (!items.length) return;
    const match = (r, skip) => {
      const q = st.q.trim().toLowerCase();
      if (q && !([r.title, r.title_alt, (r.authors || []).join(' '), r.venue, r.doi, (r.works || []).map((w) => (W[w] ? W[w].label + ' ' + W[w].author : w)).join(' ')].join(' ').toLowerCase().includes(q))) return false;
      if (skip !== 't' && st.t.size && !(r.topics || []).some((t) => st.t.has(t))) return false;
      if (skip !== 'ty' && st.ty.size && !st.ty.has(r.type)) return false;
      if (skip !== 'l' && st.l.size && !st.l.has(r.lang)) return false;
      if (st.w && !(r.works || []).includes(st.w)) return false;
      if (st.g && !(r.groups || []).includes(st.g)) return false;
      return true;
    };
    const facet = (key, dict, field) => {
      const base = items.filter((r) => match(r, key)), keys = dict ? Object.keys(dict) : Object.keys(cnt(items.map((r) => r[field]).filter(Boolean))).sort();
      return keys.map((k) => { const n = base.filter((r) => (Array.isArray(r[field]) ? r[field].includes(k) : r[field] === k)).length; const lbl = dict ? dict[k][EN ? 1 : 0] : (LNG[k] || [k, k])[EN ? 1 : 0];
        return n || st[key].has(k) ? `<button type="button" class="${st[key].has(k) ? 'on' : ''}" aria-pressed="${st[key].has(k)}" data-f="${key}" data-k="${esc(k)}">${esc(lbl)}<small>${n}</small></button>` : ''; }).join('');
    };
    const draw = () => {
      const res = items.filter((r) => match(r)).sort((a, b) => (b.year || 0) - (a.year || 0) || (b.date || '').localeCompare(a.date || ''));
      const feed = st.w ? `feed-w-${st.w}.xml` : st.g ? `feed-g-${st.g}.xml` : st.t.size === 1 ? `feed-t-${[...st.t][0]}.xml` : '';
      $('stF').innerHTML = `${st.w || st.g ? `<div class="ctl"><span>${st.w ? T('Книга', 'Book') + ': <b data-noi18n>' + esc(W[st.w] ? W[st.w].label : st.w) + '</b>' : T('Народ', 'People') + ': <b>' + esc(G[st.g] ? (EN ? G[st.g].name_en : G[st.g].name) : st.g) + '</b>'}</span><button type="button" id="stClr">${T('Снять', 'Clear')}</button></div>` : ''}
        <div class="st-f"><p>${T('Тема', 'Topic')}</p><div class="chips">${facet('t', TOP, 'topics')}</div></div>
        <div class="st-f"><p>${T('Вид публикации', 'Type')}</p><div class="chips">${facet('ty', TYP, 'type')}</div></div>
        <div class="st-f"><p>${T('Язык публикации', 'Language')}</p><div class="chips">${facet('l', null, 'lang')}</div></div>`;
      $('stN').innerHTML = `${T('Найдено', 'Found')}: ${res.length}${feed ? ` · <a href="data/research/${esc(feed)}">${T('RSS по этому отбору', 'RSS for this selection')}</a>` : ''}`;
      $('stL').innerHTML = res.length ? res.slice(0, st.n).map((r) => item(r, C, W, G)).join('') + (res.length > st.n ? `<p class="st-more"><button type="button" id="stMore">${T('Показать ещё', 'Show more')} (${res.length - st.n})</button></p>` : '')
        : `<p class="mute" style="padding:24px 0">${T('Ничего не найдено. Измените запрос или снимите фильтры.', 'Nothing found. Change the query or clear the filters.')}</p>`;
      const clr = $('stClr'); if (clr) clr.addEventListener('click', () => { st.w = ''; st.g = ''; draw(); });
      const more = $('stMore'); if (more) more.addEventListener('click', () => { st.n += PAGE; draw(); });
    };
    V.addEventListener('click', (e) => {
      const f = e.target.closest('[data-f]'); if (f) { const s = st[f.dataset.f]; s.has(f.dataset.k) ? s.delete(f.dataset.k) : s.add(f.dataset.k); st.n = PAGE; draw(); return; }
      const w = e.target.closest('[data-w]'); if (w) { st.w = st.w === w.dataset.w ? '' : w.dataset.w; st.n = PAGE; draw(); $('stCat').scrollIntoView({behavior: 'smooth'}); return; }
      const b = e.target.closest('[data-bib]'); if (b) { const r = items.find((x) => x.doi === b.dataset.bib); const old = b.textContent;
        navigator.clipboard.writeText(bib(r)).then(() => { b.textContent = T('Скопировано', 'Copied'); }, () => { b.textContent = T('Не удалось скопировать', 'Could not copy'); }); setTimeout(() => { b.textContent = old; }, 1800); }
    });
    $('stQ').addEventListener('input', (e) => { st.q = e.target.value; st.n = PAGE; draw(); });
    draw();
  }

  // Блок на странице книги или народа
  async function block(el, C, sel) {
    if (!el) return;
    addCss();
    const {esc, EN, toH} = C, T = (ru, en) => (EN ? en : ru);
    const D = await load();
    const rs = (D.items || []).filter((r) => (sel.work ? (r.works || []).includes(sel.work) : (r.groups || []).includes(sel.group)));
    if (!rs.length) return;
    rs.sort((a, b) => (b.year || 0) - (a.year || 0));
    const q = sel.work ? 'w=' + encodeURIComponent(sel.work) : 'g=' + encodeURIComponent(sel.group);
    const feed = sel.work ? `feed-w-${sel.work}.xml` : `feed-g-${sel.group}.xml`;
    const s = document.createElement('section'); s.className = 'st-blk';
    s.innerHTML = `<h2>${sel.work ? T('О ней написано', 'Research on this book') : T('Исследования', 'Research')} <span class="mute small">${rs.length}</span></h2>
      <ul>${rs.slice(0, 5).map((r) => `<li><a class="tt" href="https://doi.org/${esc(r.doi)}" rel="noopener" data-noi18n>${esc(mainTitle(r)[0])}</a>${r.project ? ` <span class="small mute">· ${T('статья проекта', 'project article')}</span>` : ''}<div class="small mute" data-noi18n>${esc(auth(r, T))} · ${esc(r.venue || '')}, ${r.year || ''}</div></li>`).join('')}</ul>
      <p class="small"><a href="#studies?${q}">${T('Все исследования', 'All research')}${rs.length > 5 ? ` (${rs.length})` : ''} →</a> · <a href="data/research/${esc(feed)}">RSS</a></p>`;
    el.insertBefore(s, el.querySelector(':scope > .bk-rep') || null);
  }
  return {page, block};
})();
