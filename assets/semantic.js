/* Смысловой слой Iter Sibiricum (pipeline/semantic/, данные — data/semantic/).
   — Поиск по смыслу (#concordance/meaning?q=…): вектор запроса считает в браузере облегчённая модель
     multilingual-e5-small (ONNX, data/semantic/model/), сравнение — по индексу IVF data/semantic/ix/.
   — Похожие фрагменты у других авторов (#concordance/meaning?w=<книга>&p=<абзац>; панель читалки):
     готовые соседи по векторам bge-m3, data/semantic/nn/<книга>.json.
   — Карта мотивов (#analytics/motifs): data/semantic/motifs.json + map.bin.
   Номер абзаца gi — общий с полнотекстовым индексом конкорданса (data/search/meta.json), тексты — data/search/t/.
   window.Semantic = {page, motifs, similarPanel}. */
window.Semantic = (() => {
  const J = (u) => fetch(u).then((r) => { if (!r.ok) throw new Error(u); return r.json(); });
  const BIN = (u) => fetch(u).then((r) => { if (!r.ok) throw new Error(u); return r.arrayBuffer(); });
  const LS = {get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} }};

  // ---------------- абзацы корпуса: номер gi → книга, абзац, текст ----------------
  const IX = {meta: null, blocks: {}};
  async function meta() {
    if (IX.meta) return IX.meta;
    const m = await J('data/search/meta.json');
    const raw = atob(m.sib); m.sibBits = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) m.sibBits[i] = raw.charCodeAt(i);
    m.offs = m.books.map((b) => b.o); m.byId = Object.fromEntries(m.books.map((b) => [b.id, b]));
    return (IX.meta = m);
  }
  const pad5 = (n) => String(n).padStart(5, '0');
  function locate(m, gi) {
    let lo = 0, hi = m.offs.length - 1; while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (m.offs[mid] <= gi) lo = mid; else hi = mid - 1; }
    const b = m.books[lo]; let k = gi - b.o, kk = k, pid = null;
    for (const [s, n] of b.r) { if (kk < n) { pid = s + kk; break; } kk -= n; }
    return {w: b.id, k, p: pad5(pid), sib: !!(m.sibBits[gi >> 3] & (1 << (gi & 7)))};
  }
  function giOf(m, w, pid) { const b = m.byId[w]; if (!b) return null; let k = 0; for (const [s, n] of b.r) { if (pid >= s && pid < s + n) return b.o + k + pid - s; k += n; } return null; }
  const block = (w, j) => (IX.blocks[w + '-' + j] ||= J(`data/search/t/${w}-${j}.json`));
  async function textOf(gi) { const m = await meta(), L = locate(m, gi); const B = await block(L.w, Math.floor(L.k / m.block)); return B[L.k % m.block][2]; }
  async function resolve(list) { const m = await meta(); return Promise.all(list.map(async (x) => { const L = locate(m, x.gi); return {...x, ...L, txt: await textOf(x.gi)}; })); }

  // ---------------- соседи (bge-m3) ----------------
  const NN = {};
  async function neighbors(w, pid) {
    const D = await (NN[w] ||= J(`data/semantic/nn/${w}.json`).catch(() => ({p: {}})));
    const L = D.p[pad5(+pid)] || [], out = [];
    for (let i = 0; i < L.length; i += 2) out.push({gi: L[i], s: L[i + 1] / 1000});
    return out;
  }

  // ---------------- модель запроса: токенизатор (Unigram, как в tokenizers) + ONNX ----------------
  const ENG = {tok: null, sess: null, ix: null, lists: {}};
  function script(src) { return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error(src)); document.head.appendChild(s); }); }
  async function tokenizer() {
    if (ENG.tok) return ENG.tok;
    return (ENG.tok = buildTok(await J('data/semantic/model/tokenizer.json')));
  }
  function buildTok(j) {
    const V = j.model.vocab, map = new Map(); let maxLen = 1, minScore = 0;
    V.forEach(([p, s], i) => { map.set(p, i); const l = [...p].length; if (l > maxLen) maxLen = l; if (s < minScore) minScore = s; });
    const unk = j.model.unk_id, unkScore = minScore - 10, bos = map.get('<s>') ?? 0, eos = map.get('</s>') ?? 2;
    // нормализация: NFKC (как Precompiled-карта SentencePiece для этих письменностей), пробелы схлопываются
    const normalize = (t) => t.normalize('NFKC').replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ').replace(/\s+/g, ' ').trim();
    function word(w) {          // Витерби по частям слова
      const ch = [...w], n = ch.length, best = new Float64Array(n + 1).fill(-Infinity), from = new Int32Array(n + 1), id = new Int32Array(n + 1);
      best[0] = 0;
      for (let i = 0; i < n; i++) {
        if (best[i] === -Infinity) continue;
        let one = false; let piece = '';
        for (let l = 1; l <= Math.min(maxLen, n - i); l++) {
          piece += ch[i + l - 1]; const t = map.get(piece);
          if (t === undefined) continue;
          if (l === 1) one = true;
          const sc = best[i] + V[t][1];
          if (sc > best[i + l]) { best[i + l] = sc; from[i + l] = i; id[i + l] = t; }
        }
        if (!one) { const sc = best[i] + unkScore; if (sc > best[i + 1]) { best[i + 1] = sc; from[i + 1] = i; id[i + 1] = unk; } }
      }
      const out = []; for (let i = n; i > 0; i = from[i]) out.push(id[i]); out.reverse();
      return out.filter((t, k) => !(t === unk && out[k - 1] === unk));   // подряд идущие неизвестные знаки — одна часть
    }
    function encode(t) { const ids = [bos]; for (const w of normalize(t).split(' ')) if (w) ids.push(...word('▁' + w)); ids.splice(511); ids.push(eos); return ids; }
    return {encode, normalize};
  }
  async function fetchProgress(url, onp) {
    const r = await fetch(url); if (!r.ok) throw new Error(url);
    const tot = +r.headers.get('content-length') || 0; if (!r.body || !tot) return new Uint8Array(await r.arrayBuffer());
    const rd = r.body.getReader(), parts = []; let got = 0;
    for (;;) { const {done, value} = await rd.read(); if (done) break; parts.push(value); got += value.length; onp && onp(got / tot); }
    const out = new Uint8Array(got); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out;
  }
  let engP = null;
  function engine(onp) {
    return (engP ||= (async () => {
      const [, , ix] = await Promise.all([window.ort ? null : script('assets/vendor/ort/ort.wasm.min.js'), tokenizer(), J('data/semantic/ix/meta.json')]);
      ort.env.wasm.wasmPaths = new URL('assets/vendor/ort/', location.href).href;
      ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 2) : 1;
      const buf = await fetchProgress('data/semantic/model/onnx/model_quantized.onnx', onp);
      ENG.sess = await ort.InferenceSession.create(buf, {executionProviders: ['wasm'], graphOptimizationLevel: 'all'});
      ENG.ix = ix; ENG.cent = new Float32Array(await BIN('data/semantic/ix/centroids.bin'));
      return ENG;
    })().catch((e) => { engP = null; throw e; }));
  }
  async function embed(q) {
    const ids = ENG.tok.encode(ix0().query_prefix + q), n = ids.length;
    const T = (a) => new ort.Tensor('int64', BigInt64Array.from(a.map(BigInt)), [1, n]);
    const feed = {input_ids: T(ids), attention_mask: T(ids.map(() => 1))};
    if (ENG.sess.inputNames.includes('token_type_ids')) feed.token_type_ids = T(ids.map(() => 0));
    for (const k of Object.keys(feed)) if (!ENG.sess.inputNames.includes(k)) delete feed[k];
    const out = await ENG.sess.run(feed), h = out[ENG.sess.outputNames[0]].data, d = ENG.ix.dim, v = new Float32Array(d);
    for (let i = 0; i < n; i++) for (let j = 0; j < d; j++) v[j] += h[i * d + j];
    let s = 0; for (let j = 0; j < d; j++) s += v[j] * v[j]; s = Math.sqrt(s) || 1; for (let j = 0; j < d; j++) v[j] /= s;
    return v;
  }
  const ix0 = () => ENG.ix || {query_prefix: 'query: '};
  // вычитание среднего вектора запросов этого языка (индекс построен по векторам без языкового среднего)
  function center(v, q) {
    if (!ENG.ix.center) return v;
    const mu = ENG.ix.mu['q_' + (/[а-яё]/i.test(q) ? 'ru' : 'en')]; if (!mu) return v;
    let s = 0; for (let j = 0; j < v.length; j++) { v[j] -= mu[j]; s += v[j] * v[j]; } s = Math.sqrt(s) || 1;
    for (let j = 0; j < v.length; j++) v[j] /= s; return v;
  }
  const list = (k) => (ENG.lists[k] ||= BIN(`data/semantic/ix/l${k}.bin`).then((b) => { const n = new Uint32Array(b, 0, 1)[0]; return {n, gi: new Uint32Array(b, 4, n), sc: new Float32Array(b, 4 + 4 * n, n), code: new Int8Array(b, 4 + 8 * n, n * ENG.ix.dim)}; }));
  // лучшие абзацы: nprobe ближайших групп, точная близость окон, по абзацу — лучшее окно
  async function search(v, nprobe, keep, limit) {
    const d = ENG.ix.dim, L = ENG.ix.nlist, cs = new Float32Array(L);
    for (let c = 0; c < L; c++) { let s = 0; for (let j = 0; j < d; j++) s += ENG.cent[c * d + j] * v[j]; cs[c] = s; }
    const probe = [...cs.keys()].sort((a, b) => cs[b] - cs[a]).slice(0, nprobe);
    const best = new Map();
    for (const X of await Promise.all(probe.map(list))) {
      for (let i = 0; i < X.n; i++) {
        const g = X.gi[i]; if (keep && !keep(g)) continue;
        let s = 0; const o = i * d; for (let j = 0; j < d; j++) s += X.code[o + j] * v[j]; s *= X.sc[i];
        if (!(best.get(g) >= s)) best.set(g, s);
      }
    }
    return [...best].sort((a, b) => b[1] - a[1]).slice(0, limit).map(([gi, s]) => ({gi, s}));
  }

  // ---------------- общие части интерфейса ----------------
  const LANGN = {en: ['англ.', 'Eng.'], fr: ['франц.', 'Fr.'], de: ['нем.', 'Ger.'], fi: ['фин.', 'Fin.'], it: ['итал.', 'It.'], da: ['дат.', 'Dan.'], no: ['норв.', 'Nor.'], pl: ['польск.', 'Pol.'], cs: ['чешск.', 'Cz.']};
  const LANGF = {en: ['английский', 'English'], fr: ['французский', 'French'], de: ['немецкий', 'German'], fi: ['финский', 'Finnish'], it: ['итальянский', 'Italian'], da: ['датский', 'Danish'], no: ['норвежский', 'Norwegian'], pl: ['польский', 'Polish'], cs: ['чешский', 'Czech']};
  function snip(t, n = 340) { if (t.length <= n) return t; const s = t.lastIndexOf(' ', n); return t.slice(0, s > n - 60 ? s : n) + ' …'; }
  function cards(C, W, R, opt = {}) {
    const {esc, toH, EN, fmt} = C, T = (ru, en) => (EN ? en : ru);
    return R.map((r, i) => { const w = W[r.w]; if (!w) return '';
      const j0 = w.j0 || w.year, sa = opt.author && w.author === opt.author;
      return `<li class="sm-r" data-i="${i}">
        <div class="sm-src"><a href="#book-${toH(r.w)}-p${r.p}" title="${esc(w.author)}, ${esc(w.title_short || '')}">${esc(w.label)}</a>
          <span>${T('абз.', 'para.')} ${+r.p} · ${esc(T(...(LANGN[w.lang] || [w.lang, w.lang])))}${j0 !== w.year ? ` · ${T('поездка', 'journey')} ${j0}` : ''}${r.sib ? '' : ` · <i>${T('вне Сибири', 'outside Siberia')}</i>`}${sa ? ` · <b class="sm-sa">${T('тот же автор', 'same author')}</b>` : ''}</span>
          ${opt.score ? `<span class="sm-sc" title="${esc(opt.score)}">${fmt(r.s, 2)}</span>` : ''}</div>
        <p class="sm-t" lang="${esc(w.lang)}">${esc(snip(r.txt))}</p>
        <div class="sm-act"><button class="sm-exp" aria-expanded="false">${T('весь абзац', 'whole paragraph')} ▸</button>
          <a href="#concordance/meaning?w=${encodeURIComponent(r.w)}&p=${r.p}" title="${T('Абзацы других авторов, близкие к этому по смыслу', 'Paragraphs by other authors close to this one in meaning')}">≈ ${T('похожие', 'similar')}</a>
          ${window.Excerpts ? Excerpts.star(r.w, r.p) : ''}<button class="sm-cite" title="${T('Цитировать', 'Cite')}">❝</button></div></li>`; }).join('');
  }
  function bindCards(el, C, W, R) {
    const T = (ru, en) => (C.EN ? en : ru);
    el.addEventListener('click', (e) => {
      const li = e.target.closest('.sm-r'); if (!li) return; const r = R()[+li.dataset.i]; if (!r) return;
      if (e.target.closest('.sm-cite')) return C.citeDialog(W[r.w], +r.p);
      const st = e.target.closest('.xc-star');
      if (st) { const on = Excerpts.toggle({w: r.w, p: r.p, txt: r.txt, q: T('поиск по смыслу', 'semantic search')}); st.classList.toggle('on', on); st.textContent = on ? '★' : '☆'; st.setAttribute('aria-pressed', on); return; }
      const ex = e.target.closest('.sm-exp');
      if (ex) { const p = li.querySelector('.sm-t'), open = ex.getAttribute('aria-expanded') !== 'true'; ex.setAttribute('aria-expanded', open); ex.textContent = open ? T('свернуть ▾', 'collapse ▾') : T('весь абзац ▸', 'whole paragraph ▸'); p.textContent = open ? r.txt : snip(r.txt); }
    });
  }

  // ---------------- страница: поиск по смыслу и похожие фрагменты ----------------
  async function page(V, C, h) {
    const {get, esc, toH, fmt, PER, NAT, EN} = C, T = (ru, en) => (EN ? en : ru);
    const nm = (s) => (EN && window.I18N && I18N.tr ? I18N.tr(String(s ?? '')) || s : s);
    const q0 = new URLSearchParams(h.split('?')[1] || '');
    const [works, ixm, TP] = await Promise.all([get('works.json'), J('data/semantic/ix/meta.json'), J('data/semantic/topics.json').then((d) => d.topics).catch(() => [])]);
    const TOP = Object.fromEntries(TP.map((t) => [t.id, t]));
    const FEAT = ['shaman', 'fur_vodka', 'yakut_hospitality', 'polish_exiles', 'lamas', 'smallpox', 'intermarriage', 'indians_compare'].filter((k) => TOP[k]);
    const W = Object.fromEntries(works.map((w) => [w.id, w]));
    const st = {q: q0.get('q') || '', t: TOP[q0.get('t')] ? q0.get('t') : '', w: W[q0.get('w')] ? q0.get('w') : '', p: q0.get('p') || '', per: q0.get('per') || '', nat: q0.get('nat') || '', lang: q0.get('lang') || '', sib: q0.get('sib') === '1'};
    const sim = !!(st.w && st.p);
    const mb = ixm.model_mb ? fmt(ixm.model_mb, 0) : '≈ 60';
    V.innerHTML = `<section class="band cc sm${st.q || st.t || sim ? ' has-q' : ''}" data-noi18n><div class="wrap">
      <div class="cc-top"><h1>${sim ? T('Похожие фрагменты', 'Similar passages') : T('Поиск по смыслу', 'Search by meaning')}${sim ? '' : ` <span class="sm-beta" title="${T('Свободный запрос обрабатывает облегчённая модель в браузере; готовые подборки рассчитаны более сильной моделью', 'Free queries use a light in-browser model; the ready-made collections were computed with a stronger model')}">${T('бета', 'beta')}</span>`}</h1><button class="lnk cc-about" type="button" id="smAbout">${T('Что это и как работает ▸', 'What it is and how it works ▸')}</button></div>
      <div class="cc-intro"><p class="lede">${T(
        'Поиск по смыслу находит абзацы, близкие запросу по содержанию, на любом из девяти языков корпуса — даже если в них нет ни одного слова запроса. Запрос можно писать по-русски: «шаманское камлание», «обмен пушнины на водку», «гостеприимство якутов». Это инструмент для поиска материала, а не для подсчётов: выдача зависит от модели и не исчерпывает корпус. Для частот и сравнений служит точный поиск в конкордансе.',
        'Search by meaning finds paragraphs close to the query in content, in any of the nine languages of the corpus, even when they share no word with it. Queries may be written in Russian or English: “a shaman performing a ritual”, “furs exchanged for vodka”, “hospitality of the Yakuts”. It is a tool for finding material, not for counting: results depend on the model and do not exhaust the corpus. Frequencies and comparisons belong to the exact search in the concordance.')}</p>
      <details class="cc-method"><summary>${T('Методические замечания', 'Notes on method')}</summary><ul>
        <li>${T('<b>Векторные представления.</b> Каждый абзац (длинный — по частям до 200 слов) переведён в вектор — числовое описание смысла — многоязычной языковой моделью. Близкие по смыслу тексты получают близкие векторы независимо от языка. Абзацы короче 20 слов, заголовки и служебные строки не учитываются.', '<b>Embeddings.</b> Every paragraph (a long one in parts of up to 200 words) is turned into a vector — a numerical description of its meaning — by a multilingual language model. Texts close in meaning get close vectors whatever their language. Paragraphs under 20 words, headings and apparatus are left out.')}</li>
        <li>${T(`<b>Поиск.</b> Модель запроса — multilingual-e5-small (Wang et al., 2024) — работает прямо в браузере: при первом поиске загружается её облегчённая копия (${mb} МБ, затем она берётся из кэша браузера). Запрос не отправляется ни на какой сервер. Сравнение идёт по индексу из ${fmt(ixm.nlist)} групп: проверяются группы, ближайшие к запросу, поэтому малая часть подходящих абзацев может быть пропущена.`, `<b>Search.</b> The query model — multilingual-e5-small (Wang et al., 2024) — runs in your browser: the first search downloads a slimmed copy (${mb} MB, then served from the browser cache). The query is not sent to any server. Comparison runs over an index of ${fmt(ixm.nlist)} groups: only the groups closest to the query are checked, so a small share of relevant paragraphs may be missed.`)}</li>
        <li>${T('<b>Похожие фрагменты</b> рассчитаны заранее более сильной моделью BAAI/bge-m3: для каждого абзаца — десять ближайших абзацев из других книг. Из векторов вычтено среднее по языку текста, чтобы соседями были описания одного предмета, а не просто тексты на том же языке. Сходство — это близость темы и формулировок; оно не доказывает заимствования: решает чтение обоих текстов.', '<b>Similar passages</b> are precomputed with the stronger BAAI/bge-m3 model: for each paragraph, the ten nearest paragraphs from other books. The mean vector of each text language is subtracted, so that neighbours describe the same subject rather than merely share a language. Similarity means closeness of subject and wording; it does not prove borrowing — reading both texts decides.')}</li>
        <li>${T('<b>Ограничения.</b> Модели обучены на современных текстах; старая орфография и ошибки распознавания снижают качество. Число рядом с результатом — косинусная близость векторов: сравнивать его имеет смысл только внутри одной выдачи. Проверка качества на 48 запросах проекта описана в разделе «Метод».', '<b>Limits.</b> The models were trained on modern texts; old spelling and OCR errors reduce quality. The number next to a result is the cosine similarity of vectors and is comparable only within one list. The evaluation on 48 project queries is described under “Method”.')}</li>
      </ul></details></div>
      <div class="cc-modes" role="tablist"><a role="tab" href="#concordance">${T('Народ или место', 'People or place')}</a><a role="tab" href="#concordance?m=w">${T('Слово или фраза', 'Word or phrase')}</a><button role="tab" class="on" aria-selected="true" id="smMode">${T('По смыслу', 'By meaning')}</button></div>
      <form class="cc-row cc-wq" id="smF"><label class="grow">${T('О чём искать', 'What to look for')}<input type="search" id="smQ" value="${esc(st.q)}" placeholder="${T('например: шаманское камлание', 'e.g. a shaman performing a ritual')}" autocomplete="off" spellcheck="true" maxlength="300"></label><button class="primary">${T('Найти', 'Search')}</button></form>
      <p class="cc-ex"><span class="mute">${T('Готовые подборки:', 'Ready-made collections:')}</span> ${FEAT.map((k) => `<a href="#concordance/meaning?t=${k}">${esc(EN ? TOP[k].en : TOP[k].ru)}</a>`).join(' · ')} · <a href="#concordance/meaning">${T('все 48 тем', 'all 48 topics')}</a></p>
      <div id="smS"></div>
      <div class="cc-grid nof" id="smG"><aside class="cc-facets" id="smFc" aria-label="${T('Фильтры', 'Filters')}"></aside><div class="cc-main" id="smOut"></div></div>
    </div></section>`;
    const $ = (i) => document.getElementById(i), out = $('smOut');
    $('smAbout').onclick = () => { const c = V.querySelector('.cc'); c.classList.toggle('show-intro'); $('smAbout').textContent = c.classList.contains('show-intro') ? T('Скрыть пояснение ▴', 'Hide the explanation ▴') : T('Что это и как работает ▸', 'What it is and how it works ▸'); };
    const go = (o, push) => { const s = new URLSearchParams(Object.entries(o).filter(([, v]) => v)).toString(); const u = '#concordance/meaning' + (s ? '?' + s : ''); if (u !== location.hash) { if (push) location.hash = u; else history.replaceState(null, '', u); } };
    $('smF').onsubmit = (e) => { e.preventDefault(); const q = $('smQ').value.trim(); if (!q) return;
      const t = TP.find((x) => [x.ru, x.en].some((y) => y.toLowerCase() === q.toLowerCase()));
      go(t ? {t: t.id} : {q, per: st.per, nat: st.nat, lang: st.lang, sib: st.sib ? '1' : ''}, true); };
    const DIM = {
      per: [T('Период поездки', 'Period of journey'), Object.keys(PER), (k) => nm(PER[k]), (w) => w.period],
      nat: [T('Страна автора', 'Author’s country'), [...new Set(works.map((w) => w.nat))], (k) => nm(NAT[k] || k), (w) => w.nat],
      lang: [T('Язык текста', 'Language of the text'), [...new Set(works.map((w) => w.lang))], (k) => (LANGF[k] ? T(...LANGF[k]) : k), (w) => w.lang]};
    let RES = [], ALL = [];
    bindCards(out, C, W, () => RES);

    if (sim) return similar();
    if (st.t) return topic();
    if (!st.q) { out.innerHTML = landing(); return; }
    // согласие на загрузку модели (один раз)
    if (!ENG.sess && LS.get('sm:ok') !== '1') {
      $('smS').innerHTML = `<div class="sm-consent"><p>${T(`Для поиска по смыслу браузер загрузит языковую модель — около ${mb} МБ, один раз; затем она хранится в кэше браузера. Запрос обрабатывается на вашем устройстве и никуда не отправляется.`, `Search by meaning needs a language model in your browser — about ${mb} MB, downloaded once and then kept in the browser cache. The query is processed on your device and sent nowhere.`)}${navigator.connection && navigator.connection.saveData ? ` <b>${T('Включён режим экономии трафика.', 'Data saver is on.')}</b>` : ''}</p>
        <p><button class="primary" id="smOk">${T('Загрузить модель и искать', 'Download the model and search')}</button> <a href="#concordance?m=w&q=${encodeURIComponent(st.q)}">${T('или искать эти слова точным поиском', 'or search these words exactly')}</a></p></div>`;
      $('smOk').onclick = () => { LS.set('sm:ok', '1'); run(); };
      return;
    }
    run();

    async function run() {
      const S = $('smS');
      try {
        if (!ENG.sess) {
          S.innerHTML = `<p class="sm-load"><span>${T('Загрузка модели…', 'Loading the model…')}</span> <progress id="smP" max="1" value="0"></progress></p>`;
          await engine((x) => { const p = $('smP'); if (p) p.value = x; });
        }
        S.innerHTML = `<p class="sm-load mute">${T('Поиск…', 'Searching…')}</p>`;
        const m = await meta();
        const v = center(await embed(st.q), st.q);
        const filt = st.per || st.nat || st.lang || st.sib;
        const keep = filt ? (g) => { const L = locate(m, g), w = W[L.w]; return !!w && (!st.per || w.period === st.per) && (!st.nat || w.nat === st.nat) && (!st.lang || w.lang === st.lang) && (!st.sib || L.sib); } : null;
        ALL = await search(v, filt ? Math.min(ENG.ix.nlist, ENG.ix.nprobe * 2) : ENG.ix.nprobe, keep, 300);
        if (!out.isConnected) return;
        S.innerHTML = '';
        ALL = (await meta(), ALL.map((x) => ({...x, ...locate(m, x.gi)}))).filter((x) => W[x.w]);
        facets(); lim = 30; await draw();
      } catch (e) {
        console.error(e);
        S.innerHTML = `<p class="cc-hint cc-warn">${T('Не удалось запустить модель в этом браузере. Попробуйте обновить страницу или открыть сайт в другом браузере (нужна поддержка WebAssembly). Точный поиск по словам работает как обычно:', 'The model could not be started in this browser. Try reloading the page or another browser (WebAssembly is required). Exact word search works as usual:')} <a href="#concordance?m=w">${T('конкорданс', 'concordance')}</a>.</p>`;
      }
    }
    function facets() {
      $('smG').classList.remove('nof');
      const cnt = (f) => { const c = {}; ALL.forEach((r) => { const k = DIM[f][3](W[r.w]); c[k] = (c[k] || 0) + 1; }); return c; };
      $('smFc').innerHTML = `<p class="small mute">${st.t ? T(`Среди ${fmt(ALL.length)} абзацев подборки:`, `Among the ${fmt(ALL.length)} paragraphs of the collection:`) : T(`Среди ${fmt(ALL.length)} абзацев, ближайших к запросу:`, `Among the ${fmt(ALL.length)} paragraphs nearest to the query:`)}</p>` + Object.keys(DIM).map((f) => { const c = cnt(f); const vals = DIM[f][1].filter((k) => c[k] || st[f] === k); if (f !== 'per') vals.sort((a, b) => (c[b] || 0) - (c[a] || 0));
        return vals.length ? `<div class="cc-fc"><h3>${esc(DIM[f][0])}</h3><ul>${vals.map((k) => `<li><button data-f="${f}" data-v="${esc(k)}" class="${st[f] === k ? 'on' : ''}"><span>${esc(DIM[f][2](k))}</span><b>${fmt(c[k] || 0)}</b></button></li>`).join('')}</ul></div>` : ''; }).join('')
        + `<label class="chk cc-sib"><input type="checkbox" id="smSib"${st.sib ? ' checked' : ''}> ${T('только абзацы о Сибири', 'only paragraphs about Siberia')}</label>`
        + (st.per || st.nat || st.lang || st.sib ? `<button class="lnk" id="smClr">${T('сбросить фильтры', 'clear filters')}</button>` : '')
        + (st.t ? '' : `<p class="small mute">${T('Фильтр применяется до отбора ближайших: выдача пересчитывается.', 'A filter is applied before the nearest paragraphs are chosen: the list is recomputed.')}</p>`);
      $('smFc').querySelectorAll('[data-f]').forEach((b) => b.onclick = () => { const f = b.dataset.f; go({...cur(), [f]: st[f] === b.dataset.v ? '' : b.dataset.v}, true); });
      $('smSib').onchange = (e) => go({...cur(), sib: e.target.checked ? '1' : ''}, true);
      const c = $('smClr'); if (c) c.onclick = () => go({q: st.q, t: st.t}, true);
    }
    const cur = () => ({q: st.q, t: st.t, per: st.per, nat: st.nat, lang: st.lang, sib: st.sib ? '1' : ''});
    let lim = 30;
    async function draw() {
      RES = await resolve(ALL.slice(0, lim));
      if (!out.isConnected) return;
      const nb = new Set(ALL.map((r) => r.w)).size, nl = new Set(ALL.map((r) => W[r.w].lang)).size;
      out.innerHTML = `<div class="cc-head"><div><h2>«${esc(st.q)}»</h2><p class="cc-n">${T(`Показаны ${fmt(RES.length)} из ${fmt(ALL.length)} ближайших абзацев · ${fmt(nb)} книг · ${fmt(nl)} яз.`, `Showing ${fmt(RES.length)} of the ${fmt(ALL.length)} nearest paragraphs · ${fmt(nb)} books · ${fmt(nl)} languages`)}</p>
          <p class="small cc-links">${/[a-z]/i.test(st.q) && !/[а-яё]/i.test(st.q) ? `<a href="#concordance?m=w&q=${encodeURIComponent(st.q)}">${T('искать эти слова точным поиском', 'search these words exactly')}</a> · ` : ''}${T('порядок — по близости к запросу', 'ordered by closeness to the query')}</p></div></div>
        ${st.q.trim().split(/\s+/).length < 3 ? `<p class="cc-hint">${T('Поиск по смыслу лучше работает с описанием предмета в несколько слов: не «оспа», а «эпидемия оспы среди туземцев». Отдельное слово модель понимает плохо и может спутать с похожими по написанию; для отдельных слов надёжнее', 'Search by meaning works better with a description of several words: not “smallpox” but “a smallpox epidemic among the natives”. A single word is poorly understood and may be confused with similar spellings; for single words use')} <a href="#concordance?m=w">${T('точный поиск', 'exact search')}</a>.</p>` : ''}
        ${ALL.length ? '' : `<p>${T('Ничего не найдено. Ослабьте фильтры или переформулируйте запрос.', 'Nothing found. Relax the filters or rephrase the query.')}</p>`}
        <p class="small mute">${T('Свободный запрос обрабатывает облегчённая модель в браузере: по проверке на 16 темах проекта примерно 4 из 10 первых абзацев отвечают запросу хотя бы отчасти. Точнее — <a href="#concordance/meaning">готовые подборки</a> и «≈ похожие» у подходящего абзаца: они рассчитаны более сильной моделью.', 'Free queries use a light in-browser model: on 16 project topics about 4 of the first 10 paragraphs answer the query at least in part. More precise are the <a href="#concordance/meaning">ready-made collections</a> and “≈ similar” at a fitting paragraph, computed with a stronger model.')}</p>
        <ol class="sm-list">${cards(C, W, RES, {score: T('Косинусная близость вектора абзаца и вектора запроса (сравнима только внутри этой выдачи)', 'Cosine similarity of paragraph and query vectors (comparable only within this list)')})}</ol>
        ${ALL.length > lim ? `<p class="more"><button id="smMore">${T('Показать ещё', 'Show more')}</button></p>` : ''}`;
      const mo = $('smMore'); if (mo) mo.onclick = async () => { lim += 30; const y = scrollY; await draw(); scrollTo(0, y); };
    }
    function landing() {
      return `<div class="sm-land"><h2 class="cc-h2">${T('Чем поиск по смыслу отличается от поиска по словам', 'How search by meaning differs from word search')}</h2>
        <div class="sm-cmp"><div><h3>${T('Слово или фраза', 'Word or phrase')}</h3><p>${T('Находит все абзацы с заданным написанием: <code>shaman* OR chaman*</code>. Результат полон и воспроизводим — на нём строятся подсчёты. Нужно знать, как писали авторы, на каждом языке.', 'Finds every paragraph with a given spelling: <code>shaman* OR chaman*</code>. Complete and reproducible — the basis for counts. You need to know how authors spelled things in each language.')}</p></div>
        <div><h3>${T('По смыслу', 'By meaning')}</h3><p>${T('Находит описания предмета, как бы они ни были сформулированы и на каком бы языке ни были написаны: «камлание» найдёт и <i>the shaman beat his drum</i>, и <i>der Schamane tanzte</i>. Выдача неполна и зависит от модели — это способ найти материал, а не посчитать его.', 'Finds descriptions of a subject however they are worded and whatever their language: “a shaman’s ritual” finds both <i>the shaman beat his drum</i> and <i>der Schamane tanzte</i>. The list is incomplete and model-dependent: a way to find material, not to count it.')}</p></div></div>
        <h2 class="cc-h2">${T('Готовые подборки по темам проекта', 'Ready-made collections on project topics')}</h2>
        <p class="small mute">${T('По 40 абзацев на тему, рассчитаны заранее моделью BAAI/bge-m3 — она заметно точнее модели свободного поиска (по проверке на 16 темах: 7 из 10 первых абзацев по теме хотя бы отчасти против 4 из 10). Открываются сразу, без загрузки модели.', '40 paragraphs per topic, precomputed with BAAI/bge-m3, which is markedly more precise than the free-search model (on 16 topics: 7 of the first 10 paragraphs at least partly on topic versus 4 of 10). They open at once, with no model download.')}</p>
        <ul class="sm-topics">${TP.map((t) => `<li><a href="#concordance/meaning?t=${t.id}">${esc(EN ? t.en : t.ru)}</a></li>`).join('')}</ul>
        <p class="small mute">${T('Похожие фрагменты к любому абзацу открываются из читалки (номер абзаца → «Похожие у других авторов») и по ссылке «≈ похожие» в результатах.', 'Similar passages for any paragraph open from the reader (paragraph number → “Similar passages by other authors”) and via “≈ similar” in the results.')} <a href="#analytics/motifs">${T('Карта мотивов корпуса', 'Map of motifs in the corpus')} →</a></p></div>`;
    }
    async function topic() {
      const t = TOP[st.t], m = await meta();
      $('smQ').value = EN ? t.en : t.ru;
      ALL = t.g.map((gi, i) => ({gi, s: t.s[i] / 1000, ...locate(m, gi)})).filter((x) => W[x.w]);
      const keep = (x) => { const w = W[x.w]; return (!st.per || w.period === st.per) && (!st.nat || w.nat === st.nat) && (!st.lang || w.lang === st.lang) && (!st.sib || x.sib); };
      facets(); ALL = ALL.filter(keep);
      RES = await resolve(ALL);
      if (!out.isConnected) return;
      const nl = new Set(ALL.map((r) => W[r.w].lang)).size;
      out.innerHTML = `<div class="cc-head"><div><h2>${esc(EN ? t.en : t.ru)}</h2><p class="cc-n">${T(`Подборка: ${fmt(ALL.length)} абзацев · ${fmt(new Set(ALL.map((r) => r.w)).size)} книг · ${fmt(nl)} яз.`, `Collection: ${fmt(ALL.length)} paragraphs · ${fmt(new Set(ALL.map((r) => r.w)).size)} books · ${fmt(nl)} languages`)}</p>
          <p class="small mute">${T('Рассчитана заранее моделью BAAI/bge-m3 по запросу на русском; порядок — по близости. Это материал для чтения, а не полный список: все абзацы с нужными словами даёт', 'Precomputed with BAAI/bge-m3 from the Russian query; ordered by closeness. It is reading material, not a complete list: every paragraph with the relevant words is found by')} <a href="#concordance?m=w&q=${encodeURIComponent(t.lex)}">${T('точный поиск', 'exact search')}: <code>${esc(t.lex.length > 70 ? t.lex.slice(0, 70) + '…' : t.lex)}</code></a>.</p></div></div>
        <ol class="sm-list">${cards(C, W, RES, {score: T('Косинусная близость векторов запроса и абзаца (bge-m3)', 'Cosine similarity of query and paragraph vectors (bge-m3)')})}</ol>`;
    }
    async function similar() {
      $('smF').style.display = 'none'; V.querySelector('.cc-ex').style.display = 'none';
      const mt = $('smMode'); mt.outerHTML = `<a role="tab" href="#concordance/meaning">${T('По смыслу', 'By meaning')}</a>`;
      const w = W[st.w], pid = pad5(+st.p);
      out.innerHTML = `<p class="mute">${T('Загрузка…', 'Loading…')}</p>`;
      const m = await meta(), gi = giOf(m, st.w, +pid);
      const src = gi == null ? null : await textOf(gi);
      const nb = await resolve(await neighbors(st.w, pid));
      RES = nb;
      const xl = nb.filter((r) => W[r.w] && W[r.w].lang !== w.lang).length;
      out.innerHTML = `<div class="sm-src0"><p class="small mute">${T('Исходный абзац', 'Source paragraph')}: <a href="#book-${toH(st.w)}-p${pid}">${esc(w.label)}, ${T('абз.', 'para.')} ${+pid}</a> · ${esc(w.author)}</p>
          ${src ? `<blockquote lang="${esc(w.lang)}">${esc(src)}</blockquote>` : `<p>${T('Абзац не найден.', 'Paragraph not found.')}</p>`}</div>
        <div class="cc-head"><div><h2>${T('Похожие у других авторов', 'Similar passages by other authors')}</h2>
          <p class="cc-n">${nb.length ? T(`${nb.length} ближайших абзацев из других книг; на другом языке — ${xl}.`, `${nb.length} nearest paragraphs from other books; in another language: ${xl}.`) : T('Для этого абзаца похожие не рассчитаны: он короче 20 слов, это заголовок или служебная строка.', 'No similar passages computed: the paragraph is under 20 words, a heading or apparatus.')}</p>
          <p class="small mute">${T('Модель BAAI/bge-m3. Близость темы и формулировок не доказывает заимствования; число — косинусная близость векторов.', 'Model BAAI/bge-m3. Closeness of subject and wording does not prove borrowing; the number is the cosine similarity of vectors.')}</p></div></div>
        <ol class="sm-list">${cards(C, W, nb, {score: T('Косинусная близость векторов абзацев (bge-m3)', 'Cosine similarity of paragraph vectors (bge-m3)'), author: w.author})}</ol>
        ${src ? `<p class="small"><a href="#concordance/meaning?q=${encodeURIComponent(snip(src, 240).replace(/ …$/, ''))}">${T('Искать по смыслу текст этого абзаца (поиск в браузере)', 'Search by meaning with the text of this paragraph (in-browser search)')}</a></p>` : ''}`;
    }
  }

  // ---------------- панель читалки: похожие у других авторов ----------------
  async function similarPanel(el, C, w, pid) {
    const {esc, toH, EN, fmt, get} = C, T = (ru, en) => (EN ? en : ru);
    el.innerHTML = `<p class="small mute">${T('Загрузка…', 'Loading…')}</p>`;
    const [works, nb0] = await Promise.all([get('works.json'), neighbors(w, pid)]);
    const W = Object.fromEntries(works.map((x) => [x.id, x]));
    const nb = (await resolve(nb0)).filter((r) => W[r.w]);
    el.innerHTML = nb.length ? `<p class="small mute">${T(`Абзац ${+pid}: ближайшие по смыслу абзацы других книг (модель bge-m3). Сходство не доказывает заимствования.`, `Paragraph ${+pid}: paragraphs of other books nearest in meaning (bge-m3). Similarity does not prove borrowing.`)}</p>
      <ol class="sm-list sm-mini">${nb.map((r) => { const x = W[r.w]; return `<li><a href="#book-${toH(r.w)}-p${r.p}"><b>${esc(x.label)}</b>, ${T('абз.', 'para.')} ${+r.p}</a> <span class="mute small">${esc(T(...(LANGN[x.lang] || [x.lang, x.lang])))}${x.author === W[w].author ? ' · ' + T('тот же автор', 'same author') : ''} · ${fmt(r.s, 2)}</span><p lang="${esc(x.lang)}">${esc(snip(r.txt, 260))}</p></li>`; }).join('')}</ol>
      <p class="small"><a href="#concordance/meaning?w=${encodeURIComponent(w)}&p=${pad5(+pid)}">${T('Открыть полностью', 'Open in full')} →</a></p>`
      : `<p class="small">${T('Для этого абзаца похожие не рассчитаны: он короче 20 слов, это заголовок или служебная строка.', 'No similar passages computed for this paragraph: it is under 20 words, a heading or apparatus.')}</p>`;
  }

  // ---------------- карта мотивов ----------------
  async function motifs(V, C) {
    const {get, esc, toH, fmt, PER, NAT, EN} = C, T = (ru, en) => (EN ? en : ru);
    const nm = (s) => (EN && window.I18N && I18N.tr ? I18N.tr(String(s ?? '')) || s : s);
    V.innerHTML = `<div class="wrap loading">${T('Загрузка карты…', 'Loading the map…')}</div>`;
    const [works, groups, M, buf] = await Promise.all([get('works.json'), get('groups.json'), J('data/semantic/motifs.json'), BIN('data/semantic/map.bin')]);
    const W = Object.fromEntries(works.map((w) => [w.id, w])), G = Object.fromEntries(groups.map((g) => [g.id, g]));
    const n = M.n, dv = new DataView(buf), PX = new Float32Array(n), PY = new Float32Array(n), PC = new Uint8Array(n), PB = new Uint8Array(n), PG = new Uint32Array(n);
    for (let i = 0; i < n; i++) { const o = i * 10; PG[i] = dv.getUint32(o, true); PX[i] = dv.getUint16(o + 4, true) / 65535; PY[i] = dv.getUint16(o + 6, true) / 65535; PC[i] = dv.getUint8(o + 8); PB[i] = dv.getUint8(o + 9); }
    const BK = M.books.map((id) => W[id]), NB = works.reduce((a, w) => ((a[w.nat] = (a[w.nat] || 0) + 1), a), {});
    const K = M.clusters, name = (c) => (EN ? c.en : c.ru) || c.kw.slice(0, 3).join(', ');
    const q0 = new URLSearchParams(location.hash.split('?')[1] || '');
    const st = {c: q0.has('c') ? +q0.get('c') : -1, g: G[q0.get('g')] && M.peoples[q0.get('g')] ? q0.get('g') : '', col: ['per', 'lang', 'nat'].includes(q0.get('col')) ? q0.get('col') : 'm'};
    // цвета темы: переменные CSS с light-dark() холст не понимает — берём вычисленный цвет пробного элемента
    const probe = document.createElement('i'); probe.style.display = 'none'; document.body.appendChild(probe);
    const CVC = {}, cv = (v) => (CVC[v] ||= (probe.style.color = `var(${v})`, getComputedStyle(probe).color || '#888'));
    const PERK = Object.keys(PER), PCOL = ['--p1', '--p2', '--p3', '--p4', '--p5'].map(cv);
    const LCOL = {en: cv('--acc2'), fr: cv('--p2'), de: cv('--p5')}, OTH = cv('--land2');
    const NATK = Object.entries(works.reduce((a, w) => ((a[w.nat] = (a[w.nat] || 0) + 1), a), {})).sort((a, b) => b[1] - a[1]).map((x) => x[0]);
    const NCOL = {[NATK[0]]: cv('--acc2'), [NATK[1]]: cv('--p2'), [NATK[2]]: cv('--p5'), [NATK[3]]: cv('--p3')};
    const sh = (k) => (k / M.n * 100);
    V.innerHTML = `<section class="band mf" data-noi18n><div class="wrap">
      ${C.crumbs ? C.crumbs([[T('Аналитика', 'Analytics'), '#analytics'], [T('Карта мотивов', 'Map of motifs'), '']], 'motifs') : ''}
      <h1>${T('Карта мотивов', 'Map of motifs')}</h1>
      <p class="lede">${T(`О чём пишут путешественники? ${fmt(M.n)} абзацев корпуса разделены на ${M.k} тематических групп — мотивов — по смыслу текста, независимо от языка. Каждая точка — абзац; близкие по содержанию абзацы лежат рядом. Выберите мотив, чтобы увидеть его ключевые слова, примеры, книги и то, как его доля менялась от периода к периоду, или народ, чтобы увидеть, в каких мотивах о нём пишут.`, `What do the travellers write about? ${fmt(M.n)} paragraphs of the corpus are divided into ${M.k} thematic groups — motifs — by meaning, regardless of language. Each dot is a paragraph; paragraphs close in content lie close together. Choose a motif to see its key words, examples, books and how its share changed from period to period, or a people to see in which motifs it is described.`)}</p>
      <details class="cc-method"><summary>${T('Как построена карта', 'How the map is made')}</summary><ul>
        <li>${T('Векторы абзацев — модель BAAI/bge-m3. Из векторов вычтено среднее по языку текста, иначе группы складывались бы по языкам, а не по темам. Группы найдены методом k-средних (по сжатым до 100 главных компонент векторам), расположение на плоскости — методом UMAP. Расстояния на карте передают близость лишь приблизительно: соседство групп на плоскости не всегда означает их близость.', 'Paragraph vectors come from BAAI/bge-m3. The mean vector of each text language is subtracted, otherwise groups would form by language rather than by subject. Groups are found by k-means (on vectors reduced to 100 principal components); the layout is UMAP. Distances on the map are approximate: neighbouring groups are not always close in meaning.')}</li>
        <li>${T('Ключевые слова — слова, частые в группе и редкие в остальных (c-TF-IDF), отдельно для английских, французских и немецких текстов. Названия мотивов даны исследователями по ключевым словам и примерам; где название не дано, показаны ключевые слова.', 'Key words are words frequent in a group and rare elsewhere (c-TF-IDF), separately for English, French and German texts. Motif names were given by the researchers from key words and examples; where no name is given, key words are shown.')}</li>
        <li>${T('Доля мотива в периоде — доля абзацев периода, отнесённых к мотиву. Она зависит от состава книг периода (например, от числа книг о Дальнем Востоке), поэтому изменения стоит проверять по книгам.', 'The share of a motif in a period is the share of that period’s paragraphs assigned to the motif. It depends on the make-up of the period’s books, so changes should be checked book by book.')}</li>
        <li>${T('Каждый абзац отнесён ровно к одному мотиву, хотя часто говорит о нескольких предметах. Принадлежность к мотиву — эвристика для навигации, а не разметка.', 'Each paragraph is assigned to exactly one motif, though it often treats several subjects. Membership is a navigational heuristic, not annotation.')}</li>
      </ul></details>
      <div class="mf-ctl">
        <label>${T('Цвет точек', 'Colour dots by')} <select id="mfCol">${[['m', T('выбранный мотив', 'selected motif')], ['per', T('период поездки', 'period of journey')], ['lang', T('язык текста', 'language of the text')], ['nat', T('страна автора', 'author’s country')]].map(([v, t]) => `<option value="${v}"${st.col === v ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
        <label>${T('Народ', 'People')} <select id="mfG"><option value="">—</option>${Object.keys(M.peoples).sort((a, b) => M.peoples[b].n - M.peoples[a].n).map((g) => `<option value="${esc(g)}"${st.g === g ? ' selected' : ''}>${esc(EN ? G[g].name_en : G[g].name)} (${fmt(M.peoples[g].n)})</option>`).join('')}</select></label>
        <span class="mf-leg" id="mfLeg"></span>
      </div>
      <div class="mf-grid"><div class="mf-mapw"><canvas id="mfC" aria-label="${T('Карта мотивов: точки — абзацы корпуса', 'Map of motifs: dots are paragraphs of the corpus')}" role="img"></canvas><div class="mf-tip" id="mfTip" hidden></div>
        <div class="mf-zoom"><button id="mfZi" aria-label="${T('Приблизить', 'Zoom in')}">+</button><button id="mfZo" aria-label="${T('Отдалить', 'Zoom out')}">−</button><button id="mfZr" aria-label="${T('Показать всю карту', 'Show the whole map')}">⤢</button></div></div>
        <aside class="mf-side" id="mfS"></aside></div>
      <details class="mf-tbl"><summary>${T('Таблица мотивов', 'Table of motifs')}</summary><div class="tbl-scroll"><table class="dt"><thead><tr><th>№</th><th>${T('Мотив', 'Motif')}</th><th>${T('Абзацев', 'Paragraphs')}</th><th>${T('О Сибири', 'About Siberia')}</th>${PERK.map((k) => `<th title="${esc(nm(PER[k]))}">${esc(nm(k.split(' ').slice(1).join(' ') || k))}</th>`).join('')}<th>${T('Ключевые слова', 'Key words')}</th></tr></thead>
        <tbody>${K.map((c) => `<tr><td>${c.id + 1}</td><td><a href="#" data-c="${c.id}">${esc(name(c))}</a></td><td>${fmt(c.n)}</td><td>${fmt(c.sib / c.n * 100, 0)} %</td>${PERK.map((k) => `<td>${fmt((c.per[k] || 0) / (M.totals.per[k] || 1) * 100, 1)} %</td>`).join('')}<td class="small">${esc(c.kw.slice(0, 8).join(', '))}</td></tr>`).join('')}</tbody></table></div>
        <p class="small mute">${T('Для периодов — доля абзацев периода, отнесённых к мотиву.', 'For periods: the share of the period’s paragraphs assigned to the motif.')}</p></details>
    </div></section>`;
    const $ = (i) => document.getElementById(i), cvs = $('mfC'), ctx = cvs.getContext('2d'), tip = $('mfTip'), side = $('mfS');
    const url = () => { const s = new URLSearchParams(Object.entries({c: st.c >= 0 ? st.c : '', g: st.g, col: st.col === 'm' ? '' : st.col}).filter(([, v]) => v !== '')).toString(); history.replaceState(null, '', '#analytics/motifs' + (s ? '?' + s : '')); };
    // народ: какие абзацы карты о нём (data/evidence/g/<id>.json → книга и номер абзаца → gi)
    let GSET = null;
    async function loadG() {
      GSET = null; if (!st.g) return;
      const [m, ev] = await Promise.all([meta(), J(`data/evidence/g/${st.g}.json`)]);
      const s = new Set(); for (const r of ev.r) { const g = giOf(m, r[0], +r[1]); if (g != null) s.add(g); }
      GSET = new Uint8Array(n); for (let i = 0; i < n; i++) if (s.has(PG[i])) GSET[i] = 1;
    }
    // вид: масштаб и сдвиг
    let vw = {k: 1, x: 0, y: 0}, Wd = 0, Ht = 0, dpr = 1;
    // одинаковый масштаб по осям: карта вписывается в квадрат по меньшей стороне холста
    const sd = () => Math.min(Wd, Ht) - 40;
    const sx = (x) => ((x - 0.5) * vw.k + vw.x) * sd() + Wd / 2, sy = (y) => ((0.5 - y) * vw.k + vw.y) * sd() + Ht / 2;
    function colorOf(i) {
      if (st.col === 'per') return PCOL[PERK.indexOf(BK[PB[i]].period)] || OTH;
      if (st.col === 'lang') return LCOL[BK[PB[i]].lang] || OTH;
      if (st.col === 'nat') return NCOL[BK[PB[i]].nat] || OTH;
      return null;
    }
    function draw() {
      const r = cvs.getBoundingClientRect(); dpr = window.devicePixelRatio || 1; Wd = r.width; Ht = r.height;
      if (cvs.width !== Math.round(Wd * dpr)) { cvs.width = Math.round(Wd * dpr); cvs.height = Math.round(Ht * dpr); }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, Wd, Ht);
      const base = cv('--land2'), acc = cv('--acc'), sel = st.c, hiG = !!GSET, rad = Math.max(1, Math.min(2.6, 0.9 * Math.sqrt(vw.k)));
      // фон: все точки бледно; затем выделенные
      ctx.globalAlpha = st.col === 'm' ? (sel >= 0 || hiG ? 0.22 : 0.36) : (sel >= 0 || hiG ? 0.14 : 0.5);
      const byCol = new Map();
      for (let i = 0; i < n; i++) { const c = st.col === 'm' ? base : colorOf(i); let L = byCol.get(c); if (!L) byCol.set(c, (L = [])); L.push(i); }
      for (const [c, L] of byCol) { ctx.fillStyle = c; for (const i of L) ctx.fillRect(sx(PX[i]) - rad / 2, sy(PY[i]) - rad / 2, rad, rad); }
      if (sel >= 0 || hiG) {
        ctx.globalAlpha = 0.85; const r2 = rad + (hiG ? 1.6 : 0.6);
        for (let i = 0; i < n; i++) { if ((sel >= 0 && PC[i] !== sel) || (hiG && !GSET[i])) continue; ctx.fillStyle = st.col === 'm' ? (hiG && sel < 0 ? cv('--acc2') : acc) : colorOf(i); ctx.fillRect(sx(PX[i]) - r2 / 2, sy(PY[i]) - r2 / 2, r2, r2); }
      }
      ctx.globalAlpha = 1;
      // подписи мотивов
      ctx.font = `600 ${vw.k > 1.6 ? 12.5 : 11.5}px ${getComputedStyle(document.documentElement).getPropertyValue('--sans').trim() || 'sans-serif'}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const placed = [];
      for (const c of [...K].sort((a, b) => (b.id === sel) - (a.id === sel) || b.n - a.n)) {
        const x = sx(c.xy[0] / 65535), y = sy(c.xy[1] / 65535); if (x < 0 || y < 0 || x > Wd || y > Ht) continue;
        const t = name(c), tw = ctx.measureText(t).width + 10, xx = Math.max(tw / 2 + 2, Math.min(Wd - tw / 2 - 2, x)), bx = [xx - tw / 2, y - 9, xx + tw / 2, y + 9];
        if (c.id !== sel && placed.some((p) => !(bx[2] < p[0] || bx[0] > p[2] || bx[3] < p[1] || bx[1] > p[3]))) continue;
        placed.push(bx);
        ctx.fillStyle = cv('--paper'); ctx.globalAlpha = c.id === sel ? 0.95 : 0.78; ctx.fillRect(bx[0], bx[1], tw, 18); ctx.globalAlpha = 1;
        ctx.fillStyle = c.id === sel ? acc : cv('--ink'); ctx.fillText(t, xx, y + 0.5);
      }
      legend();
    }
    function legend() {
      const sw = (c, t) => `<span><i style="background:${c}"></i>${esc(t)}</span>`;
      $('mfLeg').innerHTML = st.col === 'per' ? PERK.map((k, i) => sw(PCOL[i], nm(PER[k]))).join('') : st.col === 'lang' ? [['en', LCOL.en], ['fr', LCOL.fr], ['de', LCOL.de]].map(([l, c]) => sw(c, T(...LANGF[l]))).join('') + sw(OTH, T('другие', 'other'))
        : st.col === 'nat' ? NATK.slice(0, 4).map((k) => sw(NCOL[k], nm(NAT[k] || k))).join('') + sw(OTH, T('другие', 'other'))
        : (st.c >= 0 ? sw(cv('--acc'), T('абзацы мотива', 'paragraphs of the motif')) : '') + (st.g ? sw(st.c >= 0 ? cv('--acc') : cv('--acc2'), T('абзацы о народе', 'paragraphs about the people') + (st.c >= 0 ? T(' в этом мотиве', ' in this motif') : '')) : '');
    }
    // ближайшая точка под курсором (сетка по экрану)
    let grid = null, gridKey = '';
    function pick(mx, my) {
      const key = `${vw.k},${vw.x},${vw.y},${Wd},${Ht}`;
      if (gridKey !== key) { grid = new Map(); for (let i = 0; i < n; i++) { const k = (Math.floor(sx(PX[i]) / 8) << 16) | Math.floor(sy(PY[i]) / 8); let L = grid.get(k); if (!L) grid.set(k, (L = [])); L.push(i); } gridKey = key; }
      let best = -1, bd = 64; const gx = Math.floor(mx / 8), gy = Math.floor(my / 8);
      for (let a = gx - 1; a <= gx + 1; a++) for (let b = gy - 1; b <= gy + 1; b++) for (const i of grid.get((a << 16) | b) || []) { if ((st.c >= 0 && PC[i] !== st.c) || (GSET && !GSET[i] && st.c < 0)) continue; const d = (sx(PX[i]) - mx) ** 2 + (sy(PY[i]) - my) ** 2; if (d < bd) { bd = d; best = i; } }
      return best;
    }
    let drag = null, moved = false;
    cvs.addEventListener('pointerdown', (e) => { drag = {x: e.clientX, y: e.clientY, vx: vw.x, vy: vw.y}; moved = false; cvs.setPointerCapture(e.pointerId); });
    cvs.addEventListener('pointermove', (e) => {
      const r = cvs.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
      if (drag) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.abs(dx) + Math.abs(dy) > 3) moved = true; if (moved) { vw.x = drag.vx + dx / sd(); vw.y = drag.vy + dy / sd(); tip.hidden = true; requestAnimationFrame(draw); return; } }
      const i = pick(mx, my); if (i < 0) { tip.hidden = true; return; }
      const b = BK[PB[i]], c = K[PC[i]];
      tip.innerHTML = `<b>${esc(b.label)}</b> · ${esc(T(...(LANGN[b.lang] || [b.lang, b.lang])))}<br><span>${esc(name(c))}</span>`; tip.hidden = false;
      tip.style.left = Math.min(Wd - 220, mx + 14) + 'px'; tip.style.top = (my + 14) + 'px';
    });
    cvs.addEventListener('pointerup', async (e) => {
      const wasDrag = drag && moved; drag = null; if (wasDrag) return;
      const r = cvs.getBoundingClientRect(), i = pick(e.clientX - r.left, e.clientY - r.top); if (i < 0) return;
      const [R] = await resolve([{gi: PG[i], s: 0}]); const b = W[R.w];
      if (st.c !== PC[i]) { st.c = PC[i]; url(); draw(); motifPanel(); }
      const box = side.querySelector('#mfPara'); if (!box) return;
      box.innerHTML = `<h3>${T('Абзац на карте', 'Paragraph on the map')}</h3><p class="small"><a href="#book-${toH(R.w)}-p${R.p}"><b>${esc(b.label)}</b>, ${T('абз.', 'para.')} ${+R.p}</a> · <a href="#concordance/meaning?w=${encodeURIComponent(R.w)}&p=${R.p}">≈ ${T('похожие', 'similar')}</a></p><p class="mf-q" lang="${esc(b.lang)}">${esc(snip(R.txt, 520))}</p>`;
      box.scrollIntoView({block: 'nearest', behavior: 'smooth'});
    });
    cvs.addEventListener('pointerleave', () => { tip.hidden = true; });
    const zoom = (f, cx = Wd / 2, cy = Ht / 2) => { const k2 = Math.max(1, Math.min(14, vw.k * f)); const f2 = k2 / vw.k;
      const ux = (cx - Wd / 2) / sd(), uy = (cy - Ht / 2) / sd(); vw.x = ux - (ux - vw.x) * f2; vw.y = uy - (uy - vw.y) * f2; vw.k = k2; if (k2 === 1) vw.x = vw.y = 0; draw(); };
    cvs.addEventListener('wheel', (e) => { if (!e.ctrlKey && !e.metaKey && !e.altKey && Math.abs(e.deltaY) < 2) return; e.preventDefault(); const r = cvs.getBoundingClientRect(); zoom(e.deltaY < 0 ? 1.25 : 0.8, e.clientX - r.left, e.clientY - r.top); }, {passive: false});
    $('mfZi').onclick = () => zoom(1.5); $('mfZo').onclick = () => zoom(1 / 1.5); $('mfZr').onclick = () => { vw = {k: 1, x: 0, y: 0}; draw(); };
    $('mfCol').onchange = (e) => { st.col = e.target.value; url(); draw(); };
    $('mfG').onchange = async (e) => { st.g = e.target.value; url(); await loadG(); draw(); st.c >= 0 ? motifPanel() : listPanel(); };
    V.querySelectorAll('.mf-tbl [data-c]').forEach((a) => a.onclick = (e) => { e.preventDefault(); st.c = +a.dataset.c; url(); draw(); motifPanel(); $('mfC').scrollIntoView({behavior: 'smooth', block: 'center'}); });
    const ro = new ResizeObserver(() => draw()); ro.observe(cvs);

    // боковая панель: список мотивов или карточка выбранного
    const pShort = (k) => k.split(' ').slice(1).join(' ') || k;
    const perBars = (vals, mx) => `<div class="mf-per">${PERK.map((k, i) => `<div title="${esc(nm(PER[k]))}: ${fmt(vals[i], 1)} %"><b>${fmt(vals[i], 1)}</b><i style="height:${Math.max(1, vals[i] / (mx || 1) * 82)}%;background:${PCOL[i]}"></i><span>${esc(nm(pShort(k)))}</span></div>`).join('')}</div><p class="small mute">${T('% абзацев периода; в среднем по корпусу', '% of the period’s paragraphs; corpus average')} ${fmt(vals.avg, 1)} %</p>`;
    const perShare = (c) => PERK.map((k) => (c.per[k] || 0) / (M.totals.per[k] || 1) * 100);
    function listPanel() {
      const P = st.g ? M.peoples[st.g] : null;
      const rows = K.map((c) => ({c, v: P ? P.c[c.id] / P.n * 100 : sh(c.n), lift: P ? (P.c[c.id] / P.n) / (c.n / M.n) : 1})).filter((r) => !P || P.c[r.c.id] > 0).sort((a, b) => b.v - a.v);
      const mx = Math.max(...rows.map((r) => r.v));
      side.innerHTML = `<h2>${P ? T(`О ком: ${esc(G[st.g].name)}`, `About: ${esc(G[st.g].name_en)}`) : T('Мотивы', 'Motifs')}</h2>
        <p class="small mute">${P ? T(`${fmt(P.n)} абзацев с упоминанием народа. Доля абзацев в мотиве; ×N — во сколько раз чаще, чем в корпусе в целом.`, `${fmt(P.n)} paragraphs mentioning the people. Share of paragraphs in each motif; ×N — how many times more often than in the corpus as a whole.`) : T('Доля абзацев корпуса. Выберите мотив — на карте или в списке.', 'Share of the paragraphs of the corpus. Choose a motif on the map or in the list.')}</p>
        <ol class="mf-list">${rows.map((r) => `<li><button data-c="${r.c.id}"><span>${esc(name(r.c))}</span><i style="width:${r.v / mx * 100}%"></i><b>${fmt(r.v, 1)} %${P && r.lift >= 1.5 ? ` <em>×${fmt(r.lift, 1)}</em>` : ''}</b></button></li>`).join('')}</ol>
        <div id="mfPara"></div>`;
      side.querySelectorAll('[data-c]').forEach((b) => b.onclick = () => { st.c = +b.dataset.c; url(); draw(); motifPanel(); });
    }
    async function motifPanel() {
      const c = K[st.c]; if (!c) return listPanel();
      const ps = perShare(c), P = st.g ? M.peoples[st.g] : null; ps.avg = sh(c.n);
      const lifts = Object.entries(M.peoples).map(([g, p]) => [g, p.c[c.id] / p.n / (c.n / M.n), p.c[c.id]]).filter((x) => x[2] >= 8).sort((a, b) => b[1] - a[1]).slice(0, 8);
      const books = Object.entries(c.books).slice(0, 8);
      const nats = Object.entries(c.nat).map(([k, v]) => [k, v / (M.totals.nat[k] || 1) * 100]).sort((a, b) => b[1] - a[1]).slice(0, 6);
      side.innerHTML = `<p class="small"><button class="lnk" id="mfBack">← ${T('все мотивы', 'all motifs')}</button></p>
        <h2>${esc(name(c))}</h2>
        <p class="small mute">${T(`Мотив ${c.id + 1} из ${M.k} · ${fmt(c.n)} абзацев (${fmt(sh(c.n), 1)} % корпуса) · о Сибири ${fmt(c.sib / c.n * 100, 0)} %`, `Motif ${c.id + 1} of ${M.k} · ${fmt(c.n)} paragraphs (${fmt(sh(c.n), 1)} % of the corpus) · about Siberia ${fmt(c.sib / c.n * 100, 0)} %`)}${(EN ? c.note_en : c.note) ? `<br>${esc(EN ? c.note_en : c.note)}` : ''}</p>
        ${P ? `<p class="small">${T(`Абзацев о народе «${esc(G[st.g].name)}» в этом мотиве: <b>${fmt(P.c[c.id])}</b> (${fmt(P.c[c.id] / P.n * 100, 1)} % абзацев о нём).`, `Paragraphs about “${esc(G[st.g].name_en)}” in this motif: <b>${fmt(P.c[c.id])}</b> (${fmt(P.c[c.id] / P.n * 100, 1)} % of those about it).`)}</p>` : ''}
        <h3>${T('Ключевые слова', 'Key words')}</h3><p class="mf-kw">${c.kw.map(esc).join(', ')}</p>
        <p class="small mute">${Object.entries(c.kwl).filter(([, v]) => v.length).map(([l, v]) => `<b>${esc(T(...LANGN[l]))}</b> ${v.slice(0, 6).map(esc).join(', ')}`).join(' · ')}</p>
        <h3>${T('Доля в абзацах периода', 'Share of the period’s paragraphs')}</h3>${perBars(ps, Math.max(...ps))}
        <h3>${T('Страны авторов', 'Authors’ countries')} <span class="mf-h3n">${T('доля абзацев страны', 'share of the country’s paragraphs')}</span></h3><ul class="cc-bars">${nats.map(([k, v]) => `<li><span>${esc(nm(NAT[k] || k))} <em class="mute">${T(`${NB[k]} кн.`, `${NB[k]} bk`)}</em></span><i style="width:${v / nats[0][1] * 100}%"></i><b>${fmt(v, 1)} %</b><span></span></li>`).join('')}</ul>${nats.some(([k]) => NB[k] < 3) ? `<p class="small mute">${T('Страны, где меньше трёх книг, отражают манеру отдельных авторов.', 'Countries with fewer than three books reflect individual authors.')}</p>` : ''}
        ${lifts.length ? `<h3>${T('Народы, о которых здесь пишут чаще обычного', 'Peoples written about here more often than usual')}</h3><p class="small">${lifts.map(([g, l, k]) => `<a href="#analytics/motifs?c=${c.id}&g=${esc(g)}">${esc(EN ? G[g].name_en : G[g].name)}</a> ×${fmt(l, 1)} <span class="mute">(${k})</span>`).join(' · ')}</p>` : ''}
        <h3>${T('Книги', 'Books')}</h3><p class="small">${books.map(([w, k]) => W[w] ? `<a href="#book-${toH(w)}">${esc(W[w].label)}</a> <span class="mute">${k}</span>` : '').join(' · ')}</p>
        <h3>${T('Примеры', 'Examples')}</h3><ol class="sm-list sm-mini" id="mfEx"><li class="mute small">${T('Загрузка…', 'Loading…')}</li></ol>
        <p class="small"><a href="#concordance/meaning?q=${encodeURIComponent(name(c))}">${T('Искать по смыслу', 'Search by meaning')}: «${esc(name(c))}»</a></p>
        <div id="mfPara"></div>`;
      $('mfBack').onclick = () => { st.c = -1; url(); draw(); listPanel(); };
      const ex = await resolve(c.ex.slice(0, 5).map((gi) => ({gi, s: 0})));
      const el = $('mfEx'); if (!el || K[st.c] !== c) return;
      el.innerHTML = ex.map((r) => { const x = W[r.w]; return x ? `<li><a href="#book-${toH(r.w)}-p${r.p}"><b>${esc(x.label)}</b>, ${T('абз.', 'para.')} ${+r.p}</a> <span class="mute small">${esc(T(...(LANGN[x.lang] || [x.lang, x.lang])))}</span><p lang="${esc(x.lang)}">${esc(snip(r.txt, 280))}</p></li>` : ''; }).join('');
    }
    await loadG();
    draw(); st.c >= 0 ? motifPanel() : listPanel();
  }

  return {page, motifs, similarPanel, neighbors, _buildTok: buildTok};
})();
