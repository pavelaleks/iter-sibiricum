/* Раздел «Исследования по теме» (#studies) и блоки «Исследования» на страницах книг, народов и в панели места атласа.
   Данные: data/research.json — собираются автоматически (pipeline/literature/harvest.py, .github/workflows/literature.yml).
   window.Studies.page(V, ctx, params), window.Studies.block(el, ctx, {work}|{group}|{place}).
   Обработчики событий вешаются на корневой элемент раздела, который пересоздаётся при каждом заходе, —
   поэтому они не копятся и не ловят клики в других разделах. */
window.Studies = (() => {
  let DATA = null, TOK = 0;
  const load = () => (DATA ||= fetch('data/research.json', {cache: 'no-cache'}).then((r) => (r.ok ? r.json() : {meta: {}, items: []})).catch(() => ({meta: {}, items: []})));
  const TOP = {travel: ['Путешественники и травелоги', 'Travellers and travelogues'], image: ['Образы Сибири и её народов', 'Images of Siberia and its peoples'],
    exp: ['Экспедиции и наука', 'Expeditions and science'], exile: ['Ссылка и каторга', 'Exile and penal servitude'], road: ['Дороги и Транссиб', 'Roads and the Trans-Siberian'],
    steppe: ['Степной край', 'The Steppe'], lang: ['Язык и поэтика путевых текстов', 'Language and poetics of travel texts']};
  const TYP = {article: ['Статья', 'Article'], 'book-chapter': ['Глава в книге', 'Book chapter'], book: ['Монография', 'Monograph'], proceedings: ['Материалы конференции', 'Conference paper']};
  const LNG = {ru: ['русский', 'Russian'], en: ['английский', 'English'], de: ['немецкий', 'German'], fr: ['французский', 'French'], pl: ['польский', 'Polish'],
    it: ['итальянский', 'Italian'], kk: ['казахский', 'Kazakh'], ja: ['японский', 'Japanese'], zh: ['китайский', 'Chinese'], ko: ['корейский', 'Korean'], es: ['испанский', 'Spanish'], tr: ['турецкий', 'Turkish']};
  const SORTS = {year: ['сначала новые публикации', 'newest first'], added: ['по дате добавления', 'recently added'], author: ['по автору', 'by author']};
  const PAGE = 30;

  // ---------- текст: транслитерация и нормализация для поиска ----------
  const TR = {а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'i', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f',
    х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'iu', я: 'ia', ә: 'a', ғ: 'g', қ: 'q', ң: 'n', ө: 'o', ұ: 'u', ү: 'u', һ: 'h', і: 'i'};
  const translit = (s) => String(s || '').replace(/[а-яёәғқңөұүһі]/gi, (c) => { const t = TR[c.toLowerCase()] ?? c; return c === c.toLowerCase() ? t : t.charAt(0).toUpperCase() + t.slice(1); });
  // «скелет» для поиска: регистр, диакритика, кириллица↔латиница, разные системы транслитерации
  const skel = (s) => translit(String(s || '').toLowerCase()).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ł/g, 'l')
    .replace(/shch|sch/g, 's').replace(/kh|ch|sh|zh|ts|tz/g, (m) => ({kh: 'h', ch: 'c', sh: 's', zh: 'z', ts: 'c', tz: 'c'}[m])).replace(/[yj]/g, 'i').replace(/w/g, 'v')
    .replace(/(.)\1+/g, '$1').replace(/[^a-z0-9]+/g, ' ').trim();
  const bare = (s) => String(s || '').replace(/<[^>]+>/g, '');
  const enScore = (s) => (` ${(s || '').toLowerCase()} `.match(/ (the|of|and|in|on|a|to|from|as|by|with) /g) || []).length;
  const fitsLang = (t, l) => (l === 'ru' || l === 'kk' ? /[а-яё]/i.test(t) : l === 'en' ? !/[а-яё]/i.test(t) && enScore(t) >= 1 : !/[а-яё]/i.test(t) && enScore(t) === 0);
  // заглавие на языке публикации — первым, перевод — вторым
  const mainTitle = (r) => (r.title_alt && !fitsLang(r.title, r.lang) && fitsLang(r.title_alt, r.lang) ? [r.title_alt, r.title] : [r.title, r.title_alt]);
  const cyr = (s) => /[а-яё]/i.test(s || '');

  // ---------- имена ----------
  const isIni = (x) => /^[A-ZА-ЯЁ][a-zа-яё]?\.$/.test(x);
  const parseName = (n) => {
    n = String(n || '').replace(/([A-ZА-ЯЁ])\.(?=[A-ZА-ЯЁ])/g, '$1. ').replace(/\s+/g, ' ').trim();
    if (n.includes(',')) { const [l, g] = n.split(/,\s*/); return {last: l, given: (g || '').split(' ').filter(Boolean)}; }
    const p = n.split(' ');
    if (p.length < 2) return {last: n, given: []};
    const patr = (x) => /(вич|вна|ична|ович|евич|оглы|кызы)$/i.test(x);
    if (patr(p[p.length - 1]) && p.length === 3) return {last: p[0], given: p.slice(1)};
    if (isIni(p[p.length - 1]) && !isIni(p[0])) return {last: p[0], given: p.slice(1)};  // «Кебак Т. А.»
    return {last: p[p.length - 1], given: p.slice(0, -1)};
  };
  const inits = (g) => g.map((x) => x.replace(/\.$/, '').split('-').map((y) => (y[0] || '').toUpperCase() + '.').join('-')).join(' ');
  const L = (s) => (cyr(s) ? translit(s) : s);  // латиница для APA и Chicago
  const end = (s) => { s = String(s || '').trim(); return /[.!?…]$/.test(bare(s)) ? s : s + '.'; };  // одна точка в конце
  const subt = (t) => String(t || '').replace(/\s*:\s+/, ' : ');  // ГОСТ: «Заглавие : подзаголовок»
  const noDot = (s) => String(s || '').replace(/[.\s]+$/, '');

  // ---------- стили: HTML (курсив — <i>); текстовая версия — bare() ----------
  const STYLES = {
    gost(r) {
      const A = r.authors || [], t = subt(mainTitle(r)[0]), lat = !cyr(t + (r.venue || '') + (r.book || ''));
      const P = A.map(parseName);
      // ГОСТ Р 7.0.100–2018: 1–3 автора — заголовок «Фамилия, И. О.»; 4 — описание под заглавием, все четверо; 5 и более — трое [и др.]
      const head = A.length && A.length <= 3 ? `${P[0].last}${P[0].given.length ? ', ' + inits(P[0].given) : ''} ` : '';
      const who = (A.length <= 4 ? P : P.slice(0, 3)).map((x) => (x.given.length ? `${inits(x.given)} ${x.last}` : x.last)).join(', ') + (A.length > 4 ? (lat ? ' [et al.]' : ' [и др.]') : '');
      const resp = A.length ? ` / ${who}` : '';
      const el = ` — ${lat ? 'Text : electronic' : 'Текст : электронный'}`;
      const imp = [r.pubplace, r.publisher].filter(Boolean).join(' : ');
      const eds = r.editors && r.editors.length ? ` / ${lat ? 'ed.' : 'под ред.'} ${r.editors.map((e) => { const x = parseName(e); return `${inits(x.given)} ${x.last}`; }).join(', ')}` : '';
      let src;
      if (r.type === 'book') src = `.${el}. — ${imp ? imp + ', ' : ''}${r.year}`;
      else if ((r.type === 'book-chapter' || r.type === 'proceedings') && (r.book || r.venue)) src = `.${el} // ${noDot(subt(r.book || r.venue))}${eds}. — ${imp ? imp + ', ' : ''}${r.year}${r.pages ? `. — ${lat ? 'P.' : 'С.'} ${r.pages}` : ''}`;
      else src = `.${el} // ${r.venue ? noDot(r.venue) : '—'}. — ${r.year}${r.vol ? `. — ${lat ? 'Vol.' : 'Т.'} ${r.vol}` : ''}${r.issue ? `${r.vol ? ', ' : '. — '}${lat ? 'No.' : '№'} ${r.issue}` : ''}${r.pages ? `. — ${lat ? 'P.' : 'С.'} ${r.pages}` : ''}`;
      return `${head}${noDot(t)}${resp}${src}. — DOI: ${r.doi}.`;
    },
    apa(r) {
      const A = (r.authors || []).map(parseName).map((x) => (x.given.length ? `${L(x.last)}, ${inits(x.given.map(L))}` : L(x.last)));
      const au = !A.length ? '' : A.length === 1 ? A[0] : A.length <= 20 ? A.slice(0, -1).join(', ') + ', & ' + A[A.length - 1] : A.slice(0, 19).join(', ') + ', . . . ' + A[A.length - 1];
      const [t0, t1] = mainTitle(r), tr = cyr(t0) && t1 && !cyr(t1) ? ` [${noDot(t1)}]` : '';
      const t = noDot(L(t0)) + tr, pub = (r.publisher || '').replace(/\s*e-?books?$/i, '');
      let tail;
      if (r.type === 'book') tail = `<i>${t}</i>. ${pub ? end(pub) + ' ' : ''}`;
      else if (r.type === 'book-chapter' || r.type === 'proceedings') tail = `${t}. In ${r.editors && r.editors.length ? r.editors.map((e) => { const x = parseName(e); return `${inits(x.given.map(L))} ${L(x.last)}`; }).join(', ') + ` (Ed${r.editors.length > 1 ? 's' : ''}.), ` : ''}<i>${L(r.book || r.venue || '')}</i>${r.pages ? ` (${r.pages.includes('–') ? 'pp.' : 'p.'} ${r.pages})` : ''}. ${pub ? end(pub) + ' ' : ''}`;
      else tail = `${t}. <i>${L(r.venue || '')}${r.vol ? ', ' + r.vol : ''}</i>${r.issue ? `(${r.issue})` : ''}${r.pages ? `, ${r.pages}` : ''}. `;
      return `${au ? end(au) + ' ' : ''}(${r.year}). ${tail}https://doi.org/${r.doi}`;
    },
    chicago(r) {
      const N = (r.authors || []).map(parseName), full = (x) => [...x.given, x.last].map(L).join(' ');
      const S = N.length > 10 ? N.slice(0, 7) : N;
      const names = S.map((x, i) => (i === 0 ? (x.given.length ? `${L(x.last)}, ${x.given.map(L).join(' ')}` : L(x.last)) : full(x)));
      const au = !names.length ? '' : names.length === 1 ? names[0] : N.length > 10 ? names.join(', ') + ', et al.' : names.length === 2 ? `${names[0]}, and ${names[1]}` : names.slice(0, -1).join(', ') + ', and ' + names[names.length - 1];
      const [t0, t1] = mainTitle(r), tr = cyr(t0) && t1 && !cyr(t1) ? ` [${noDot(t1)}]` : '';
      const t = noDot(L(t0)).replace(/[“«„]([^”»“]*)[”»“]/g, '‘$1’').replace(/"([^"]*)"/g, '‘$1’') + tr;
      const imp = [r.pubplace, (r.publisher || '').replace(/\s*e-?books?$/i, '')].filter(Boolean).join(': ');
      let body;
      if (r.type === 'book') body = `<i>${t}</i>. ${imp ? imp + ', ' : ''}${r.year}.`;
      else if (r.type === 'book-chapter' || r.type === 'proceedings') body = `“${t}.” In <i>${L(r.book || r.venue || '')}</i>${r.editors && r.editors.length ? ', edited by ' + r.editors.map((e) => full(parseName(e))).join(' and ') : ''}${r.pages ? ', ' + r.pages : ''}. ${imp ? imp + ', ' : ''}${r.year}.`;
      else body = `“${t}.” <i>${L(r.venue || '')}</i>${r.vol ? ' ' + r.vol : ''}${r.issue ? ', no. ' + r.issue : ''} (${r.year})${r.pages ? ': ' + r.pages : ''}.`;
      return `${au ? end(au) + ' ' : ''}${body} https://doi.org/${r.doi}.`;
    },
  };
  const STYLE_NAMES = {gost: 'ГОСТ Р 7.0.100–2018', apa: 'APA (7th ed.)', chicago: 'Chicago (17th ed.)'};
  const sortKey = (r) => skel((r.authors && r.authors[0] ? parseName(r.authors[0]).last : mainTitle(r)[0]) || '');

  // ---------- BibTeX и RIS ----------
  const texEsc = (s) => String(s || '').replace(/[\\{}]/g, '').replace(/([&%$#_])/g, '\\$1');
  const bibAll = (rs) => {
    const used = {};
    return rs.map((r) => {
      const base = (skel(r.authors && r.authors[0] ? parseName(r.authors[0]).last : 'anon').replace(/\s+/g, '') || 'anon') + r.year;
      used[base] = (used[base] || 0) + 1;
      const k = used[base] > 1 ? base + String.fromCharCode(96 + used[base]) : base;
      const typ = r.type === 'book' ? 'book' : r.type === 'book-chapter' ? 'incollection' : r.type === 'proceedings' ? 'inproceedings' : 'article';
      const [t0, t1] = mainTitle(r);
      const f = [['author', (r.authors || []).map((a) => { const x = parseName(a); return x.given.length ? `${x.last}, ${x.given.join(' ')}` : x.last; }).join(' and ')], ['title', t0],
        typ === 'article' ? ['journal', r.venue] : typ === 'book' ? ['publisher', r.publisher] : ['booktitle', r.book || r.venue], typ !== 'article' && typ !== 'book' ? ['publisher', r.publisher] : null,
        ['address', r.pubplace], ['year', r.year], ['volume', r.vol], ['number', r.issue], ['pages', (r.pages || '').replace('–', '--')], ['language', r.lang], t1 ? ['note', 'Translated title: ' + t1] : null, ['doi', r.doi]]
        .filter((x) => x && x[1]);
      return `@${typ}{${k},\n${f.map(([a, b]) => `  ${a} = {${a === 'doi' ? b : texEsc(b)}}`).join(',\n')}\n}`;
    }).join('\n\n');
  };
  const ris = (r) => { const [t0, t1] = mainTitle(r); const ab = (r.abstracts || [])[0];
    return [`TY  - ${r.type === 'book' ? 'BOOK' : r.type === 'book-chapter' ? 'CHAP' : r.type === 'proceedings' ? 'CPAPER' : 'JOUR'}`, ...(r.authors || []).map((a) => { const x = parseName(a); return `AU  - ${x.given.length ? x.last + ', ' + x.given.join(' ') : x.last}`; }),
      ...(r.editors || []).map((e) => { const x = parseName(e); return `ED  - ${x.last}, ${x.given.join(' ')}`; }), `TI  - ${t0}`, t1 ? `TT  - ${t1}` : '',
      r.type === 'book-chapter' || r.type === 'proceedings' ? `T2  - ${r.book || r.venue || ''}` : r.type !== 'book' && r.venue ? `JO  - ${r.venue}` : '', r.publisher ? `PB  - ${r.publisher}` : '', r.pubplace ? `CY  - ${r.pubplace}` : '',
      `PY  - ${r.year}`, r.vol ? `VL  - ${r.vol}` : '', r.issue ? `IS  - ${r.issue}` : '', r.pages ? `SP  - ${r.pages.split('–')[0]}` : '', r.pages && r.pages.includes('–') ? `EP  - ${r.pages.split('–')[1]}` : '',
      r.lang ? `LA  - ${r.lang}` : '', ab ? `AB  - ${ab.t}` : '', r.issn ? `SN  - ${r.issn}` : '', `DO  - ${r.doi}`, `UR  - https://doi.org/${r.doi}`, 'ER  - '].filter(Boolean).join('\r\n'); };

  // ---------- подборка (хранится в браузере) и общие утилиты ----------
  const SEL_KEY = 'is:studies-sel', STY_KEY = 'is:studies-style';
  const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { /* хранилище недоступно */ } return null; };
  let SEL = [];
  const copyText = (t) => (navigator.clipboard && window.isSecureContext ? navigator.clipboard.writeText(t) : new Promise((ok, no) => {
    const ta = document.createElement('textarea'); ta.value = t; ta.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(ta); ta.select();
    try { if (document.execCommand('copy')) ok(); else no(); } catch (e) { no(e); } ta.remove(); }));
  const download = (name, text, type) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + text], {type})); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 800); };
  const safeUrl = (u) => (/^https?:\/\//i.test(u || '') ? u : '');

  const css = `
.st-root .lede{max-width:70ch;margin-bottom:.5em}
.st-meta{display:flex;flex-wrap:wrap;gap:6px 16px;align-items:center;font-size:14px;color:var(--mute)}
.st-search{display:flex;gap:8px;margin:22px 0 10px}
.st-search input{flex:1;min-width:0;min-height:52px;font:17px var(--sans);padding:0 16px;border:1px solid var(--line);border-radius:var(--r);background:var(--paper);color:var(--ink)}
.st-search input:focus{outline:2px solid var(--acc2);outline-offset:1px}
.st-hint{font-size:13px;color:var(--mute);margin:0 0 10px}
.st-topics{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 22px}
.st-topics button{min-height:38px;padding:4px 14px;border-radius:999px;font-size:14px}
.st-topics button small{opacity:.6;margin-left:6px}
.st-topics button[aria-pressed=true]{background:var(--ink);color:var(--bg);border-color:var(--ink)}
.st-cols{display:grid;grid-template-columns:250px minmax(0,1fr);gap:34px;align-items:start}
.st-side{position:sticky;top:84px;max-height:calc(100vh - 100px);overflow:auto;padding-right:4px;font-size:14.5px}
.st-side fieldset{border:0;border-top:1px solid var(--line);margin:0;padding:12px 0 10px}
.st-side legend{font-weight:600;font-size:13.5px;padding:0;margin-bottom:6px;color:var(--ink)}
.st-side label.ck{display:flex;align-items:center;gap:8px;min-height:32px;cursor:pointer;line-height:1.25}
.st-side label.ck input{width:17px;height:17px;flex:none;margin:0}
.st-side label.ck span{flex:1}.st-side label.ck small{color:var(--mute);font-variant-numeric:tabular-nums}
.st-side .more{border:0;background:none;padding:4px 0;color:var(--acc2);font-size:13.5px;min-height:30px;cursor:pointer}
.st-side .yrs{display:flex;gap:6px;align-items:center}.st-side select{min-height:38px;font:14px var(--sans);flex:1}
.st-side .reset{width:100%;margin-top:10px}
.st-ftoggle{display:none}
.st-head{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;justify-content:space-between;padding-bottom:10px;border-bottom:2px solid var(--ink)}
.st-head .cnt{font-size:15px}.st-head .cnt b{font-size:17px}
.st-head select{min-height:38px;font:14px var(--sans)}
.st-act{display:flex;flex-wrap:wrap;gap:6px;align-items:center}.st-act .tag{display:inline-flex;align-items:center;gap:2px;padding:2px 2px 2px 10px;border-radius:999px;background:var(--bg2);font-size:13px}
.st-act .tag button{min-height:28px;min-width:28px;padding:0;border:0;border-radius:999px;background:transparent;color:var(--ink);font-size:16px;line-height:1}
.st-selwrap{position:sticky;top:66px;z-index:20}
.st-selbar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:10px 0 0;padding:8px 10px;border-radius:var(--r);background:var(--ink);color:var(--bg)}
.st-selbar b{margin-right:4px}.st-selbar select,.st-selbar button{min-height:36px;font:14px var(--sans)}
.st-selbar button{background:var(--bg);color:var(--ink);border:0;border-radius:var(--r);padding:0 12px}
.st-selbar button.ghost{background:transparent;color:var(--bg);text-decoration:underline;text-underline-offset:.2em}
.st-selbar .msg{flex-basis:100%;font-size:13px;opacity:.85}
.st-list{list-style:none;margin:0;padding:0}
.st-it{display:grid;grid-template-columns:26px minmax(0,1fr) auto;gap:4px 10px;padding:12px 0;border-bottom:1px solid var(--line)}
.st-it>input{width:18px;height:18px;margin:4px 0 0;cursor:pointer}
.st-it .t{font-family:var(--serif);font-size:17px;line-height:1.35;color:var(--ink);background:none;border:0;padding:0;text-align:left;cursor:pointer;font-weight:430;min-height:0}
.st-it .t:hover{color:var(--acc)}
.st-it .m{grid-column:2;font-size:14px;color:var(--mute);line-height:1.45}
.st-it .y{font-size:14px;color:var(--mute);font-variant-numeric:tabular-nums;white-space:nowrap}
.st-it .b{display:inline-block;font-size:11.5px;padding:1px 7px;border-radius:4px;margin-left:6px;vertical-align:2px;font-family:var(--sans)}
.st-it .b.pr{background:var(--ink);color:var(--bg)}.st-it .b.nw{background:var(--acc);color:#fff}
.st-it.on{background:color-mix(in srgb,var(--acc2) 7%,transparent)}
.st-det{grid-column:2/4;margin-top:8px;padding:10px 0 4px 14px;border-left:2px solid var(--line)}
.st-det .t2{font-size:14.5px;color:var(--mute);margin:0 0 6px}
.st-det p.ab{font-size:15px;line-height:1.6;margin:4px 0 10px;max-width:78ch}.st-det .l{display:block;font-size:12px;color:var(--mute)}
.st-det .tags{font-size:13.5px;margin:6px 0;line-height:1.7}
.st-det .tags span{color:var(--mute)}
.st-det .ln{display:flex;flex-wrap:wrap;gap:6px 16px;align-items:center;font-size:14px;margin-top:6px}
.st-det .ln button{min-height:32px;padding:0 12px;font-size:13.5px}
.st-more{margin:18px 0;text-align:center}
.st-empty{padding:30px 0;color:var(--mute)}
.st-note{margin-top:34px;max-width:80ch}
.st-blk{margin-top:30px}.st-blk ul{list-style:none;padding:0;margin:0}.st-blk li{padding:10px 0;border-top:1px solid var(--line)}.st-blk li a.tt{font-family:var(--serif);font-size:16.5px;color:var(--ink);text-decoration:none}.st-blk li a.tt:hover{color:var(--acc)}
#stPrint{display:none}
@media print{html.st-printing body>*:not(#stPrint){display:none!important}html.st-printing #stPrint{display:block;font:12pt/1.5 'Times New Roman',Georgia,serif;color:#000}#stPrint h1{font-size:15pt;margin:0 0 4pt}#stPrint ol{padding-left:1.6em}#stPrint li{margin:0 0 6pt}}
@media(max-width:900px){.st-topics{flex-wrap:nowrap;overflow-x:auto;margin-inline:-4px;padding:0 4px 6px;scrollbar-width:thin}.st-topics button{flex:none}.st-hint{display:none}.st-cols{grid-template-columns:minmax(0,1fr);gap:0}.st-side{position:static;max-height:none;overflow:visible;padding:0 0 10px}.st-side[data-closed]{display:none}
  .st-ftoggle{display:inline-flex;align-items:center;min-height:40px}.st-it{grid-template-columns:26px minmax(0,1fr)}.st-it .y{grid-column:2;order:3}.st-det{grid-column:1/-1}}`;
  const addCss = () => { if (!document.getElementById('st-css')) { const s = document.createElement('style'); s.id = 'st-css'; s.textContent = css; document.head.appendChild(s); } };
  const auth = (r, T) => (r.authors && r.authors.length ? r.authors.slice(0, 4).join(', ') + (r.authors.length > 4 ? T(' и др.', ' et al.') : '') : '');
  const venue = (r, EN) => [r.type === 'book-chapter' || r.type === 'proceedings' ? (r.book ? (EN ? 'in: ' : 'в кн.: ') + r.book : r.venue) : r.type === 'book' ? [r.pubplace, r.publisher].filter(Boolean).join(': ') || r.venue : r.venue,
    r.vol ? (EN ? 'vol. ' : 'т. ') + r.vol : '', r.issue ? '№ ' + r.issue : '', r.pages ? (EN ? 'pp. ' : 'с. ') + r.pages : ''].filter(Boolean).join(', ');

  // ================= страница раздела =================
  // Устройство (решение 04.12.2026): поиск и темы наверху; слева — фильтры-флажки (народ, место, книга корпуса, годы, язык, вид);
  // справа — компактный список: строка заглавия + строка выходных данных; щелчок раскрывает аннотацию и ссылки;
  // флажки отмечают работы, а полоса над списком — стиль и действия (скачать, почта, печать, ссылка).
  async function page(V, C, params) {
    addCss();
    const my = ++TOK;
    const {esc, EN, get, fmt, nm} = C, T = (ru, en) => (EN ? en : ru);
    const [D, works, groups, places] = await Promise.all([load(), get('works.json'), get('groups.json'), get('places.json')]);
    if (my !== TOK || !/^#studies(\?|$)/.test(location.hash || '')) return;  // пользователь уже ушёл в другой раздел
    const W = Object.fromEntries(works.map((w) => [w.id, w])), G = Object.fromEntries(groups.map((g) => [g.id, g])), P = Object.fromEntries(places.map((x) => [x.id, x]));
    const wl = (id) => { const w = W[id]; if (!w) return id; const dup = works.filter((x) => x.label === w.label).length > 1; return w.label + (dup && w.lang ? ` (${w.lang})` : ''); };
    const gl = (id) => (G[id] ? (EN ? G[id].name_en : G[id].name) : id), pl = (id) => (P[id] ? nm(P[id].name) : id);
    const items = D.items || [], M = D.meta || {}, byDoi = Object.fromEntries(items.map((r) => [r.doi, r]));
    SEL = (() => { try { return JSON.parse(ls(SEL_KEY) || '[]').filter((d) => byDoi[d]); } catch (e) { return []; } })();
    let sty = ls(STY_KEY) || (EN ? 'apa' : 'gost'); if (!STYLES[sty]) sty = 'gost';
    const csv = (k, ok) => (params.get(k) || '').split(',').map((x) => x.trim()).filter((x) => x && ok(x));
    const thisYear = new Date().getFullYear(), y0d = +(String(M.since || '2021').slice(0, 4));
    const yrs = []; for (let y = y0d; y <= thisYear; y++) yrs.push(y);
    const st = {q: params.get('q') || '', t: new Set(csv('t', (x) => TOP[x])), ty: new Set(csv('ty', (x) => TYP[x])), l: new Set(csv('l', (x) => /^[a-z]{2}$/.test(x))),
      g: new Set(csv('g', (x) => G[x])), p: new Set(csv('p', (x) => P[x])), w: new Set(csv('w', (x) => W[x])),
      y0: +params.get('y0') || 0, y1: +params.get('y1') || 0, sort: SORTS[params.get('sort')] ? params.get('sort') : 'year', shared: csv('sel', (d) => byDoi[d]), n: PAGE};
    const open = new Set(), more = new Set();
    const qd0 = (params.get('q') || '').replace(/^https?:\/\/(dx\.)?doi\.org\//i, '').replace(/^doi:\s*/i, '').toLowerCase(); if (byDoi[qd0]) open.add(qd0);
    // поисковый «скелет» работы: заглавия, авторы, журнал, книга, DOI, аннотации, народы, места, книги корпуса, темы — в любой письменности
    const hay = new Map(items.map((r) => [r.doi, ' ' + skel([r.title, r.title_alt, (r.authors || []).join(' '), r.venue, r.book, r.publisher, r.doi, (r.abstracts || []).map((a) => a.t).join(' '),
      (r.groups || []).map((g) => (G[g] ? `${G[g].name} ${G[g].name_en}` : g)).join(' '), (r.places || []).map((p) => (P[p] ? `${P[p].name} ${nm(P[p].name)}` : p)).join(' '),
      (r.works || []).map((w) => (W[w] ? `${W[w].label} ${W[w].author || ''} ${W[w].title || ''}` : w)).join(' '), (r.topics || []).map((t) => (TOP[t] ? TOP[t].join(' ') : t)).join(' ')].join(' '))]));
    const addedDates = [...new Set(items.map((r) => r.added))].sort(), lastAdded = addedDates[addedDates.length - 1] || '';
    const isNew = (r) => addedDates.length > 1 && r.added === lastAdded;  // при первом сборе «нового» нет
    const dfmt = (d) => new Date(d + 'T12:00:00').toLocaleDateString(EN ? 'en-GB' : 'ru-RU', {day: 'numeric', month: 'long', year: 'numeric'});
    const nNew = items.filter(isNew).length;

    V.innerHTML = `<section class="band st-root"><div class="wrap">
      ${C.crumbs([[T('О ресурсе', 'About'), '#about'], [T('Исследования по теме', 'Research on the topic')]], 'studies')}
      <h1>${T('Исследования по теме', 'Research on the topic')}</h1>
      <p class="lede">${T('Научные работы с 2021 г. о том, как путешественники, ссыльные, миссионеры и экспедиции видели Сибирь и её народы. Найдите нужное, отметьте флажками и скачайте список в ГОСТ, APA или Chicago.', 'Scholarship since 2021 on how travellers, exiles, missionaries and expeditions saw Siberia and its peoples. Find what you need, tick it and download the list in GOST, APA or Chicago style.')}</p>
      <div class="st-meta"><span>${fmt(items.length)} ${T('работ', 'works')}</span>${M.updated ? `<span>${T('обновлено', 'updated')} ${esc(dfmt(M.updated))}</span>` : ''}${nNew ? `<button type="button" data-act="new" style="min-height:30px;padding:0 10px;font-size:13px">${T('Новое', 'New')}: ${nNew}</button>` : ''}
        <a href="data/research/feed.xml" title="${T('Адрес ленты для программы чтения RSS', 'Feed address for an RSS reader')}">RSS</a></div>
      ${items.length ? `<div class="st-search"><input type="search" data-q value="${esc(st.q)}" autocomplete="off" aria-label="${T('Поиск по исследованиям', 'Search research')}" placeholder="${T('Автор, заглавие, журнал, народ, место, DOI…', 'Author, title, journal, people, place, DOI…')}"></div>
      <p class="st-hint">${T('Ищет и по аннотациям, на любом языке: «буряты» найдёт и Buryats.', 'Searches abstracts too, in any language: “Buryats” also finds «буряты».')}</p>
      <div class="st-topics" data-topics role="group" aria-label="${T('Темы', 'Topics')}"></div>
      <div class="st-cols">
        <aside class="st-side" data-side aria-label="${T('Фильтры', 'Filters')}"></aside>
        <div>
          <div class="st-head"><span class="cnt" data-count aria-live="polite"></span>
            <span style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><button type="button" class="st-ftoggle" data-act="filters" aria-expanded="false">${T('Фильтры', 'Filters')}</button>
            <label class="small mute">${T('Порядок', 'Order')} <select data-sort>${Object.entries(SORTS).map(([k, v]) => `<option value="${k}"${k === st.sort ? ' selected' : ''}>${v[EN ? 1 : 0]}</option>`).join('')}</select></label></span></div>
          <div class="st-act" data-active style="margin-top:8px"></div>
          <div class="st-selwrap" data-selbar></div>
          <ul class="st-list" data-list></ul>
        </div>
      </div>` : `<p class="mute" style="margin-top:24px">${T('Первый автоматический сбор ещё не завершён.', 'The first automatic harvest has not finished yet.')}</p>`}
      <p class="small mute st-note">${T('Как собирается раздел. Раз в неделю скрипт опрашивает OpenAlex, Semantic Scholar и Crossref и отбирает научные работы с 2021 г.; первичная база просмотрена вручную, новые работы проходят правила и фильтр, обученный на этом просмотре. Народы, места и книги корпуса определяются по заглавиям и аннотациям автоматически. Аннотации и выходные данные — из указанных источников. Возможны пропуски и ошибки — сообщите о них, пожалуйста:', 'How it is compiled. Every week a script queries OpenAlex, Semantic Scholar and Crossref and selects scholarship since 2021; the initial base was reviewed by hand, new works pass rules and a filter trained on that review. Peoples, places and books of the corpus are detected automatically in titles and abstracts. Abstracts and publication data come from these sources. Omissions and errors are possible; please report them:')} ${C.reportLinks(T('Исследования по теме', 'Research on the topic'), [T('Раздел «Исследования по теме»', 'Research on the topic'), C.SITE_URL + '#studies'])}</p>
    </div></section>`;
    const R = V.querySelector('.st-root'), $ = (s) => R.querySelector(s);
    if (!items.length) return;
    if (matchMedia('(max-width: 900px)').matches) $('[data-side]').setAttribute('data-closed', '');

    const qDoi = () => st.q.trim().replace(/^https?:\/\/(dx\.)?doi\.org\//i, '').replace(/^doi:\s*/i, '').toLowerCase();
    const has = (r, field, set) => !set.size || (Array.isArray(r[field]) ? r[field].some((x) => set.has(x)) : set.has(r[field]));
    const match = (r, skip) => {
      if (st.shared.length && !st.shared.includes(r.doi)) return false;
      if (st.q.trim()) { const qd = qDoi(); if (!(r.doi === qd || skel(st.q).split(' ').every((w) => hay.get(r.doi).includes(' ' + w) || (w.length > 3 && hay.get(r.doi).includes(w))))) return false; }
      if (skip !== 't' && !has(r, 'topics', st.t)) return false;
      if (skip !== 'g' && !has(r, 'groups', st.g)) return false;
      if (skip !== 'p' && !has(r, 'places', st.p)) return false;
      if (skip !== 'w' && !has(r, 'works', st.w)) return false;
      if (skip !== 'l' && !has(r, 'lang', st.l)) return false;
      if (skip !== 'ty' && !has(r, 'type', st.ty)) return false;
      if (st.y0 && r.year < st.y0) return false;
      if (st.y1 && r.year > st.y1) return false;
      return true;
    };
    const counts = (key, field) => { const m = {}; items.filter((r) => match(r, key)).forEach((r) => [].concat(r[field] || []).forEach((x) => { m[x] = (m[x] || 0) + 1; })); return m; };
    // группа флажков: сначала выбранные, затем по числу работ; длинные списки свёрнуты до 6
    const group = (key, field, legend, label, valid) => {
      const c = counts(key, field), sel = st[key];
      const keys = Object.keys(c).filter(valid).sort((a, b) => (sel.has(b) - sel.has(a)) || c[b] - c[a] || String(label(a)).localeCompare(label(b)));
      sel.forEach((k) => { if (!keys.includes(k)) keys.unshift(k); });
      if (!keys.length) return '';
      const lim = more.has(key) ? keys.length : 6;
      return `<fieldset><legend>${legend}</legend>${keys.slice(0, lim).map((k) => `<label class="ck"><input type="checkbox" data-f="${key}" value="${esc(k)}"${sel.has(k) ? ' checked' : ''}><span>${esc(label(k))}</span><small>${c[k] || 0}</small></label>`).join('')}
        ${keys.length > lim ? `<button type="button" class="more" data-more="${key}">${T('ещё', 'more')} ${keys.length - lim}</button>` : more.has(key) && keys.length > 6 ? `<button type="button" class="more" data-more="${key}">${T('свернуть', 'less')}</button>` : ''}</fieldset>`;
    };
    const url = () => {
      const p = new URLSearchParams();
      if (st.q) p.set('q', st.q);
      for (const k of ['t', 'g', 'p', 'w', 'l', 'ty']) if (st[k].size) p.set(k, [...st[k]].join(','));
      if (st.y0) p.set('y0', st.y0); if (st.y1) p.set('y1', st.y1); if (st.sort !== 'year') p.set('sort', st.sort); if (st.shared.length) p.set('sel', st.shared.join(','));
      const h = '#studies' + (p.toString() ? '?' + p.toString().replace(/%2C/g, ',') : '');
      if (location.hash !== h) history.replaceState(history.state, '', h);
    };
    const sorter = {year: (a, b) => (b.year || 0) - (a.year || 0) || (b.date || '').localeCompare(a.date || ''), added: (a, b) => (b.added || '').localeCompare(a.added || '') || (b.year || 0) - (a.year || 0),
      author: (a, b) => sortKey(a).localeCompare(sortKey(b))};

    const row = (r) => { const [t1, t2] = mainTitle(r), on = SEL.includes(r.doi), op = open.has(r.doi), abs = r.abstracts || [], oa = safeUrl(r.oa_url), au = auth(r, T);
      const lang = r.lang ? (LNG[r.lang] || [r.lang, r.lang])[EN ? 1 : 0] : '';
      return `<li class="st-it${on ? ' on' : ''}"><input type="checkbox" data-pick="${esc(r.doi)}"${on ? ' checked' : ''} aria-label="${T('Отметить', 'Select')}: ${esc(t1)}">
      <button type="button" class="t" data-open="${esc(r.doi)}" aria-expanded="${op}" lang="${esc(r.lang || '')}" data-noi18n>${esc(t1)}${r.project ? `<span class="b pr">${T('статья проекта', 'project article')}</span>` : ''}${isNew(r) ? `<span class="b nw">${T('новое', 'new')}</span>` : ''}</button>
      <span class="y">${esc(r.year || '')}</span>
      <div class="m" data-noi18n>${esc([au, venue(r, EN), lang].filter(Boolean).join(' · '))}</div>
      ${op ? `<div class="st-det">${t2 ? `<p class="t2" data-noi18n>${esc(t2)}</p>` : ''}
        ${abs.length ? abs.map((a) => `<p class="ab" lang="${esc(a.l)}" data-noi18n><span class="l">${T('Аннотация', 'Abstract')} · ${esc((LNG[a.l] || [a.l, a.l])[EN ? 1 : 0])} · ${esc(a.s || '')}</span>${esc(a.t)}</p>`).join('') : `<p class="small mute">${T('Аннотации в источниках нет.', 'No abstract in the sources.')}</p>`}
        <div class="tags">${(r.groups || []).filter((g) => G[g]).length ? `<div><span>${T('Народы', 'Peoples')}:</span> ${(r.groups || []).filter((g) => G[g]).map((g) => `<a href="#people-${C.toH(g)}">${esc(gl(g))}</a>`).join(', ')}</div>` : ''}
          ${(r.places || []).filter((p) => P[p]).length ? `<div><span>${T('Места', 'Places')}:</span> ${(r.places || []).filter((p) => P[p]).map((p) => `<a href="#atlas?pl=${esc(p)}">${esc(pl(p))}</a>`).join(', ')}</div>` : ''}
          ${(r.works || []).filter((w) => W[w]).length ? `<div><span>${T('Книги корпуса', 'Corpus books')}:</span> ${(r.works || []).filter((w) => W[w]).map((w) => `<a href="#book-${C.toH(w)}">${esc(wl(w))}</a>`).join(', ')}</div>` : ''}</div>
        ${(r.versions || []).length ? `<p class="small mute">${T('Другая публикация той же работы', 'Another publication of the same work')}: ${r.versions.map((v) => `${esc(v.venue || '')}${v.year ? ', ' + esc(v.year) : ''}, <a href="https://doi.org/${esc(v.doi)}" rel="noopener">doi:${esc(v.doi)}</a>`).join('; ')}</p>` : ''}
        <div class="ln"><a href="https://doi.org/${esc(r.doi)}" rel="noopener">${T('Открыть публикацию', 'Open the publication')} (DOI)</a>${oa ? `<a href="${esc(oa)}" rel="noopener">${T('Полный текст в открытом доступе', 'Open-access full text')}</a>` : ''}<button type="button" data-cite="${esc(r.doi)}">${T('Копировать ссылку', 'Copy citation')} (${esc(STYLE_NAMES[sty].split(' ')[0])})</button></div>
      </div>` : ''}</li>`; };

    const selItems = () => SEL.map((d) => byDoi[d]).filter(Boolean).sort((a, b) => sortKey(a).localeCompare(sortKey(b), EN ? 'en' : 'ru'));
    const selText = () => selItems().map((r, i) => `${i + 1}. ${bare(STYLES[sty](r))}`).join('\n\n');
    const head = () => T('Подборка исследований — Iter Sibiricum', 'Research list — Iter Sibiricum');
    const selLink = () => `${C.SITE_URL}#studies?sel=${SEL.join(',')}`;
    const saveSel = () => ls(SEL_KEY, JSON.stringify(SEL));
    let msgText = '';
    function selbar() {
      const n = SEL.length;
      $('[data-selbar]').innerHTML = n ? `<div class="st-selbar" role="region" aria-label="${T('Отмеченные работы', 'Selected works')}"><b>${T('Отмечено', 'Selected')}: ${n}</b>
        <select data-sty aria-label="${T('Стиль оформления', 'Citation style')}">${Object.keys(STYLES).map((k) => `<option value="${k}"${k === sty ? ' selected' : ''}>${k === 'gost' ? T('ГОСТ', 'GOST') : k === 'apa' ? 'APA' : 'Chicago'}</option>`).join('')}</select>
        <select data-fmt aria-label="${T('Формат файла', 'File format')}"><option value="doc">Word</option><option value="txt">${T('текст', 'text')}</option><option value="ris">RIS (Zotero)</option><option value="bib">BibTeX</option></select>
        <button type="button" data-act="dl">${T('Скачать', 'Download')}</button><button type="button" data-act="mail">${T('На почту', 'E-mail')}</button><button type="button" data-act="print">${T('Печать', 'Print')}</button>
        <button type="button" class="ghost" data-act="link">${T('Ссылка на список', 'Link to the list')}</button><button type="button" class="ghost" data-act="showsel">${T('Показать отмеченные', 'Show selected')}</button><button type="button" class="ghost" data-act="clear">${T('Снять отметки', 'Clear')}</button>
        ${msgText ? `<span class="msg" aria-live="polite">${esc(msgText)}</span>` : ''}</div>` : '';
    }
    const msg = (t) => { msgText = t; selbar(); setTimeout(() => { if (msgText === t) { msgText = ''; selbar(); } }, 6000); };

    const draw = (keepPage) => {
      if (!keepPage) st.n = PAGE;
      const res = items.filter((r) => match(r)).sort(sorter[st.sort]);
      const tc = counts('t', 'topics');
      $('[data-topics]').innerHTML = Object.keys(TOP).map((k) => `<button type="button" data-topic="${k}" aria-pressed="${st.t.has(k)}">${esc(TOP[k][EN ? 1 : 0])}<small>${tc[k] || 0}</small></button>`).join('');
      const nf = st.g.size + st.p.size + st.w.size + st.l.size + st.ty.size + (st.y0 || st.y1 ? 1 : 0);
      $('[data-side]').innerHTML = group('g', 'groups', T('Народ', 'People'), gl, (k) => G[k]) + group('p', 'places', T('Место', 'Place'), pl, (k) => P[k])
        + `<fieldset><legend>${T('Годы публикации', 'Years')}</legend><div class="yrs"><select data-y0 aria-label="${T('с года', 'from year')}"><option value="0">${T('с', 'from')}</option>${yrs.map((y) => `<option value="${y}"${y === st.y0 ? ' selected' : ''}>${y}</option>`).join('')}</select>–<select data-y1 aria-label="${T('по год', 'to year')}"><option value="0">${T('по', 'to')}</option>${yrs.map((y) => `<option value="${y}"${y === st.y1 ? ' selected' : ''}>${y}</option>`).join('')}</select></div></fieldset>`
        + group('w', 'works', T('О книге корпуса', 'On a corpus book'), wl, (k) => W[k]) + group('l', 'lang', T('Язык публикации', 'Language'), (k) => (LNG[k] || [k, k])[EN ? 1 : 0], () => true)
        + group('ty', 'type', T('Вид публикации', 'Type'), (k) => (TYP[k] || [k, k])[EN ? 1 : 0], (k) => TYP[k])
        + (nf || st.t.size || st.q ? `<button type="button" class="reset" data-act="reset">${T('Сбросить все фильтры', 'Reset all filters')}</button>` : '');
      const ft = $('[data-act="filters"]'); if (ft) ft.textContent = T('Фильтры', 'Filters') + (nf ? ` (${nf})` : '');
      const lab = (k, v) => ({t: TOP[v] ? TOP[v][EN ? 1 : 0] : v, g: gl(v), p: pl(v), w: wl(v), l: (LNG[v] || [v, v])[EN ? 1 : 0], ty: (TYP[v] || [v, v])[EN ? 1 : 0]}[k]);
      const tags = [...(st.shared.length ? [['shared', '', T(`Только список: ${st.shared.length}`, `List only: ${st.shared.length}`)]] : []), ...(st.q ? [['q', '', `«${st.q}»`]] : []),
        ...['t', 'g', 'p', 'w', 'l', 'ty'].flatMap((k) => [...st[k]].map((v) => [k, v, lab(k, v)])), ...(st.y0 || st.y1 ? [['y', '', `${st.y0 || y0d}–${st.y1 || thisYear}`]] : [])];
      $('[data-active]').innerHTML = tags.map(([k, v, t]) => `<span class="tag">${esc(t)}<button type="button" data-clr="${k}" data-v="${esc(v)}" aria-label="${T('Снять', 'Remove')}">×</button></span>`).join('')
        + (st.shared.length ? `<button type="button" data-act="adopt" style="min-height:30px;font-size:13px">${T('Отметить все из этого списка', 'Select all from this list')}</button>` : '');
      const feed = st.w.size === 1 && !st.g.size && !st.p.size ? `feed-w-${[...st.w][0]}.xml` : st.g.size === 1 && !st.w.size && !st.p.size ? `feed-g-${[...st.g][0]}.xml` : st.p.size === 1 && !st.w.size && !st.g.size ? `feed-p-${[...st.p][0]}.xml` : !st.w.size && !st.g.size && !st.p.size && st.t.size === 1 ? `feed-t-${[...st.t][0]}.xml` : '';
      $('[data-count]').innerHTML = `${T('Найдено', 'Found')} <b>${res.length}</b>${res.length && res.length <= 80 ? ` · <button type="button" data-act="pickall" style="min-height:30px;padding:0 10px;font-size:13px">${T('отметить все', 'select all')}</button>` : ''}${feed && res.length ? ` · <a href="data/research/${esc(feed)}" class="small">${T('RSS по этому отбору', 'RSS for this selection')}</a>` : ''}`;
      $('[data-list]').innerHTML = res.length ? res.slice(0, st.n).map(row).join('') + (res.length > st.n ? `<li class="st-more"><button type="button" data-act="more">${T('Показать ещё', 'Show more')} (${res.length - st.n})</button></li>` : '')
        : `<li class="st-empty">${T('Ничего не найдено. Измените запрос или снимите фильтры.', 'Nothing found. Change the query or clear the filters.')}</li>`;
      url(); selbar();
    };

    function printSel() {
      let pr = document.getElementById('stPrint'); if (!pr) { pr = document.createElement('section'); pr.id = 'stPrint'; document.body.appendChild(pr); }
      pr.innerHTML = `<h1>${esc(head())}</h1><p>${esc(STYLE_NAMES[sty])} · ${esc(new Date().toLocaleDateString(EN ? 'en-GB' : 'ru-RU'))} · ${esc(C.SITE_URL)}#studies</p><ol>${selItems().map((r) => `<li>${STYLES[sty](r)}</li>`).join('')}</ol>`;
      const root = document.documentElement; root.classList.add('st-printing');
      const done = () => { root.classList.remove('st-printing'); window.removeEventListener('afterprint', done); };
      window.addEventListener('afterprint', done); window.print();
    }
    function mailSel() {
      const rs = selItems();
      let body = `${head()}\n${STYLE_NAMES[sty]}\n${T('Ссылка на список', 'Link to the list')}: ${selLink()}\n\n`, k = 0;
      // почтовые программы обрезают mailto длиннее ~2000 знаков: считаем по закодированной длине
      for (const r of rs) { const line = `${k + 1}. ${bare(STYLES[sty](r))}\n\n`; if (encodeURIComponent(body + line).length > 1700) break; body += line; k++; }
      if (k < rs.length) body += T(`…и ещё ${rs.length - k}: полный список — по ссылке выше или в скачанном файле.`, `…and ${rs.length - k} more: the full list is at the link above or in a downloaded file.`);
      location.href = `mailto:?subject=${encodeURIComponent(head())}&body=${encodeURIComponent(body)}`;
      msg(T('Открывается почтовая программа с готовым письмом — впишите адрес. Если не открылась, скачайте файл.', 'Your e-mail program opens with the message ready: add the address. If it does not open, download the file.'));
    }

    // ---------- события: только внутри корня раздела ----------
    let qT;
    R.addEventListener('input', (e) => { if (e.target.matches('[data-q]')) { clearTimeout(qT); qT = setTimeout(() => { st.q = e.target.value; draw(); }, 160); } });
    R.addEventListener('change', (e) => {
      const t = e.target;
      if (t.matches('[data-f]')) { const s = st[t.dataset.f]; if (t.checked) s.add(t.value); else s.delete(t.value); draw(); return; }
      if (t.matches('[data-pick]')) { const d = t.dataset.pick; SEL = t.checked ? [...new Set([...SEL, d])] : SEL.filter((x) => x !== d); saveSel(); t.closest('.st-it').classList.toggle('on', t.checked); selbar(); return; }
      if (t.matches('[data-y0]')) { st.y0 = +t.value; draw(); } else if (t.matches('[data-y1]')) { st.y1 = +t.value; draw(); } else if (t.matches('[data-sort]')) { st.sort = t.value; draw(); }
      else if (t.matches('[data-sty]')) { sty = t.value; ls(STY_KEY, sty); draw(true); }
    });
    R.addEventListener('click', (e) => {
      const b = e.target.closest('button, a'); if (!b || !R.contains(b)) return;
      const d = b.dataset;
      if (d.topic) { if (st.t.has(d.topic)) st.t.delete(d.topic); else st.t.add(d.topic); draw(); return; }
      if (d.open) { if (open.has(d.open)) open.delete(d.open); else open.add(d.open); draw(true); const el = R.querySelector(`[data-open="${CSS.escape(d.open)}"]`); if (el) el.focus(); return; }
      if (d.more) { if (more.has(d.more)) more.delete(d.more); else more.add(d.more); draw(true); return; }
      if (d.clr) { const k = d.clr; if (k === 'y') { st.y0 = 0; st.y1 = 0; } else if (k === 'shared') st.shared = []; else if (k === 'q') { st.q = ''; $('[data-q]').value = ''; } else st[k].delete(d.v); draw(); return; }
      if (d.cite) { const r = byDoi[d.cite], old = b.textContent; copyText(bare(STYLES[sty](r))).then(() => { b.textContent = T('Скопировано', 'Copied'); }, () => { b.textContent = T('Не удалось', 'Failed'); }); setTimeout(() => { b.textContent = old; }, 2000); return; }
      switch (d.act) {
        case 'filters': { const s = $('[data-side]'), c = s.hasAttribute('data-closed'); if (c) s.removeAttribute('data-closed'); else s.setAttribute('data-closed', ''); b.setAttribute('aria-expanded', String(c)); return; }
        case 'new': Object.assign(st, {sort: 'added'}); $('[data-sort]').value = 'added'; draw(); return;
        case 'more': st.n += PAGE; draw(true); return;
        case 'reset': Object.assign(st, {q: '', y0: 0, y1: 0, shared: []}); ['t', 'g', 'p', 'w', 'l', 'ty'].forEach((k) => st[k].clear()); $('[data-q]').value = ''; draw(); return;
        case 'adopt': SEL = [...new Set([...SEL, ...st.shared])]; saveSel(); draw(true); return;
        case 'pickall': items.filter((r) => match(r)).forEach((r) => { if (!SEL.includes(r.doi)) SEL.push(r.doi); }); saveSel(); draw(true); return;
        case 'showsel': st.shared = [...SEL]; draw(); return;
        case 'print': printSel(); return;
        case 'mail': mailSel(); return;
        case 'link': copyText(selLink()).then(() => msg(T('Ссылка скопирована: по ней коллега откроет этот список.', 'Link copied: a colleague can open this list.')), () => msg(selLink())); return;
        case 'clear': SEL = []; saveSel(); draw(true); return;
        case 'dl': {
          const f = $('[data-fmt]').value, rs = selItems(), base = `iter-sibiricum-${sty}`;
          if (f === 'txt') download(base + '.txt', `${head()}\n${STYLE_NAMES[sty]}\n\n${selText()}\n`, 'text/plain;charset=utf-8');
          else if (f === 'doc') download(base + '.doc', `<html><head><meta charset="utf-8"><title>${esc(head())}</title></head><body style="font-family:'Times New Roman',serif;font-size:14pt;line-height:1.5"><p><b>${esc(head())}</b><br>${esc(STYLE_NAMES[sty])}</p><ol>${rs.map((r) => `<li>${STYLES[sty](r)}</li>`).join('')}</ol></body></html>`, 'application/msword');
          else if (f === 'ris') download('iter-sibiricum.ris', rs.map(ris).join('\r\n\r\n') + '\r\n', 'application/x-research-info-systems');
          else download('iter-sibiricum.bib', bibAll(rs) + '\n', 'application/x-bibtex');
          msg(T('Файл сохранён в папку загрузок.', 'Saved to your downloads.'));
          break;
        }
        default:
      }
    });
    draw(true);
    if (byDoi[qd0]) { const el = R.querySelector('.st-it'); if (el) el.scrollIntoView({block: 'center'}); }
  }

  // ================= блок на странице народа и в панели места: только статьи проекта =================
  // Общая научная литература к страницам не привязывается (решение руководителя 03.12.2026): она живёт в разделе #studies.
  async function block(el, C, sel) {
    if (!el) return;
    addCss();
    const marker = el.firstElementChild;  // если за время загрузки панель перерисована — блок не нужен
    const {esc, EN} = C, T = (ru, en) => (EN ? en : ru);
    const D = await load();
    if (!el.isConnected || (marker && !el.contains(marker))) return;
    el.querySelectorAll(':scope > .st-blk').forEach((x) => x.remove());
    const rs = (D.items || []).filter((r) => r.project && (sel.work ? (r.works || []).includes(sel.work) : sel.place ? (r.places || []).includes(sel.place) : (r.groups || []).includes(sel.group)));
    if (!rs.length) return;
    rs.sort((a, b) => (b.year || 0) - (a.year || 0));
    const s = document.createElement(sel.place ? 'div' : 'section'); s.className = 'st-blk';
    const H = sel.place ? 'h4' : 'h2', n = sel.place ? 4 : 5;
    s.innerHTML = `<${H}>${T('Статьи проекта', 'Project articles')} <span class="mute small">${rs.length}</span></${H}>
      <ul>${rs.slice(0, n).map((r) => `<li><a class="tt" href="https://doi.org/${esc(r.doi)}" rel="noopener" lang="${esc(r.lang || '')}" data-noi18n>${esc(mainTitle(r)[0])}</a><div class="small mute" data-noi18n>${esc(auth(r, T))} · ${esc(r.venue || r.book || '')}, ${esc(r.year || '')}</div></li>`).join('')}</ul>
      <p class="small"><a href="#publications">${T('Все публикации проекта', 'All project publications')} →</a></p>`;
    el.insertBefore(s, el.querySelector(':scope > .bk-rep') || el.querySelector(':scope > p.small:last-of-type') || null);
  }
  return {page, block, STYLES, parseName, skel};
})();
