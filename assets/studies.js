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
.st-root .lede{max-width:72ch}
.st-meta{display:flex;flex-wrap:wrap;gap:8px 16px;align-items:center;font-size:14.5px;color:var(--mute)}
.st-ov{margin-top:20px}.st-ov>summary{cursor:pointer;font-size:15px;color:var(--acc2);min-height:42px;display:flex;align-items:center}
.st-top{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);gap:clamp(20px,3vw,44px);margin-top:8px}
.st-box{border-top:2px solid var(--ink);padding-top:12px}.st-box h2{font-size:clamp(21px,2.1vw,27px)}
.st-new{list-style:none;padding:0;margin:0}.st-new li{margin:0 0 12px}.st-new a{color:var(--ink);text-decoration:none;font-family:var(--serif);font-size:17px;line-height:1.35}.st-new a:hover{color:var(--acc)}
.st-rows{display:grid;gap:3px}.st-row{display:grid;grid-template-columns:3.3em minmax(0,1fr) 2.4em;gap:10px;align-items:center;font-size:14px;min-height:30px;padding:0 6px;border-radius:6px;border:0;background:none;color:var(--ink);cursor:pointer;text-align:left;width:100%}
.st-row:hover,.st-row.on{background:var(--bg2)}.st-row.on b{color:var(--acc)}
.st-tr{height:14px;background:var(--bg2);border-radius:3px;overflow:hidden}.st-fl{display:block;height:100%;background:var(--acc2)}.st-fl.part{background:repeating-linear-gradient(45deg,var(--acc2) 0 6px,color-mix(in srgb,var(--acc2) 55%,transparent) 6px 12px)}
.st-row b{text-align:right;font-weight:500;font-variant-numeric:tabular-nums}
.st-root .chips button small{opacity:.65;margin-left:5px}
.st-bar{display:grid;grid-template-columns:minmax(0,1fr) auto auto;gap:10px;align-items:end;margin:16px 0 6px}
.st-bar input[type=search]{min-height:46px;font:16px var(--sans);padding:0 14px;border:1px solid var(--line);border-radius:var(--r);background:var(--paper);color:var(--ink);width:100%}
.st-bar label{display:grid;gap:3px;font-size:13px;color:var(--mute)}.st-bar select{min-height:46px;font:15px var(--sans)}
.st-fx{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:10px 26px;margin:8px 0}
.st-f p{margin:0 0 5px;font-size:13.5px;color:var(--mute)}.st-f .chips button{min-height:34px;padding:4px 12px;font-size:13.5px}
.st-act{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:10px 0 4px}.st-act .tag{display:inline-flex;align-items:center;gap:4px;padding:3px 4px 3px 12px;border-radius:999px;background:var(--ink);color:var(--bg);font-size:13.5px}
.st-act .tag button{min-height:30px;min-width:30px;padding:0;border:0;border-radius:999px;background:transparent;color:var(--bg);font-size:17px;line-height:1}
.st-it{display:grid;grid-template-columns:4.4em minmax(0,1fr);gap:16px;padding:18px 0;border-top:1px solid var(--line)}
.st-it.hl{background:color-mix(in srgb,var(--acc2) 8%,transparent);padding-inline:10px;border-radius:8px}
.st-y{font-family:var(--serif);font-size:20px;color:var(--mute)}
.st-t{font-family:var(--serif);font-size:18.5px;line-height:1.32;margin:0 0 4px;font-weight:450}.st-t a{color:var(--ink);text-decoration:none}.st-t a:hover{color:var(--acc);text-decoration:underline}
.st-t2{font-size:14.5px;color:var(--mute);margin:0 0 6px}
.st-au{font-size:15px}.st-so{font-size:14px;color:var(--mute)}
.st-tags{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.st-tags a,.st-tags span{font-size:13px;padding:3px 10px;border-radius:999px;background:var(--bg2);text-decoration:none;min-height:28px;display:inline-flex;align-items:center}
.st-tags .w{background:transparent;border:1px solid var(--acc);color:var(--acc)}.st-tags .pr{background:var(--ink);color:var(--bg)}
.st-ab{margin-top:8px}.st-ab summary{cursor:pointer;font-size:14px;color:var(--acc2);min-height:36px;display:flex;align-items:center}
.st-ab p{font-size:15px;line-height:1.55;margin:6px 0 10px;max-width:80ch}.st-ab .l{font-size:12.5px;color:var(--mute);display:block}
.st-ln{display:flex;flex-wrap:wrap;gap:6px 14px;margin-top:8px;font-size:14px;align-items:center}.st-ln a{min-height:34px;display:inline-flex;align-items:center}
.st-ln button{min-height:36px;padding:2px 14px;font-size:13.5px;border-radius:999px}
.st-ln button.st-pick{border:1px solid var(--acc2);color:var(--acc2);background:transparent;font-weight:500}.st-ln button.st-pick[aria-pressed=true],.st-ln button.st-pick[aria-pressed=true]:hover{background:var(--ink);color:var(--bg);border-color:var(--ink)}
.st-ver{font-size:13.5px;color:var(--mute);margin-top:6px}
.st-more{margin:18px 0}
.st-dock{position:fixed;left:50%;transform:translateX(-50%);bottom:max(14px,env(safe-area-inset-bottom));z-index:40;display:flex;gap:12px;align-items:center;padding:7px 7px 7px 18px;border-radius:999px;background:var(--ink);color:var(--bg);box-shadow:0 8px 28px rgba(0,0,0,.25);max-width:calc(100vw - 24px)}
.st-dock button{min-height:42px;border-radius:999px;background:var(--bg);color:var(--ink);border:0;padding:0 18px;font-weight:500}
.st-root.has-dock{padding-bottom:90px}
dialog.st-dlg{width:min(900px,96vw);max-height:90vh;border:1px solid var(--line);border-radius:12px;padding:0;background:var(--paper,var(--bg));color:var(--ink)}
dialog.st-dlg::backdrop{background:rgba(10,15,25,.45)}
.st-dlg .hd{position:sticky;top:0;background:var(--paper,var(--bg));display:flex;justify-content:space-between;align-items:center;gap:10px;padding:12px 18px;border-bottom:1px solid var(--line);z-index:1}
.st-dlg .hd h2{margin:0;font-size:22px}.st-dlg .hd button{min-width:44px;min-height:44px}.st-dlg .bd{padding:6px 18px 18px}
.st-dlg ol{padding-left:1.5em;margin:8px 0 14px}.st-dlg li{margin:0 0 9px;font-size:15px;line-height:1.5}
.st-dlg li button{min-height:28px;padding:0 9px;font-size:12.5px;margin-left:6px}
.st-dlg .grp{display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:12px 0;border-top:1px solid var(--line)}
.st-dlg .grp b{font-size:14px;min-width:7.5em}
.st-dlg input[type=email]{min-height:44px;font:16px var(--sans);padding:0 12px;border:1px solid var(--line);border-radius:var(--r);background:var(--bg);color:var(--ink);flex:1 1 220px}
.st-dlg select{min-height:44px;font:15px var(--sans)}
.st-dlg .sty{display:flex;flex-wrap:wrap;gap:4px 16px;align-items:center;margin:4px 0}.st-dlg .sty label{font-size:15px;min-height:40px;display:inline-flex;align-items:center;gap:6px}
.st-blk{margin-top:30px}.st-blk ul{list-style:none;padding:0;margin:0}.st-blk li{padding:10px 0;border-top:1px solid var(--line)}.st-blk li a.tt{font-family:var(--serif);font-size:16.5px;color:var(--ink);text-decoration:none}.st-blk li a.tt:hover{color:var(--acc)}
#stPrint{display:none}
@media print{html.st-printing body>*:not(#stPrint){display:none!important}html.st-printing #stPrint{display:block;font:12pt/1.5 'Times New Roman',Georgia,serif;color:#000}#stPrint h1{font-size:15pt;margin:0 0 4pt}#stPrint ol{padding-left:1.6em}#stPrint li{margin:0 0 6pt}}
@media(max-width:820px){.st-top{grid-template-columns:minmax(0,1fr)}.st-bar{grid-template-columns:1fr 1fr}.st-bar label.q{grid-column:1/-1}}
@media(max-width:600px){.st-it{grid-template-columns:minmax(0,1fr);gap:2px}.st-y{font-size:16px}.st-dock{left:12px;right:12px;transform:none;justify-content:space-between}}`;
  const addCss = () => { if (!document.getElementById('st-css')) { const s = document.createElement('style'); s.id = 'st-css'; s.textContent = css; document.head.appendChild(s); } };
  const auth = (r, T) => (r.authors && r.authors.length ? r.authors.slice(0, 6).join(', ') + (r.authors.length > 6 ? T(' и др.', ' et al.') : '') : T('Авторы не указаны в источнике', 'Authors not given in the source'));
  const venue = (r, EN) => [r.type === 'book-chapter' || r.type === 'proceedings' ? (r.book ? (EN ? 'in: ' : 'в кн.: ') + r.book : r.venue) : r.type === 'book' ? [r.pubplace, r.publisher].filter(Boolean).join(': ') || r.venue : r.venue,
    r.vol ? (EN ? 'vol. ' : 'т. ') + r.vol : '', r.issue ? '№ ' + r.issue : '', r.pages ? (EN ? 'pp. ' : 'с. ') + r.pages : ''].filter(Boolean).join(', ');

  // ================= страница раздела =================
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
    const st = {q: params.get('q') || '', t: new Set(csv('t', (x) => TOP[x])), ty: new Set(csv('ty', (x) => TYP[x])), l: new Set(csv('l', (x) => /^[a-z]{2}$/.test(x))),
      w: W[params.get('w')] ? params.get('w') : '', g: G[params.get('g')] ? params.get('g') : '', p: P[params.get('p')] ? params.get('p') : '',
      y0: +params.get('y0') || 0, y1: +params.get('y1') || 0, sort: SORTS[params.get('sort')] ? params.get('sort') : 'year', shared: csv('sel', (d) => byDoi[d]), n: PAGE};
    // поисковый «скелет» работы: заглавия, авторы, журнал, книга, DOI, аннотации, народы, места, книги корпуса, темы — в любой письменности
    const hay = new Map(items.map((r) => [r.doi, ' ' + skel([r.title, r.title_alt, (r.authors || []).join(' '), r.venue, r.book, r.publisher, r.doi, (r.abstracts || []).map((a) => a.t).join(' '),
      (r.groups || []).map((g) => (G[g] ? `${G[g].name} ${G[g].name_en}` : g)).join(' '), (r.places || []).map((p) => (P[p] ? `${P[p].name} ${nm(P[p].name)}` : p)).join(' '),
      (r.works || []).map((w) => (W[w] ? `${W[w].label} ${W[w].author || ''} ${W[w].title || ''}` : w)).join(' '), (r.topics || []).map((t) => (TOP[t] ? TOP[t].join(' ') : t)).join(' ')].join(' '))]));
    const cnt = (arr) => arr.reduce((m, x) => (m[x] = (m[x] || 0) + 1, m), {});
    const yrs = []; for (let y = y0d; y <= thisYear; y++) yrs.push(y);
    const ymax = Math.max(1, ...yrs.map((y) => items.filter((r) => r.year === y).length));
    const addedDates = [...new Set(items.map((r) => r.added))].sort(), lastAdded = addedDates[addedDates.length - 1] || '';
    const freshOk = addedDates.length > 1 && lastAdded && (Date.now() - new Date(lastAdded + 'T12:00:00')) / 864e5 < 60;
    const fresh = freshOk ? items.filter((r) => r.added === lastAdded).slice(0, 8) : [];
    const latest = (fresh.length ? fresh : [...items].sort((a, b) => (b.date || String(b.year)).localeCompare(a.date || String(a.year)))).slice(0, 6);
    const dfmt = (d) => new Date(d + 'T12:00:00').toLocaleDateString(EN ? 'en-GB' : 'ru-RU', {day: 'numeric', month: 'long', year: 'numeric'});
    const chipList = (counts, label, attr, n) => Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, n)
      .map(([x, c]) => `<button type="button" ${attr}="${esc(x)}">${esc(label(x))}<small>${c}</small></button>`).join('') || `<span class="small mute">${T('Пока нет', 'None yet')}</span>`;

    V.innerHTML = `<section class="band st-root"><div class="wrap">
      ${C.crumbs([[T('О ресурсе', 'About'), '#about'], [T('Исследования по теме', 'Research on the topic')]], 'studies')}
      <h1>${T('Исследования по теме', 'Research on the topic')}</h1>
      <p class="lede">${T('Научные работы с 2021 г. о том, как путешественники, ссыльные, миссионеры и экспедиции видели Сибирь и её народы. Библиография пополняется автоматически раз в неделю и связана с книгами корпуса, народами и местами атласа.', 'Scholarship since 2021 on how travellers, exiles, missionaries and expeditions saw Siberia and its peoples. The bibliography is updated automatically every week and linked to the books of the corpus, peoples and atlas places.')}</p>
      <div class="st-meta">${M.updated ? `<span>${T('Обновлено', 'Updated')} ${esc(dfmt(M.updated))}</span>` : ''}<span>${fmt(items.length)} ${T('работ', 'works')}</span>
        <a href="#stCat" data-jump="1">${T('К каталогу ↓', 'To the catalogue ↓')}</a><a href="data/research/feed.xml">RSS</a><button type="button" data-act="rsshelp" aria-expanded="false">${T('Как подписаться', 'How to subscribe')}</button></div>
      <div data-rsshelp hidden class="small" style="margin-top:10px;max-width:72ch">${T('Скопируйте адрес ленты в программу для чтения RSS (Feedly, Inoreader, Thunderbird). Все новые работы:', 'Paste a feed address into any RSS reader (Feedly, Inoreader, Thunderbird). All new works:')} <code>${esc(C.SITE_URL)}data/research/feed.xml</code>. ${T('Для книги, народа, места или одной темы есть своя лента — ссылка «RSS по этому отбору» появляется над списком.', 'A book, people, place or single topic has its own feed: the “RSS for this selection” link appears above the list.')}</div>
      ${items.length ? `<details class="st-ov" data-ov><summary>${T('Обзор: новое, годы, народы, места, книги корпуса', 'Overview: new, years, peoples, places, books of the corpus')}</summary><div class="st-top">
        <section class="st-box"><h2>${fresh.length ? T('Новое', 'New') + ` <span class="mute small">${esc(dfmt(lastAdded))}</span>` : T('Последние публикации', 'Latest publications')}</h2>
          <ul class="st-new">${latest.map((r) => `<li><a href="#studies?q=${encodeURIComponent(r.doi)}" lang="${esc(r.lang || '')}" data-noi18n>${esc(mainTitle(r)[0])}</a><div class="small mute" data-noi18n>${esc(auth(r, T))} · ${esc(r.venue || r.book || '')}, ${esc(r.year)}</div></li>`).join('')}</ul></section>
        <div style="display:grid;gap:24px;align-content:start">
          <section class="st-box"><h2>${T('Работы по годам', 'Works by year')}</h2><div class="st-rows">${yrs.map((y) => { const n = items.filter((r) => r.year === y).length; return `<button type="button" class="st-row" data-year="${y}" aria-pressed="false"><span>${y}</span><span class="st-tr"><span class="st-fl${y === thisYear ? ' part' : ''}" style="width:${(n / ymax) * 100}%"></span></span><b>${n}</b></button>`; }).join('')}</div>
            <p class="small mute" style="margin-top:6px">${T('Нажмите на год, чтобы отобрать работы. Текущий год не завершён.', 'Click a year to filter. The current year is incomplete.')}</p></section>
          <section class="st-box"><h2>${T('Народы', 'Peoples')}</h2><div class="chips">${chipList(cnt(items.flatMap((r) => (r.groups || []).filter((g) => G[g]))), gl, 'data-g', 16)}</div></section>
          <section class="st-box"><h2>${T('Места', 'Places')}</h2><div class="chips">${chipList(cnt(items.flatMap((r) => (r.places || []).filter((p) => P[p]))), pl, 'data-p', 16)}</div></section>
          <section class="st-box"><h2>${T('О книгах корпуса', 'Books of the corpus')}</h2><div class="chips">${chipList(cnt(items.flatMap((r) => (r.works || []).filter((w) => W[w]))), wl, 'data-w', 30)}</div></section>
        </div></div></details>
      <section style="margin-top:clamp(26px,3.5vw,46px)"><h2 id="stCat" tabindex="-1">${T('Каталог исследований', 'Catalogue of research')}</h2>
        <div class="st-bar"><label class="q">${T('Поиск: автор, заглавие, журнал, DOI, народ, место — на любом языке', 'Search: author, title, journal, DOI, people, place — any language')}<input type="search" data-q value="${esc(st.q)}" autocomplete="off"></label>
          <label>${T('Годы', 'Years')}<span style="display:flex;gap:6px"><select data-y0 aria-label="${T('с года', 'from year')}"><option value="0">${T('с', 'from')}</option>${yrs.map((y) => `<option value="${y}">${y}</option>`).join('')}</select><select data-y1 aria-label="${T('по год', 'to year')}"><option value="0">${T('по', 'to')}</option>${yrs.map((y) => `<option value="${y}">${y}</option>`).join('')}</select></span></label>
          <label>${T('Порядок', 'Order')}<select data-sort>${Object.entries(SORTS).map(([k, v]) => `<option value="${k}"${k === st.sort ? ' selected' : ''}>${v[EN ? 1 : 0]}</option>`).join('')}</select></label></div>
        <div class="st-fx" data-fx></div><div class="st-act" data-active></div>
        <p class="small mute" data-count aria-live="polite"></p><div data-list></div></section>` : `<p class="mute" style="margin-top:24px">${T('Первый автоматический сбор ещё не завершён.', 'The first automatic harvest has not finished yet.')}</p>`}
      <p class="small mute" style="margin-top:34px;max-width:80ch">${T('Как собирается раздел. Раз в неделю скрипт опрашивает OpenAlex, Semantic Scholar и Crossref и отбирает научные работы с 2021 г. по названию и аннотации; первичная база просмотрена вручную, новые работы проходят правила и фильтр, обученный на этом просмотре. Связи с книгами, народами и местами определяются автоматически. Аннотации и выходные данные — из указанных источников. Возможны пропуски и ошибки — сообщите о них, пожалуйста:', 'How it is compiled. Every week a script queries OpenAlex, Semantic Scholar and Crossref and selects scholarship since 2021 by title and abstract; the initial base was reviewed by hand, new works pass rules and a filter trained on that review. Links to books, peoples and places are detected automatically. Abstracts and publication data come from these sources. Omissions and errors are possible; please report them:')} ${C.reportLinks(T('Исследования по теме', 'Research on the topic'), [T('Раздел «Исследования по теме»', 'Research on the topic'), C.SITE_URL + '#studies'])}</p>
    </div><div data-dockwrap></div>
    <dialog class="st-dlg" data-dlg aria-labelledby="stDlgH"></dialog></section>`;
    const R = V.querySelector('.st-root'), $ = (s) => R.querySelector(s);
    const ov = $('[data-ov]'); if (ov) ov.open = matchMedia('(min-width: 821px)').matches && !st.q && !st.shared.length;
    if (!items.length) return;

    const qDoi = () => st.q.trim().replace(/^https?:\/\/(dx\.)?doi\.org\//i, '').replace(/^doi:\s*/i, '').toLowerCase();
    const match = (r, skip) => {
      if (st.shared.length && !st.shared.includes(r.doi)) return false;
      if (st.q.trim()) { const qd = qDoi(); if (!(r.doi === qd || skel(st.q).split(' ').every((w) => hay.get(r.doi).includes(' ' + w) || (w.length > 3 && hay.get(r.doi).includes(w))))) return false; }
      if (skip !== 't' && st.t.size && !(r.topics || []).some((t) => st.t.has(t))) return false;
      if (skip !== 'ty' && st.ty.size && !st.ty.has(r.type)) return false;
      if (skip !== 'l' && st.l.size && !st.l.has(r.lang)) return false;
      if (st.w && !(r.works || []).includes(st.w)) return false;
      if (st.g && !(r.groups || []).includes(st.g)) return false;
      if (st.p && !(r.places || []).includes(st.p)) return false;
      if (st.y0 && r.year < st.y0) return false;
      if (st.y1 && r.year > st.y1) return false;
      return true;
    };
    const facet = (key, dict, field, labelOf) => {
      const base = items.filter((r) => match(r, key)), keys = dict ? Object.keys(dict) : Object.keys(cnt(items.map((r) => r[field]).filter(Boolean))).sort();
      return keys.map((k) => { const n = base.filter((r) => (Array.isArray(r[field]) ? r[field].includes(k) : r[field] === k)).length, on = st[key].has(k);
        return n || on ? `<button type="button" aria-pressed="${on}" class="${on ? 'on' : ''}" data-f="${key}" data-k="${esc(k)}">${esc(labelOf(k))}<small>${n}</small></button>` : ''; }).join('');
    };
    const url = () => {
      const p = new URLSearchParams();
      if (st.q) p.set('q', st.q); if (st.t.size) p.set('t', [...st.t].join(',')); if (st.ty.size) p.set('ty', [...st.ty].join(',')); if (st.l.size) p.set('l', [...st.l].join(','));
      if (st.w) p.set('w', st.w); if (st.g) p.set('g', st.g); if (st.p) p.set('p', st.p); if (st.y0) p.set('y0', st.y0); if (st.y1) p.set('y1', st.y1);
      if (st.sort !== 'year') p.set('sort', st.sort); if (st.shared.length) p.set('sel', st.shared.join(','));
      const h = '#studies' + (p.toString() ? '?' + p.toString().replace(/%2C/g, ',') : '');
      if (location.hash !== h) history.replaceState(history.state, '', h);
    };
    const sorter = {year: (a, b) => (b.year || 0) - (a.year || 0) || (b.date || '').localeCompare(a.date || ''), added: (a, b) => (b.added || '').localeCompare(a.added || '') || (b.year || 0) - (a.year || 0),
      author: (a, b) => sortKey(a).localeCompare(sortKey(b))};

    const card = (r) => { const [t1, t2] = mainTitle(r), abs = r.abstracts || [], on = SEL.includes(r.doi), oa = safeUrl(r.oa_url);
      return `<article class="st-it${qDoi() === r.doi ? ' hl' : ''}"><div class="st-y">${esc(r.year || '')}</div><div>
      <h3 class="st-t" lang="${esc(r.lang || '')}" data-noi18n><a href="https://doi.org/${esc(r.doi)}" rel="noopener">${esc(t1)}</a></h3>${t2 ? `<p class="st-t2" data-noi18n>${esc(t2)}</p>` : ''}
      <div class="st-au" data-noi18n>${esc(auth(r, T))}</div>
      <div class="st-so" data-noi18n>${esc((TYP[r.type] || ['', ''])[EN ? 1 : 0])}${TYP[r.type] ? ' · ' : ''}${esc(venue(r, EN))}${r.lang ? ' · ' + esc((LNG[r.lang] || [r.lang, r.lang])[EN ? 1 : 0]) : ''}</div>
      <div class="st-tags">${r.project ? `<span class="pr">${T('Статья проекта', 'Project article')}</span>` : ''}${(r.works || []).filter((w) => W[w]).map((w) => `<a class="w" href="#book-${C.toH(w)}">${T('В корпусе', 'In the corpus')}: ${esc(wl(w))}</a>`).join('')}${(r.groups || []).filter((g) => G[g]).map((g) => `<a href="#people-${C.toH(g)}">${esc(gl(g))}</a>`).join('')}${(r.places || []).filter((p) => P[p]).map((p) => `<a href="#atlas?pl=${esc(p)}">${esc(pl(p))}</a>`).join('')}${(r.topics || []).map((t) => `<span>${esc((TOP[t] || [t, t])[EN ? 1 : 0])}</span>`).join('')}</div>
      ${abs.length ? `<details class="st-ab"${qDoi() === r.doi ? ' open' : ''}><summary>${T('Аннотация', 'Abstract')}${abs.length > 1 ? ` (${abs.map((a) => esc(a.l)).join(', ')})` : ''}</summary>${abs.map((a) => `<p lang="${esc(a.l)}" data-noi18n><span class="l">${esc((LNG[a.l] || [a.l, a.l])[EN ? 1 : 0])} · ${T('источник', 'source')}: ${esc(a.s || '')}</span>${esc(a.t)}</p>`).join('')}</details>` : ''}
      ${(r.versions || []).length ? `<div class="st-ver">${T('Другая публикация той же работы', 'Another publication of the same work')}: ${r.versions.map((v) => `${esc(v.venue || '')}${v.year ? ', ' + esc(v.year) : ''}, <a href="https://doi.org/${esc(v.doi)}" rel="noopener">doi:${esc(v.doi)}</a>`).join('; ')}</div>` : ''}
      <div class="st-ln"><button type="button" class="st-pick" data-pick="${esc(r.doi)}" aria-pressed="${on}">${on ? T('В подборке ✓', 'In your list ✓') : T('+ В подборку', '+ Add to list')}</button><button type="button" data-cite="${esc(r.doi)}">${T('Цитировать', 'Cite')}</button><a href="https://doi.org/${esc(r.doi)}" rel="noopener" data-noi18n>doi:${esc(r.doi)}</a>${oa ? `<a href="${esc(oa)}" rel="noopener">${T('Открытый доступ', 'Open access')}</a>` : ''}</div>
    </div></article>`; };

    const draw = (keepPage) => {
      if (!keepPage) st.n = PAGE;
      const res = items.filter((r) => match(r)).sort(sorter[st.sort]);
      $('[data-fx]').innerHTML = `<div class="st-f"><p>${T('Тема', 'Topic')}</p><div class="chips">${facet('t', TOP, 'topics', (k) => TOP[k][EN ? 1 : 0])}</div></div>
        <div class="st-f"><p>${T('Вид публикации', 'Type')}</p><div class="chips">${facet('ty', TYP, 'type', (k) => TYP[k][EN ? 1 : 0])}</div></div>
        <div class="st-f"><p>${T('Язык публикации', 'Language')}</p><div class="chips">${facet('l', null, 'lang', (k) => (LNG[k] || [k, k])[EN ? 1 : 0])}</div></div>`;
      const tags = [st.shared.length && ['shared', T(`Подборка по ссылке: ${st.shared.length}`, `Shared list: ${st.shared.length}`)], st.w && ['w', T('Книга', 'Book') + ': ' + wl(st.w)], st.g && ['g', T('Народ', 'People') + ': ' + gl(st.g)],
        st.p && ['p', T('Место', 'Place') + ': ' + pl(st.p)], (st.y0 || st.y1) && ['y', T('Годы', 'Years') + ': ' + (st.y0 || y0d) + '–' + (st.y1 || thisYear)], st.q && ['q', T('Поиск', 'Search') + ': «' + st.q + '»']].filter(Boolean);
      const any = tags.length || st.t.size || st.ty.size || st.l.size;
      $('[data-active]').innerHTML = tags.map(([k, t]) => `<span class="tag">${esc(t)}<button type="button" data-clr="${k}" aria-label="${T('Снять', 'Remove')}">×</button></span>`).join('')
        + (st.shared.length ? `<button type="button" data-act="adopt">${T('Добавить эти работы в мою подборку', 'Add these to my list')}</button>` : '') + (any ? `<button type="button" data-act="reset">${T('Сбросить всё', 'Reset all')}</button>` : '');
      const feed = st.w && !st.g && !st.p ? `feed-w-${st.w}.xml` : st.g && !st.w && !st.p ? `feed-g-${st.g}.xml` : st.p && !st.w && !st.g ? `feed-p-${st.p}.xml` : !st.w && !st.g && !st.p && st.t.size === 1 ? `feed-t-${[...st.t][0]}.xml` : '';
      $('[data-count]').innerHTML = `${T('Найдено', 'Found')}: <b>${res.length}</b>${feed && res.length ? ` · <a href="data/research/${esc(feed)}">${T('RSS по этому отбору', 'RSS for this selection')}</a>` : ''}${res.length && res.length <= 60 ? ` · <button type="button" data-act="pickall" style="min-height:32px;padding:0 12px;font-size:13px">${T('Все найденные — в подборку', 'Add all found to my list')}</button>` : ''}`;
      $('[data-list]').innerHTML = res.length ? res.slice(0, st.n).map(card).join('') + (res.length > st.n ? `<p class="st-more"><button type="button" data-act="more">${T('Показать ещё', 'Show more')} (${res.length - st.n})</button></p>` : '')
        : `<p class="mute" style="padding:24px 0">${T('Ничего не найдено. Измените запрос или снимите фильтры.', 'Nothing found. Change the query or clear the filters.')}</p>`;
      R.querySelectorAll('[data-year]').forEach((b) => { const y = +b.dataset.year, on = st.y0 === y && st.y1 === y; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
      $('[data-y0]').value = String(st.y0 || 0); $('[data-y1]').value = String(st.y1 || 0);
      url(); dock();
    };

    // ---------- подборка: плашка и окно ----------
    const selItems = () => SEL.map((d) => byDoi[d]).filter(Boolean).sort((a, b) => sortKey(a).localeCompare(sortKey(b), EN ? 'en' : 'ru'));
    const selText = () => selItems().map((r, i) => `${i + 1}. ${bare(STYLES[sty](r))}`).join('\n\n');
    const head = () => T('Подборка исследований — Iter Sibiricum', 'Research list — Iter Sibiricum');
    const selLink = () => `${C.SITE_URL}#studies?sel=${SEL.join(',')}`;
    const saveSel = () => ls(SEL_KEY, JSON.stringify(SEL));
    function dock() {
      const n = SEL.length; R.classList.toggle('has-dock', n > 0);
      $('[data-dockwrap]').innerHTML = n ? `<div class="st-dock" role="region" aria-label="${T('Подборка', 'Your list')}"><b>${T('Подборка', 'Your list')}: ${n}</b><button type="button" data-act="open">${T('Скачать · отправить · печать', 'Download · send · print')}</button></div>` : '';
    }
    const dlg = $('[data-dlg]');
    function drawDlg() {
      const rs = selItems();
      dlg.innerHTML = `<div class="hd"><h2 id="stDlgH">${T('Ваша подборка', 'Your list')} <span class="mute small">${rs.length}</span></h2><button type="button" data-act="close" aria-label="${T('Закрыть', 'Close')}">✕</button></div><div class="bd">
        <p class="small mute">${T('Подборка хранится только в этом браузере; регистрация не нужна. Список упорядочен по алфавиту.', 'The list is kept in this browser only; no registration needed. Sorted alphabetically.')}</p>
        <div class="sty" role="radiogroup" aria-label="${T('Стиль оформления', 'Citation style')}">${Object.keys(STYLES).map((k) => `<label><input type="radio" name="stSty" value="${k}"${sty === k ? ' checked' : ''}> ${k === 'gost' ? T('ГОСТ', 'GOST (Russian)') : k === 'apa' ? 'APA' : 'Chicago'}</label>`).join('')}<span class="small mute">${esc(STYLE_NAMES[sty])}</span></div>
        ${rs.length ? `<ol>${rs.map((r) => `<li data-noi18n>${STYLES[sty](r)} <button type="button" data-unpick="${esc(r.doi)}" aria-label="${T('Убрать из подборки', 'Remove from the list')}">${T('убрать', 'remove')}</button></li>`).join('')}</ol>` : `<p class="mute">${T('Подборка пуста.', 'The list is empty.')}</p>`}
        <div class="grp"><b>${T('Скачать', 'Download')}</b><select data-fmt aria-label="${T('Формат файла', 'File format')}"><option value="doc">Word (.doc)</option><option value="txt">${T('Текст (.txt)', 'Text (.txt)')}</option><option value="ris">RIS — Zotero, EndNote, Mendeley</option><option value="bib">BibTeX (.bib)</option></select><button type="button" data-act="dl">${T('Скачать', 'Download')}</button></div>
        <div class="grp"><b>${T('На почту', 'By e-mail')}</b><input type="email" data-mail autocomplete="email" placeholder="${T('ваш@адрес (необязательно)', 'your@address (optional)')}" aria-label="${T('Адрес', 'Address')}"><button type="button" data-act="mail">${T('Отправить', 'Send')}</button></div>
        <div class="grp"><b>${T('Ещё', 'More')}</b><button type="button" data-act="print">${T('Распечатать', 'Print')}</button><button type="button" data-act="copy">${T('Копировать список', 'Copy the list')}</button><button type="button" data-act="link">${T('Ссылка на подборку', 'Link to the list')}</button><button type="button" data-act="clear">${T('Очистить', 'Clear')}</button></div>
        <p class="small mute" data-msg aria-live="polite"></p></div>`;
    }
    const msg = (t) => { const m = dlg.querySelector('[data-msg]'); if (m) m.textContent = t; };
    const openDlg = () => { drawDlg(); if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', ''); };
    function printSel() {
      let pr = document.getElementById('stPrint'); if (!pr) { pr = document.createElement('section'); pr.id = 'stPrint'; document.body.appendChild(pr); }
      pr.innerHTML = `<h1>${esc(head())}</h1><p>${esc(STYLE_NAMES[sty])} · ${esc(new Date().toLocaleDateString(EN ? 'en-GB' : 'ru-RU'))} · ${esc(C.SITE_URL)}#studies</p><ol>${selItems().map((r) => `<li>${STYLES[sty](r)}</li>`).join('')}</ol>`;
      if (dlg.open) dlg.close();
      const root = document.documentElement; root.classList.add('st-printing');
      const done = () => { root.classList.remove('st-printing'); window.removeEventListener('afterprint', done); };
      window.addEventListener('afterprint', done); window.print();
    }
    function mailSel() {
      const to = (dlg.querySelector('[data-mail]').value || '').trim(), rs = selItems();
      let body = `${head()}\n${STYLE_NAMES[sty]}\n${T('Ссылка на подборку', 'Link to the list')}: ${selLink()}\n\n`, k = 0;
      // ограничение по закодированной длине ссылки: почтовые программы обрезают mailto длиннее ~2000 знаков
      for (const r of rs) { const line = `${k + 1}. ${bare(STYLES[sty](r))}\n\n`; if (encodeURIComponent(body + line).length > 1700) break; body += line; k++; }
      if (k < rs.length) body += T(`…и ещё ${rs.length - k}: полный список — по ссылке выше или в скачанном файле.`, `…and ${rs.length - k} more: the full list is at the link above or in a downloaded file.`);
      location.href = `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(head())}&body=${encodeURIComponent(body)}`;
      msg(T('Должна открыться ваша почтовая программа с готовым письмом. Если не открылась — скачайте файл или скопируйте список.', 'Your e-mail program should open with the message ready. If not, download the file or copy the list.'));
    }
    const setPick = (d, on) => { SEL = on ? [...new Set([...SEL, d])] : SEL.filter((x) => x !== d); saveSel();
      R.querySelectorAll('[data-pick]').forEach((b) => { if (b.dataset.pick !== d) return; b.setAttribute('aria-pressed', on); b.textContent = on ? T('В подборке ✓', 'In your list ✓') : T('+ В подборку', '+ Add to list'); }); dock(); };

    // ---------- события: только внутри корня раздела ----------
    let qT;
    R.addEventListener('input', (e) => { if (e.target.matches('[data-q]')) { clearTimeout(qT); qT = setTimeout(() => { st.q = e.target.value; draw(); }, 160); } });
    R.addEventListener('change', (e) => {
      const t = e.target;
      if (t.matches('[data-y0]')) { st.y0 = +t.value; draw(); } else if (t.matches('[data-y1]')) { st.y1 = +t.value; draw(); } else if (t.matches('[data-sort]')) { st.sort = t.value; draw(); }
      else if (t.name === 'stSty') { sty = t.value; ls(STY_KEY, sty); drawDlg(); const f = dlg.querySelector(`input[value="${sty}"]`); if (f) f.focus(); }
    });
    const toCat = () => $('#stCat').scrollIntoView({behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'});
    R.addEventListener('click', (e) => {
      const b = e.target.closest('button, a'); if (!b || !R.contains(b)) return;
      const d = b.dataset;
      if (d.jump) { e.preventDefault(); toCat(); $('#stCat').focus({preventScroll: true}); return; }
      if (d.f) { const s = st[d.f]; if (s.has(d.k)) s.delete(d.k); else s.add(d.k); draw(); return; }
      if (d.year) { const y = +d.year, on = st.y0 === y && st.y1 === y; st.y0 = on ? 0 : y; st.y1 = on ? 0 : y; draw(); toCat(); return; }
      if (d.g !== undefined) { st.g = st.g === d.g ? '' : d.g; draw(); toCat(); return; }
      if (d.p !== undefined) { st.p = st.p === d.p ? '' : d.p; draw(); toCat(); return; }
      if (d.w !== undefined) { st.w = st.w === d.w ? '' : d.w; draw(); toCat(); return; }
      if (d.clr) { const k = d.clr; if (k === 'y') { st.y0 = 0; st.y1 = 0; } else if (k === 'shared') st.shared = []; else if (k === 'q') { st.q = ''; $('[data-q]').value = ''; } else st[k] = ''; draw(); return; }
      if (d.pick) { setPick(d.pick, !SEL.includes(d.pick)); return; }
      if (d.unpick) { setPick(d.unpick, false); drawDlg(); return; }
      if (d.cite) { const r = byDoi[d.cite]; copyText(bare(STYLES[sty](r))).then(() => { b.textContent = T(`Скопировано: ${STYLE_NAMES[sty].split(' ')[0]}`, `Copied: ${STYLE_NAMES[sty].split(' ')[0]}`); }, () => { b.textContent = T('Не удалось', 'Failed'); }); setTimeout(() => { b.textContent = T('Цитировать', 'Cite'); }, 2200); return; }
      switch (d.act) {
        case 'rsshelp': { const h = $('[data-rsshelp]'); h.hidden = !h.hidden; b.setAttribute('aria-expanded', String(!h.hidden)); return; }
        case 'more': st.n += PAGE; draw(true); return;
        case 'reset': Object.assign(st, {q: '', w: '', g: '', p: '', y0: 0, y1: 0, shared: []}); st.t.clear(); st.ty.clear(); st.l.clear(); $('[data-q]').value = ''; draw(); return;
        case 'adopt': SEL = [...new Set([...SEL, ...st.shared])]; saveSel(); st.shared = []; draw(); return;
        case 'pickall': items.filter((r) => match(r)).forEach((r) => { if (!SEL.includes(r.doi)) SEL.push(r.doi); }); saveSel(); draw(true); return;
        case 'open': openDlg(); return;
        case 'close': dlg.close(); return;
        case 'print': printSel(); return;
        case 'mail': mailSel(); return;
        case 'copy': copyText(`${head()}\n${STYLE_NAMES[sty]}\n\n${selText()}`).then(() => msg(T('Список скопирован.', 'The list has been copied.')), () => msg(T('Не удалось скопировать: выделите список и скопируйте вручную.', 'Could not copy: select the list and copy it manually.'))); return;
        case 'link': copyText(selLink()).then(() => msg(T('Ссылка скопирована: по ней коллега увидит эту подборку.', 'Link copied: a colleague will see this list.')), () => msg(selLink())); return;
        case 'clear': SEL = []; saveSel(); drawDlg(); draw(true); return;
        case 'dl': {
          const f = dlg.querySelector('[data-fmt]').value, rs = selItems(), base = `iter-sibiricum-${sty}`;
          if (!rs.length) return;
          if (f === 'txt') download(base + '.txt', `${head()}\n${STYLE_NAMES[sty]}\n\n${selText()}\n`, 'text/plain;charset=utf-8');
          else if (f === 'doc') download(base + '.doc', `<html><head><meta charset="utf-8"><title>${esc(head())}</title></head><body style="font-family:'Times New Roman',serif;font-size:14pt;line-height:1.5"><p><b>${esc(head())}</b><br>${esc(STYLE_NAMES[sty])}</p><ol>${rs.map((r) => `<li>${STYLES[sty](r)}</li>`).join('')}</ol></body></html>`, 'application/msword');
          else if (f === 'ris') download('iter-sibiricum.ris', rs.map(ris).join('\r\n\r\n') + '\r\n', 'application/x-research-info-systems');
          else download('iter-sibiricum.bib', bibAll(rs) + '\n', 'application/x-bibtex');
          msg(T('Файл сохранён в папку загрузок.', 'The file has been saved to your downloads.'));
          break;
        }
        default:
      }
    });
    dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
    draw(true);
    if (st.shared.length || byDoi[qDoi()]) toCat();
  }

  // ================= блок на странице книги, народа или в панели места =================
  async function block(el, C, sel) {
    if (!el) return;
    addCss();
    const marker = el.firstElementChild;  // если за время загрузки панель перерисована — блок не нужен
    const {esc, EN} = C, T = (ru, en) => (EN ? en : ru);
    const D = await load();
    if (!el.isConnected || (marker && !el.contains(marker))) return;
    el.querySelectorAll(':scope > .st-blk').forEach((x) => x.remove());
    const rs = (D.items || []).filter((r) => (sel.work ? (r.works || []).includes(sel.work) : sel.place ? (r.places || []).includes(sel.place) : (r.groups || []).includes(sel.group)));
    if (!rs.length) return;
    rs.sort((a, b) => (b.year || 0) - (a.year || 0));
    const q = sel.work ? 'w=' + encodeURIComponent(sel.work) : sel.place ? 'p=' + encodeURIComponent(sel.place) : 'g=' + encodeURIComponent(sel.group);
    const feed = sel.work ? `feed-w-${sel.work}.xml` : sel.place ? `feed-p-${sel.place}.xml` : `feed-g-${sel.group}.xml`;
    const s = document.createElement(sel.place ? 'div' : 'section'); s.className = 'st-blk';
    const H = sel.place ? 'h4' : 'h2', n = sel.place ? 4 : 5;
    s.innerHTML = `<${H}>${sel.work ? T('О ней написано', 'Research on this book') : sel.place ? T('Исследования об этом месте', 'Research on this place') : T('Исследования', 'Research')} <span class="mute small">${rs.length}</span></${H}>
      <ul>${rs.slice(0, n).map((r) => `<li><a class="tt" href="#studies?q=${encodeURIComponent(r.doi)}" lang="${esc(r.lang || '')}" data-noi18n>${esc(mainTitle(r)[0])}</a>${r.project ? ` <span class="small mute">· ${T('статья проекта', 'project article')}</span>` : ''}<div class="small mute" data-noi18n>${esc(auth(r, T))} · ${esc(r.venue || r.book || '')}, ${esc(r.year || '')} · <a href="https://doi.org/${esc(r.doi)}" rel="noopener">DOI</a></div></li>`).join('')}</ul>
      <p class="small"><a href="#studies?${q}">${T('Все исследования, аннотации, подборка', 'All research, abstracts, your list')}${rs.length > n ? ` (${rs.length})` : ''} →</a> · <a href="data/research/${esc(feed)}">RSS</a></p>`;
    el.insertBefore(s, el.querySelector(':scope > .bk-rep') || el.querySelector(':scope > p.small:last-of-type') || null);
  }
  return {page, block, STYLES, parseName, skel};
})();
