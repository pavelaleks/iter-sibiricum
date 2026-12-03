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
.st-ln button.st-pick{min-height:32px;padding:2px 12px;font-size:13.5px;border-radius:999px;border:1px solid var(--acc2);text-decoration:none;color:var(--acc2)}
.st-ln button.st-pick[aria-pressed=true]{background:var(--ink);color:var(--bg);border-color:var(--ink)}
.st-selbar{position:sticky;bottom:12px;z-index:30;display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;margin:18px 0 0;padding:10px 14px;border-radius:10px;background:var(--ink);color:var(--bg);box-shadow:0 6px 24px rgba(0,0,0,.18)}
.st-selbar button{background:transparent;color:var(--bg);border-color:color-mix(in srgb,var(--bg) 50%,transparent)}
.st-sel{margin-top:18px;border:1px solid var(--line);border-radius:10px;padding:16px clamp(14px,2vw,22px);background:var(--paper)}
.st-sel ol{padding-left:1.4em;margin:8px 0 14px}.st-sel li{margin:0 0 8px;font-size:15px;line-height:1.45}
.st-sel li button{min-height:28px;padding:0 8px;font-size:12.5px;margin-left:6px}
.st-sel .row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:8px 0}
.st-sel input#stMail{min-height:44px!important;height:44px;font:16px var(--sans);padding:0 12px;border:1px solid var(--line);border-radius:var(--r);background:var(--bg);color:var(--ink);flex:1 1 240px}
.st-sel .fmt label{margin-right:12px;font-size:14px}
#stPrint{display:none}
@media print{html.st-printing body>*:not(#stPrint){display:none!important}html.st-printing #stPrint{display:block;font:11.5pt/1.5 Georgia,serif;color:#000}#stPrint h1{font-size:16pt;margin:0 0 4pt}#stPrint ol{padding-left:1.4em}#stPrint li{margin:0 0 6pt}}
@media(max-width:820px){.st-top{grid-template-columns:minmax(0,1fr)}}
@media(max-width:600px){.st-it{grid-template-columns:minmax(0,1fr);gap:2px}.st-y{font-size:16px}}`;
  const addCss = () => { if (!document.getElementById('st-css')) { const s = document.createElement('style'); s.id = 'st-css'; s.textContent = css; document.head.appendChild(s); } };

  // заглавие на языке публикации — первым, перевод — вторым
  const enScore = (s) => (` ${(s || '').toLowerCase()} `.match(/ (the|of|and|in|on|a|to|from|as|by|with) /g) || []).length;
  const fitsLang = (t, l) => (l === 'ru' || l === 'kk' ? /[а-яё]/i.test(t) : l === 'en' ? !/[а-яё]/i.test(t) && enScore(t) >= 1 : !/[а-яё]/i.test(t) && enScore(t) === 0);
  const mainTitle = (r) => (r.title_alt && !fitsLang(r.title, r.lang) && fitsLang(r.title_alt, r.lang) ? [r.title_alt, r.title] : [r.title, r.title_alt]);
  // Имена: «Сергей Сергеевич Жданов» / «Китов Юрий Валентинович» / «Zbigniew J. Wójcik» / «Wójcik, Zbigniew J.» → {last, given[]}
  const parseName = (n) => {
    n = String(n || '').replace(/\s+/g, ' ').trim();
    if (n.includes(',')) { const [l, g] = n.split(/,\s*/); return {last: l, given: (g || '').split(' ').filter(Boolean)}; }
    const p = n.split(' ');
    if (p.length < 2) return {last: n, given: []};
    const patr = (x) => /(вич|вна|ична|ович|евич|оглы|кызы)$/i.test(x);
    return patr(p[p.length - 1]) && p.length === 3 ? {last: p[0], given: p.slice(1)} : {last: p[p.length - 1], given: p.slice(0, -1)};
  };
  const inits = (g) => g.map((x) => x.replace(/\.$/, '').split('-').map((y) => (y[0] || '').toUpperCase() + '.').join('-')).join(' ');
  const shortName = (n) => { const {last, given} = parseName(n); return given.length ? `${last} ${inits(given)}` : last; };
  const auth = (r, T) => (r.authors && r.authors.length ? r.authors.slice(0, 6).join(', ') + (r.authors.length > 6 ? T(' и др.', ' et al.') : '') : T('Авторы не указаны в источнике', 'Authors not given in the source'));
  const venue = (r, C) => [r.venue, r.vol ? (C.EN ? 'vol. ' : 'т. ') + r.vol : '', r.issue ? '№ ' + r.issue : '', r.pages ? (C.EN ? 'pp. ' : 'с. ') + r.pages : ''].filter(Boolean).join(', ');
  const bib = (r) => {
    const k = ((r.authors && r.authors[0] || 'anon').split(/[ ,]/).filter(Boolean).pop() || 'anon').toLowerCase().replace(/[^a-zа-яё]/gi, '') + r.year;
    const typ = r.type === 'book' ? 'book' : r.type === 'book-chapter' ? 'incollection' : 'article';
    const src = typ === 'article' ? 'journal' : typ === 'book' ? 'publisher' : 'booktitle';
    return `@${typ}{${k},\n  author = {${(r.authors || []).join(' and ')}},\n  title = {${r.title}},\n  ${src} = {${r.venue || ''}},\n  year = {${r.year}},${r.vol ? `\n  volume = {${r.vol}},` : ''}${r.issue ? `\n  number = {${r.issue}},` : ''}${r.pages ? `\n  pages = {${r.pages.replace('–', '--')}},` : ''}\n  doi = {${r.doi}}\n}`;
  };

  // ---------- библиографические стили: ГОСТ Р 7.0.100–2018, APA 7, Chicago 17 (библиография) ----------
  const dot = (x) => String(x || '').replace(/[.\s]+$/, '');
  const inQ = (t) => t.replace(/[“«„]([^”»“]*)[”»“]/g, '‘$1’').replace(/"([^"]*)"/g, '‘$1’');  // кавычки внутри заглавия в кавычках — одинарные
  const isLat = (r) => !/[а-яё]/i.test(mainTitle(r)[0] + ' ' + (r.venue || ''));
  const STYLES = {
    gost(r) {
      const A = r.authors || [], t = dot(mainTitle(r)[0]), lat = isLat(r);
      const head = A.length && A.length <= 3 ? shortName(A[0]) + ' ' : '';
      const resp = A.length ? ' / ' + A.slice(0, 3).map((n) => { const {last, given} = parseName(n); return given.length ? `${inits(given)} ${last}` : last; }).join(', ') + (A.length > 3 ? (lat ? ' [et al.]' : ' [и др.]') : '') : '';
      const src = r.type === 'book' ? `. — ${r.venue ? dot(r.venue) + ', ' : ''}${r.year}` : ` // ${dot(r.venue) || '—'}. — ${r.year}${r.vol ? `. — ${lat ? 'Vol.' : 'Т.'} ${r.vol}` : ''}${r.issue ? `${r.vol ? ', ' : '. — '}${lat ? 'no.' : '№'} ${r.issue}` : ''}${r.pages ? `. — ${lat ? 'P.' : 'С.'} ${r.pages}` : ''}`;
      return `${head}${t}${resp}${src}. — DOI: ${r.doi}.`;
    },
    apa(r) {
      const A = (r.authors || []).map(parseName).map(({last, given}) => (given.length ? `${last}, ${inits(given)}` : last));
      const au = A.length === 0 ? '' : A.length === 1 ? A[0] : A.length <= 20 ? A.slice(0, -1).join(', ') + ', & ' + A[A.length - 1] : A.slice(0, 19).join(', ') + ', . . . ' + A[A.length - 1];
      const t = dot(mainTitle(r)[0]);
      const tail = r.type === 'book' ? `${r.venue ? dot(r.venue) + '. ' : ''}` : r.type === 'book-chapter' ? `In ${dot(r.venue)}${r.pages ? ` (pp. ${r.pages})` : ''}. ` : `${dot(r.venue)}${r.vol ? `, ${r.vol}` : ''}${r.issue ? `(${r.issue})` : ''}${r.pages ? `, ${r.pages}` : ''}. `;
      return au ? `${dot(au)}. (${r.year}). ${t}. ${tail}https://doi.org/${r.doi}` : `${t}. (${r.year}). ${tail}https://doi.org/${r.doi}`;
    },
    chicago(r) {
      const N = (r.authors || []).map(parseName), full = (x) => [...x.given, x.last].join(' ');
      const L = N.length > 10 ? N.slice(0, 7) : N;
      const names = L.map((x, i) => (i === 0 ? (x.given.length ? `${x.last}, ${x.given.join(' ')}` : x.last) : full(x)));
      const au = names.length === 0 ? '' : names.length === 1 ? names[0] : names.length === 2 && N.length <= 10 ? `${names[0]}, and ${names[1]}` : N.length > 10 ? names.join(', ') + ', et al' : names.slice(0, -1).join(', ') + ', and ' + names[names.length - 1];
      const t = dot(mainTitle(r)[0]);
      const body = r.type === 'book' ? `${t}. ${r.venue ? dot(r.venue) + ', ' : ''}${r.year}.` : r.type === 'book-chapter' ? `“${inQ(t)}.” In ${dot(r.venue)}${r.pages ? ', ' + r.pages : ''}. ${r.year}.` : `“${inQ(t)}.” ${dot(r.venue)}${r.vol ? ' ' + r.vol : ''}${r.issue ? ', no. ' + r.issue : ''} (${r.year})${r.pages ? ': ' + r.pages : ''}.`;
      return `${au ? dot(au) + '. ' : ''}${body} https://doi.org/${r.doi}.`;
    },
  };
  const STYLE_NAMES = {gost: 'ГОСТ Р 7.0.100–2018', apa: 'APA (7th ed.)', chicago: 'Chicago (17th ed.)'};
  const sortKey = (r) => ((r.authors && r.authors[0] ? parseName(r.authors[0]).last : mainTitle(r)[0]) || '').toLowerCase();
  const SEL_KEY = 'is:studies-sel';
  const selGet = () => { try { return JSON.parse(localStorage.getItem(SEL_KEY) || '[]'); } catch (e) { return []; } };
  const selSet = (a) => { try { localStorage.setItem(SEL_KEY, JSON.stringify(a)); } catch (e) { /* хранилище недоступно: подборка живёт до перезагрузки */ } };
  let SEL = null;

  function item(r, C, W, G, P) {
    const {esc, toH, EN} = C, T = (ru, en) => (EN ? en : ru);
    const [t1, t2] = mainTitle(r);
    const abs = r.abstracts || [];
    return `<article class="st-it"><div class="st-y">${r.year || ''}</div><div>
      <h3 class="st-t" data-noi18n>${esc(t1)}</h3>${t2 ? `<p class="st-t2" data-noi18n>${esc(t2)}</p>` : ''}
      <div class="st-au" data-noi18n>${esc(auth(r, T))}</div>
      <div class="st-so" data-noi18n>${esc((TYP[r.type] || ['', ''])[EN ? 1 : 0])}${r.type ? ' · ' : ''}${esc(venue(r, C))}${r.lang ? ' · ' + esc((LNG[r.lang] || [r.lang, r.lang])[EN ? 1 : 0]) : ''}</div>
      <div class="st-tags">${r.project ? `<span class="pr">${T('Статья проекта', 'Project article')}</span>` : ''}${(r.works || []).map((w) => `<a class="w" href="#book-${toH(w)}">${T('В корпусе', 'In the corpus')}: ${esc(W[w] ? W[w].label : w)}</a>`).join('')}${(r.groups || []).map((g) => G[g] ? `<a href="#people-${toH(g)}">${esc(EN ? G[g].name_en : G[g].name)}</a>` : '').join('')}${(r.places || []).map((p) => P[p] ? `<a href="#atlas?pl=${esc(p)}">${esc(C.nm(P[p].name))}</a>` : '').join('')}${(r.topics || []).map((t) => `<span>${esc((TOP[t] || [t, t])[EN ? 1 : 0])}</span>`).join('')}</div>
      ${abs.length ? `<details class="st-ab"><summary>${T('Аннотация', 'Abstract')}${abs.length > 1 ? ` (${abs.map((a) => esc(a.l)).join(', ')})` : ''}</summary>${abs.map((a) => `<p lang="${esc(a.l)}" data-noi18n><span class="l">${esc((LNG[a.l] || [a.l, a.l])[EN ? 1 : 0])} · ${T('источник', 'source')}: ${esc(a.s || '')}</span>${esc(a.t)}</p>`).join('')}</details>` : ''}
      ${(r.versions || []).length ? `<div class="st-ver">${T('Другая публикация той же работы', 'Another publication of the same work')}: ${r.versions.map((v) => `${esc(v.venue || '')}${v.year ? ', ' + v.year : ''}, <a href="https://doi.org/${esc(v.doi)}" rel="noopener">doi:${esc(v.doi)}</a>`).join('; ')}</div>` : ''}
      <div class="st-ln"><a href="https://doi.org/${esc(r.doi)}" rel="noopener" data-noi18n>doi:${esc(r.doi)}</a>${r.oa_url ? `<a href="${esc(r.oa_url)}" rel="noopener">${T('Открытый доступ', 'Open access')}</a>` : ''}<button type="button" data-bib="${esc(r.doi)}">${T('Копировать BibTeX', 'Copy BibTeX')}</button><button type="button" class="st-pick" data-pick="${esc(r.doi)}" aria-pressed="${SEL.includes(r.doi)}">${SEL.includes(r.doi) ? T('В подборке ✓', 'In your list ✓') : T('+ В подборку', '+ Add to list')}</button></div>
    </div></article>`;
  }

  async function page(V, C, params) {
    addCss();
    const {esc, EN, get, fmt} = C, T = (ru, en) => (EN ? en : ru);
    const [D, works, groups, places] = await Promise.all([load(), get('works.json'), get('groups.json'), get('places.json')]);
    const W = Object.fromEntries(works.map((w) => [w.id, w])), G = Object.fromEntries(groups.map((g) => [g.id, g])), P = Object.fromEntries(places.map((x) => [x.id, x]));
    SEL = selGet();
    const items = D.items || [], M = D.meta || {};
    const st = {q: params.get('q') || '', t: new Set((params.get('t') || '').split(',').filter(Boolean)), ty: new Set(), l: new Set(), w: params.get('w') || '', g: params.get('g') || '', p: params.get('p') || '', n: PAGE};
    const updated = M.updated ? new Date(M.updated + 'T12:00:00').toLocaleDateString(EN ? 'en-GB' : 'ru-RU', {day: 'numeric', month: 'long', year: 'numeric'}) : '';
    const thisYear = new Date().getFullYear();
    const yrs = []; for (let y = +(String(M.since || '2021').slice(0, 4)); y <= thisYear; y++) yrs.push(y);
    const ymax = Math.max(1, ...yrs.map((y) => items.filter((r) => r.year === y).length));
    const lastAdded = items.reduce((m, r) => (r.added > m ? r.added : m), '');
    const fresh = new Set(items.map((r) => r.added)).size > 1 ? items.filter((r) => r.added === lastAdded).slice(0, 8) : [];  // при первом сборе «нового» нет
    const newest = (fresh.length ? fresh : [...items].sort((a, b) => (b.date || String(b.year)).localeCompare(a.date || String(a.year)))).slice(0, 6);
    const cnt = (arr) => arr.reduce((m, x) => (m[x] = (m[x] || 0) + 1, m), {});
    const wc = cnt(items.flatMap((r) => r.works || [])), pc = cnt(items.flatMap((r) => r.places || []));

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
          <section class="st-box"><h2>${T('Места, о которых пишут', 'Places studied')}</h2><div class="chips">${Object.entries(pc).filter(([x]) => P[x]).sort((a, b) => b[1] - a[1]).slice(0, 18).map(([x, n]) => `<button type="button" data-pl="${esc(x)}">${esc(C.nm(P[x].name))}<small> ${n}</small></button>`).join('') || `<span class="small mute">${T('Пока нет', 'None yet')}</span>`}</div></section>
          <section class="st-box"><h2>${T('О книгах корпуса пишут', 'Books of the corpus studied')}</h2><div class="chips">${Object.entries(wc).sort((a, b) => b[1] - a[1]).map(([w, n]) => `<button type="button" data-w="${esc(w)}">${esc(W[w] ? W[w].label : w)}<small> ${n}</small></button>`).join('') || `<span class="small mute">${T('Пока нет', 'None yet')}</span>`}</div></section>
        </div></div>` : `<p class="mute" style="margin-top:24px">${T('Первый автоматический сбор ещё не завершён. Раздел заполнится после ближайшего прогона.', 'The first automatic harvest has not finished yet. The section will fill after the next run.')}</p>`}
      ${items.length ? `<section style="margin-top:clamp(30px,4vw,52px)"><h2 id="stCat">${T('Каталог исследований', 'Catalogue of research')}</h2>
        <div class="st-bar"><input type="search" id="stQ" value="${esc(st.q)}" placeholder="${T('Автор, название, журнал, DOI…', 'Author, title, journal, DOI…')}" aria-label="${T('Поиск по каталогу исследований', 'Search the research catalogue')}"></div>
        <div id="stF"></div><p class="small mute" id="stN" aria-live="polite"></p><div id="stL"></div><div id="stSelBar"></div><div id="stSel" hidden></div></section>` : ''}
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
      if (st.p && !(r.places || []).includes(st.p)) return false;
      return true;
    };
    const facet = (key, dict, field) => {
      const base = items.filter((r) => match(r, key)), keys = dict ? Object.keys(dict) : Object.keys(cnt(items.map((r) => r[field]).filter(Boolean))).sort();
      return keys.map((k) => { const n = base.filter((r) => (Array.isArray(r[field]) ? r[field].includes(k) : r[field] === k)).length; const lbl = dict ? dict[k][EN ? 1 : 0] : (LNG[k] || [k, k])[EN ? 1 : 0];
        return n || st[key].has(k) ? `<button type="button" class="${st[key].has(k) ? 'on' : ''}" aria-pressed="${st[key].has(k)}" data-f="${key}" data-k="${esc(k)}">${esc(lbl)}<small>${n}</small></button>` : ''; }).join('');
    };
    const draw = () => {
      const res = items.filter((r) => match(r)).sort((a, b) => (b.year || 0) - (a.year || 0) || (b.date || '').localeCompare(a.date || ''));
      const feed = st.w ? `feed-w-${st.w}.xml` : st.g ? `feed-g-${st.g}.xml` : st.p ? `feed-p-${st.p}.xml` : st.t.size === 1 ? `feed-t-${[...st.t][0]}.xml` : '';
      const sel = st.w ? T('Книга', 'Book') + ': <b data-noi18n>' + esc(W[st.w] ? W[st.w].label : st.w) + '</b>' : st.g ? T('Народ', 'People') + ': <b>' + esc(G[st.g] ? (EN ? G[st.g].name_en : G[st.g].name) : st.g) + '</b>' : st.p ? T('Место', 'Place') + ': <b>' + esc(P[st.p] ? C.nm(P[st.p].name) : st.p) + '</b>' : '';
      $('stF').innerHTML = `${sel ? `<div class="ctl"><span>${sel}</span><button type="button" id="stClr">${T('Снять', 'Clear')}</button></div>` : ''}
        <div class="st-f"><p>${T('Тема', 'Topic')}</p><div class="chips">${facet('t', TOP, 'topics')}</div></div>
        <div class="st-f"><p>${T('Вид публикации', 'Type')}</p><div class="chips">${facet('ty', TYP, 'type')}</div></div>
        <div class="st-f"><p>${T('Язык публикации', 'Language')}</p><div class="chips">${facet('l', null, 'lang')}</div></div>`;
      $('stN').innerHTML = `${T('Найдено', 'Found')}: ${res.length}${feed ? ` · <a href="data/research/${esc(feed)}">${T('RSS по этому отбору', 'RSS for this selection')}</a>` : ''}`;
      $('stL').innerHTML = res.length ? res.slice(0, st.n).map((r) => item(r, C, W, G, P)).join('') + (res.length > st.n ? `<p class="st-more"><button type="button" id="stMore">${T('Показать ещё', 'Show more')} (${res.length - st.n})</button></p>` : '')
        : `<p class="mute" style="padding:24px 0">${T('Ничего не найдено. Измените запрос или снимите фильтры.', 'Nothing found. Change the query or clear the filters.')}</p>`;
      const clr = $('stClr'); if (clr) clr.addEventListener('click', () => { st.w = ''; st.g = ''; st.p = ''; draw(); });
      drawSel();
      const more = $('stMore'); if (more) more.addEventListener('click', () => { st.n += PAGE; draw(); });
    };
    // ---------- подборка: без регистрации, хранится в этом браузере ----------
    let sfmt = (() => { try { return localStorage.getItem('is:studies-style') || (EN ? 'apa' : 'gost'); } catch (e) { return EN ? 'apa' : 'gost'; } })();
    if (!STYLES[sfmt]) sfmt = 'gost';
    // в списке литературы — по алфавиту первого автора (кириллица и латиница по правилам локали)
    const selItems = () => SEL.map((d) => items.find((r) => r.doi === d)).filter(Boolean).sort((a, b) => sortKey(a).localeCompare(sortKey(b), EN ? 'en' : 'ru'));
    const selText = () => selItems().map((r, i) => `${i + 1}. ${STYLES[sfmt](r)}`).join('\n\n');
    const head = () => T('Подборка исследований — Iter Sibiricum', 'Research list — Iter Sibiricum');
    function drawSel() {
      const n = selItems().length, bar = $('stSelBar'), box = $('stSel');
      bar.innerHTML = n ? `<div class="st-selbar" role="region" aria-label="${T('Подборка', 'Your list')}"><b>${T('Подборка', 'Your list')}: ${n}</b><button type="button" id="stSelOpen" aria-expanded="${!box.hidden}">${box.hidden ? T('Открыть', 'Open') : T('Свернуть', 'Collapse')}</button><button type="button" id="stSelPrint">${T('Распечатать', 'Print')}</button></div>` : '';
      if (!n) { box.hidden = true; return; }
      if (box.hidden) return;
      box.innerHTML = `<h3>${T('Ваша подборка', 'Your list')} <span class="mute small">${n}</span></h3>
        <p class="small mute">${T('Подборка хранится только в этом браузере, регистрация не нужна.', 'The list is kept only in this browser; no registration needed.')}</p>
        <div class="row fmt" role="radiogroup" aria-label="${T('Стиль оформления', 'Citation style')}"><span class="small">${T('Оформление', 'Style')}:</span>${Object.keys(STYLES).map((k) => `<label><input type="radio" name="stFmt" value="${k}" ${sfmt === k ? 'checked' : ''}> ${k === 'gost' ? T('ГОСТ', 'GOST (Russian)') : k === 'apa' ? 'APA' : 'Chicago'}</label>`).join('')}<span class="small mute" style="margin-left:10px">${esc(STYLE_NAMES[sfmt])}</span></div>
        <ol>${selItems().map((r) => `<li data-noi18n>${esc(STYLES[sfmt](r))} <button type="button" data-unpick="${esc(r.doi)}" aria-label="${T('Убрать из подборки', 'Remove from the list')}">${T('убрать', 'remove')}</button></li>`).join('')}</ol>
        <div class="row"><input type="email" id="stMail" style="min-height:44px;font-size:16px;padding:0 12px;flex:1 1 240px" autocomplete="email" placeholder="${T('Ваш e-mail (необязательно)', 'Your e-mail (optional)')}" aria-label="${T('Адрес, на который отправить список', 'Address to send the list to')}"><button type="button" id="stSend">${T('Отправить на почту', 'Send by e-mail')}</button></div>
        <div class="row"><button type="button" id="stSelPrint2">${T('Распечатать', 'Print')}</button><button type="button" id="stCopy">${T('Копировать список', 'Copy the list')}</button><button type="button" id="stTxt">${T('Скачать список (.txt)', 'Download the list (.txt)')}</button><button type="button" id="stDoc">${T('Скачать для Word (.doc)', 'Download for Word (.doc)')}</button><button type="button" id="stBib">${T('Скачать BibTeX', 'Download BibTeX')}</button><button type="button" id="stRis">${T('Скачать RIS (Zotero, EndNote)', 'Download RIS (Zotero, EndNote)')}</button><button type="button" id="stClear">${T('Очистить подборку', 'Clear the list')}</button></div>
        <p class="small mute" id="stSelMsg" aria-live="polite"></p>`;
    }
    const msg = (t) => { const m = $('stSelMsg'); if (m) m.textContent = t; };
    const download = (name, text, type) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], {type})); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); };
    const ris = (r) => [`TY  - ${r.type === 'book' ? 'BOOK' : r.type === 'book-chapter' ? 'CHAP' : 'JOUR'}`, ...(r.authors || []).map((a) => `AU  - ${a}`), `TI  - ${r.title}`, r.venue ? `${r.type === 'article' ? 'JO' : 'T2'}  - ${r.venue}` : '', `PY  - ${r.year}`, r.vol ? `VL  - ${r.vol}` : '', r.issue ? `IS  - ${r.issue}` : '', r.pages ? `SP  - ${r.pages.split('–')[0]}` : '', r.pages && r.pages.includes('–') ? `EP  - ${r.pages.split('–')[1]}` : '', `DO  - ${r.doi}`, `UR  - https://doi.org/${r.doi}`, 'ER  - '].filter(Boolean).join('\r\n');
    function printSel() {
      let pr = document.getElementById('stPrint'); if (!pr) { pr = document.createElement('section'); pr.id = 'stPrint'; document.body.appendChild(pr); }
      pr.innerHTML = `<h1>${esc(head())}</h1><p>${esc(C.SITE_URL)}#studies · ${esc(new Date().toLocaleDateString(EN ? 'en-GB' : 'ru-RU'))} · ${esc(STYLE_NAMES[sfmt])}</p><ol>${selItems().map((r) => `<li>${esc(STYLES[sfmt](r))}</li>`).join('')}</ol>`;
      document.documentElement.classList.add('st-printing');
      const done = () => { document.documentElement.classList.remove('st-printing'); window.removeEventListener('afterprint', done); };
      window.addEventListener('afterprint', done); window.print(); setTimeout(done, 1500);
    }
    function sendSel() {
      const to = ($('stMail').value || '').trim(), body = `${head()}\n${C.SITE_URL}#studies\n${STYLE_NAMES[sfmt]}\n\n${selText()}`;
      let b = body; if (b.length > 1800) { b = body.slice(0, 1700) + '\n…\n' + T('Список длинный: полный текст скопирован, вставьте его в письмо (Ctrl+V / Cmd+V).', 'The list is long: the full text has been copied, paste it into the e-mail (Ctrl+V / Cmd+V).'); navigator.clipboard && navigator.clipboard.writeText(body).catch(() => {}); }
      location.href = `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(head())}&body=${encodeURIComponent(b)}`;
      msg(T('Открывается ваша почтовая программа с готовым письмом. Если ничего не открылось, нажмите «Копировать список» и вставьте текст в письмо вручную.', 'Your e-mail program should open with the message ready. If nothing opens, use “Copy the list” and paste the text into a message.'));
    }
    V.addEventListener('change', (e) => { if (e.target.name === 'stFmt') { sfmt = e.target.value; try { localStorage.setItem('is:studies-style', sfmt); } catch (er) { /* не сохраняем */ } drawSel(); } });
    V.addEventListener('click', (e) => {
      const pk = e.target.closest('[data-pick]'); if (pk) { const d = pk.dataset.pick; SEL = SEL.includes(d) ? SEL.filter((x) => x !== d) : [...SEL, d]; selSet(SEL); const on = SEL.includes(d); pk.setAttribute('aria-pressed', on); pk.textContent = on ? T('В подборке ✓', 'In your list ✓') : T('+ В подборку', '+ Add to list'); drawSel(); return; }
      const up = e.target.closest('[data-unpick]'); if (up) { SEL = SEL.filter((x) => x !== up.dataset.unpick); selSet(SEL); draw(); return; }
      const id = e.target.id;
      if (id === 'stSelOpen') { $('stSel').hidden = !$('stSel').hidden; drawSel(); if (!$('stSel').hidden) $('stSel').scrollIntoView({behavior: 'smooth', block: 'start'}); return; }
      if (id === 'stSelPrint' || id === 'stSelPrint2') { printSel(); return; }
      if (id === 'stSend') { sendSel(); return; }
      if (id === 'stCopy') { navigator.clipboard.writeText(`${head()}\n\n${selText()}`).then(() => msg(T('Список скопирован.', 'The list has been copied.')), () => msg(T('Не удалось скопировать.', 'Could not copy.'))); return; }
      if (id === 'stTxt') { download(`iter-sibiricum-podborka-${sfmt}.txt`, `${head()}\n${STYLE_NAMES[sfmt]}\n\n${selText()}\n`, 'text/plain;charset=utf-8'); return; }
      if (id === 'stDoc') { const html = `<html><head><meta charset="utf-8"><title>${esc(head())}</title></head><body style="font-family:'Times New Roman',serif;font-size:14pt;line-height:1.5"><p><b>${esc(head())}</b><br>${esc(STYLE_NAMES[sfmt])}</p><ol>${selItems().map((r) => `<li>${esc(STYLES[sfmt](r))}</li>`).join('')}</ol></body></html>`;
        download(`iter-sibiricum-podborka-${sfmt}.doc`, '\ufeff' + html, 'application/msword'); return; }
      if (id === 'stBib') { download('iter-sibiricum-podborka.bib', selItems().map(bib).join('\n\n'), 'application/x-bibtex'); return; }
      if (id === 'stRis') { download('iter-sibiricum-podborka.ris', selItems().map(ris).join('\r\n'), 'application/x-research-info-systems'); return; }
      if (id === 'stClear') { SEL = []; selSet(SEL); $('stSel').hidden = true; draw(); return; }
      const pl = e.target.closest('[data-pl]'); if (pl) { st.p = st.p === pl.dataset.pl ? '' : pl.dataset.pl; st.n = PAGE; draw(); $('stCat').scrollIntoView({behavior: 'smooth'}); return; }
    });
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
    const rs = (D.items || []).filter((r) => (sel.work ? (r.works || []).includes(sel.work) : sel.place ? (r.places || []).includes(sel.place) : (r.groups || []).includes(sel.group)));
    if (!rs.length) return;
    rs.sort((a, b) => (b.year || 0) - (a.year || 0));
    const q = sel.work ? 'w=' + encodeURIComponent(sel.work) : sel.place ? 'p=' + encodeURIComponent(sel.place) : 'g=' + encodeURIComponent(sel.group);
    const feed = sel.work ? `feed-w-${sel.work}.xml` : sel.place ? `feed-p-${sel.place}.xml` : `feed-g-${sel.group}.xml`;
    const s = document.createElement(sel.place ? 'div' : 'section'); s.className = 'st-blk' + (sel.place ? ' st-blk-pl' : '');
    const H = sel.place ? 'h4' : 'h2';
    s.innerHTML = `<${H}>${sel.work ? T('О ней написано', 'Research on this book') : sel.place ? T('Исследования об этом месте', 'Research on this place') : T('Исследования', 'Research')} <span class="mute small">${rs.length}</span></${H}>
      <ul>${rs.slice(0, sel.place ? 4 : 5).map((r) => `<li><a class="tt" href="https://doi.org/${esc(r.doi)}" rel="noopener" data-noi18n>${esc(mainTitle(r)[0])}</a>${r.project ? ` <span class="small mute">· ${T('статья проекта', 'project article')}</span>` : ''}<div class="small mute" data-noi18n>${esc(auth(r, T))} · ${esc(r.venue || '')}, ${r.year || ''}</div></li>`).join('')}</ul>
      <p class="small"><a href="#studies?${q}">${T('Все исследования', 'All research')}${rs.length > 5 ? ` (${rs.length})` : ''} →</a> · <a href="data/research/${esc(feed)}">RSS</a></p>`;
    el.insertBefore(s, el.querySelector(':scope > .bk-rep') || el.querySelector(':scope > p.small:last-of-type') || null);
  }
  return {page, block};
})();
