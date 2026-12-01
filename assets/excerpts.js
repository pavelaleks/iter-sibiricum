/* Выписки: рабочая картотека исследователя. Хранятся в браузере (localStorage 'is:xc'), общие для всего сайта.
   Добавляются из конкорданса и из читалки; выгружаются как текст с библиографической ссылкой по ГОСТ Р 7.0.100,
   как CSV и как BibTeX. Ссылка — на печатное издание и его копию в Internet Archive / Project Gutenberg (cites() в app.js), ниже — адрес абзаца на сайте. app.js вызывает Excerpts.init({get, esc, cites, EN, toH, SITE_URL, pad5}).
   Запись: {k: '<книга>:<абзац>', w, p, txt, q (запрос, из которого сделана выписка), note, t (время)}. */
window.Excerpts = (() => {
  const KEY = 'is:xc';
  let X = null, W = null;
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } };
  const save = (L) => { try { localStorage.setItem(KEY, JSON.stringify(L)); } catch (e) { alert(X && X.EN ? 'The browser storage is full: export and clear some excerpts.' : 'Хранилище браузера заполнено: выгрузите и удалите часть выписок.'); } emit(); };
  const emit = () => { window.dispatchEvent(new CustomEvent('excerpts', {detail: load().length})); fab(); };
  const T = (ru, en) => (X && X.EN ? en : ru);
  const key = (w, p) => `${w}:${String(p).padStart(5, '0')}`;
  const has = (w, p) => load().some((x) => x.k === key(w, p));
  function add(it) { const L = load(); const k = key(it.w, it.p); if (L.some((x) => x.k === k)) return false; L.push({k, w: it.w, p: String(it.p).padStart(5, '0'), txt: it.txt || '', q: it.q || '', note: '', t: Date.now()}); save(L);
    // страница скана — для ссылки (подгружается отдельно)
    if (X && X.pageRef) X.pageRef(it.w, +it.p).then((pg) => { if (!pg || pg.none) return; const M = load(), r = M.find((x) => x.k === k); if (r) { r.pg = pg; try { localStorage.setItem(KEY, JSON.stringify(M)); } catch (e) {} } }).catch(() => {});
    return true; }
  function remove(w, p) { const k = p == null ? w : key(w, p); save(load().filter((x) => x.k !== k)); }
  function toggle(it) { if (has(it.w, it.p)) { remove(it.w, it.p); return false; } add(it); return true; }
  const works = async () => (W ||= Object.fromEntries((await X.get('works.json')).map((w) => [w.id, w])));

  // ---------- выгрузка ----------
  const date = () => new Date().toLocaleDateString(X.EN ? 'en-GB' : 'ru-RU');
  async function asText(style = 'ГОСТ Р 7.0.100') {
    const Wk = await works(), L = load();
    const head = `${T('Выписки', 'Excerpts')} — Iter Sibiricum — ${date()}\n${'='.repeat(40)}\n\n`;
    return head + L.map((x, i) => { const w = Wk[x.w]; const c = w ? X.cites(w, +x.p, x.pg)[style] : x.w;
      return `${i + 1}. «${x.txt.trim()}»\n${x.note ? `   ${T('Заметка', 'Note')}: ${x.note}\n` : ''}   ${T('Источник', 'Source')}: ${c}\n   ${T('Абзац на сайте', 'Paragraph on the site')}: ${X.SITE_URL}#book-${X.toH(x.w)}-p${x.p}\n${x.q ? `   ${T('Найдено по запросу', 'Found by the query')}: ${x.q}\n` : ''}`; }).join('\n');
  }
  async function asCSV() {
    const Wk = await works(), q = (v) => { const s = String(v ?? ''); return /[",\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    const H = ['work_id', 'author', 'title', 'edition_year', 'paragraph', 'scan_volume', 'scan_page', 'scan_url', 'url', 'text', 'note', 'query', 'added'];
    return '﻿' + H.join(',') + '\n' + load().map((x) => { const w = Wk[x.w] || {}; return [x.w, w.author, w.title || w.label, w.year, +x.p, x.pg ? x.pg.vol || 1 : '', x.pg ? x.pg.page : '', x.pg ? x.pg.url : '', `${X.SITE_URL}#book-${X.toH(x.w)}-p${x.p}`, x.txt, x.note, x.q, new Date(x.t).toISOString()].map(q).join(','); }).join('\n');
  }
  async function asBib() { const Wk = await works(); const seen = new Set(); return load().filter((x) => !seen.has(x.w) && seen.add(x.w)).map((x) => (Wk[x.w] ? X.cites(Wk[x.w], 0).BibTeX : '')).join('\n\n'); }
  const download = (name, text, type) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], {type})); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); };

  // ---------- панель ----------
  function fab() {
    if (!X) return; let b = document.getElementById('xcFab'); const n = load().length;
    if (!b) { b = document.createElement('button'); b.id = 'xcFab'; b.className = 'xc-fab'; b.addEventListener('click', open); document.body.appendChild(b); }
    b.hidden = !n; b.innerHTML = `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 2h10v16l-5-4-5 4z"/></svg><span>${T('Выписки', 'Excerpts')}</span><b>${n}</b>`;
    b.setAttribute('aria-label', `${T('Выписки', 'Excerpts')}: ${n}`);
  }
  async function open() {
    const Wk = await works();
    let d = document.getElementById('xcDlg'); if (!d) { d = document.createElement('dialog'); d.id = 'xcDlg'; d.className = 'xc-dlg'; document.body.appendChild(d); d.addEventListener('click', (e) => { if (e.target === d) d.close(); }); }
    const L = load().slice().reverse();
    const esc = X.esc;
    d.innerHTML = `<div class="xc-in" data-noi18n><div class="xc-h"><h3>${T('Выписки', 'Excerpts')} <span class="mute">${L.length}</span></h3><button class="x" aria-label="${T('Закрыть', 'Close')}">×</button></div>
      <p class="small mute">${T('Выписки хранятся только в этом браузере. Выгрузите их, чтобы сохранить или перенести: каждая выписка — с библиографической ссылкой и адресом абзаца.', 'Excerpts are kept only in this browser. Export them to keep or move them: each comes with a bibliographic reference and the address of the paragraph.')}</p>
      <div class="xc-ex"><button data-x="copy">${T('Скопировать (ГОСТ)', 'Copy (GOST)')}</button><button data-x="txt">${T('Текст (ГОСТ)', 'Text (GOST)')}</button><button data-x="chi">${T('Текст (Chicago)', 'Text (Chicago)')}</button><button data-x="csv">CSV</button><button data-x="bib">BibTeX</button><button data-x="clr" class="lnk">${T('очистить всё', 'clear all')}</button></div>
      ${L.length ? `<ol class="xc-list">${L.map((x) => { const w = Wk[x.w] || {label: x.w}; return `<li data-k="${esc(x.k)}"><div class="xc-src"><a href="#book-${X.toH(x.w)}-p${x.p}">${esc(w.label)}, ${T('абз.', 'para.')} ${+x.p}</a>${x.q ? ` <span class="mute small">· ${esc(x.q)}</span>` : ''}<button class="lnk xc-rm">${T('удалить', 'remove')}</button></div>
        <blockquote lang="${esc(w.lang || '')}">${esc(x.txt.length > 700 ? x.txt.slice(0, 700) + '…' : x.txt)}</blockquote><textarea class="xc-note" rows="1" placeholder="${T('Заметка к выписке', 'Note on the excerpt')}">${esc(x.note || '')}</textarea></li>`; }).join('')}</ol>`
        : `<p>${T('Пока нет выписок. Отмечайте контексты знаком ☆ в конкордансе или в меню абзаца в читалке.', 'No excerpts yet. Mark contexts with ☆ in the concordance or from the paragraph menu in the reader.')}</p>`}</div>`;
    d.querySelector('.x').onclick = () => d.close();
    d.querySelectorAll('.xc-list li').forEach((li) => {
      li.querySelector('.xc-rm').onclick = () => { remove(li.dataset.k); li.remove(); d.querySelector('.xc-h .mute').textContent = load().length; };
      const ta = li.querySelector('.xc-note'); ta.oninput = () => { const A = load(); const it = A.find((y) => y.k === li.dataset.k); if (it) { it.note = ta.value; try { localStorage.setItem(KEY, JSON.stringify(A)); } catch (e) {} } };
      li.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => d.close()));
    });
    const stamp = new Date().toISOString().slice(0, 10);
    d.querySelectorAll('[data-x]').forEach((b) => (b.onclick = async () => {
      const x = b.dataset.x;
      if (x === 'copy') { try { await navigator.clipboard.writeText(await asText()); b.textContent = T('Скопировано', 'Copied'); } catch (e) {} }
      else if (x === 'txt') download(`iter-sibiricum-excerpts-${stamp}.txt`, await asText(), 'text/plain;charset=utf-8');
      else if (x === 'chi') download(`iter-sibiricum-excerpts-${stamp}-chicago.txt`, await asText('Chicago'), 'text/plain;charset=utf-8');
      else if (x === 'csv') download(`iter-sibiricum-excerpts-${stamp}.csv`, await asCSV(), 'text/csv;charset=utf-8');
      else if (x === 'bib') download(`iter-sibiricum-excerpts-${stamp}.bib`, await asBib(), 'application/x-bibtex;charset=utf-8');
      else if (x === 'clr' && confirm(T('Удалить все выписки из этого браузера?', 'Delete all excerpts from this browser?'))) { save([]); d.close(); }
    }));
    if (!d.open) d.showModal();
  }
  // кнопка-звёздочка для строки конкорданса или меню абзаца
  const star = (w, p) => `<button class="xc-star${has(w, p) ? ' on' : ''}" data-xw="${w}" data-xp="${String(p).padStart(5, '0')}" aria-pressed="${has(w, p)}" title="${T('В выписки', 'Add to excerpts')}">${has(w, p) ? '★' : '☆'}</button>`;
  function init(ctx) { X = ctx; fab(); addEventListener('storage', (e) => { if (e.key === KEY) emit(); }); }
  return {init, add, remove, toggle, has, list: load, open, star, count: () => load().length};
})();
