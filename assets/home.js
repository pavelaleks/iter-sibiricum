/* Главная (#home) и страница «О проекте» (#about).
   Общие функции app.js передаются в HomeInit(X).
   Данные главной: data/home_demo.json (pipeline/tools/home_demo.py) — отобранные редакцией примеры «Голоса источника»
   с отрывком, переводом одной фразы, страницей скана (data/home/<книга>-<абзац>.webp), строками конкорданса,
   совместными упоминаниями и наброском проверенных маршрутов для статичной карты.
   Весь текст здесь двуязычный (T), поэтому разделы помечены data-noi18n: словарь интерфейса их не трогает. */
window.HomeInit = (X) => {
  const {V, get, esc, toH, fmt, pl, EN, getRoutes, getV, project, citation, REPO, pad5, PER, getIll, illBy} = X;
  const T = (ru, en) => (EN ? en : ru);
  const LS = {get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* недоступно */ } }};
  const MAIL = 'pavel.alekseev.gasu@gmail.com';
  const enName = (s) => (window.I18N_EN || {})[s] || s;
  const books = (n) => EN ? `${fmt(n)} book${n === 1 ? '' : 's'}` : pl(n, ['книге', 'книгах', 'книгах']);
  const booksN = (n) => EN ? `${fmt(n)} book${n === 1 ? '' : 's'}` : pl(n, ['книга', 'книги', 'книг']);
  const LANGN = {en: ['англ.', 'English'], fr: ['франц.', 'French'], de: ['нем.', 'German']};
  const PERV = ['--p1', '--p2', '--p3', '--p4', '--p5'], PERK = Object.keys(PER);
  const dd = (s) => { const m = String(s || '').match(/^(\d{4})-(\d\d)-(\d\d)/); return m ? (EN ? new Date(s).toLocaleDateString('en-GB', {day: 'numeric', month: 'long', year: 'numeric'}) : `${m[3]}.${m[2]}.${m[1]}`) : ''; };

  // отрывок с выделением: народ (g), место (p), фраза, переведённая ниже (t)
  function marked(x) {
    const n = x.text.length, f = Array.from({length: n}, () => '');
    const put = (a, b, c) => { for (let i = Math.max(0, a); i < Math.min(n, b); i++) if (!f[i].includes(c)) f[i] += c; };
    x.gsp.forEach(([a, b]) => put(a, b, 'g')); x.psp.forEach(([a, b]) => put(a, b, 'p')); if (x.tr) put(x.tr.a, x.tr.b, 't');
    let out = '', i = 0;
    while (i < n) { let j = i; while (j < n && f[j] === f[i]) j++; const s = esc(x.text.slice(i, j)), c = f[i];
      out += c ? `<span class="${[...c].map((k) => 'hm-' + k).join(' ')}">${s}</span>` : s; i = j; }
    return out;
  }
  const forms = (x) => [...new Set(x.gsp.map(([a, b]) => x.text.slice(a, b)))];
  const pforms = (x) => [...new Set(x.psp.map(([a, b]) => x.text.slice(a, b)))];
  const pname = (x) => EN ? (x.pname_en || enName(x.pname)) : x.pname;
  const gname = (x) => EN ? x.gname_en : x.gname;
  // название народа внутри фразы: без пояснения в скобках, «эвенки / эвены» → «эвенки и эвены»
  const gprose = (x) => gname(x).replace(/\s*\([^)]*\)/g, '').replace(' / ', T(' и ', ' and '));
  const ell = (x) => x.more ? '…' : '';
  const paraH = (x) => `#book-${toH(x.w)}-p${pad5(x.pid)}`;
  const iaH = (x) => `https://archive.org/details/${encodeURIComponent(x.scan.ia)}/page/n${x.scan.n - (x.spread ? 1 : 0)}/mode/${x.spread ? '2up' : '1up'}`;
  const trText = (x) => !x.tr ? '' : EN ? (x.lang === 'en' ? '' : x.tr.en || '') : x.tr.ru;

  // ---------- статичная карта (равнопромежуточная проекция, кадр 600×310) ----------
  function mapSVG(D, opt = {}) {
    const lines = Object.entries(D.sketch).map(([w, segs]) => {
      const hi = opt.work === w, c = `var(${PERV[PERK.indexOf(D.per[w])] || '--acc'})`;
      return segs.map((s) => `<polyline points="${s.map((p) => p.join(',')).join(' ')}" fill="none" stroke="${hi ? 'var(--acc)' : opt.work ? 'var(--land2)' : c}" stroke-width="${hi ? 2.6 : opt.work ? 0.8 : 1.1}" stroke-opacity="${hi ? 1 : opt.work ? 0.9 : 0.55}" stroke-linejoin="round"/>`).join('');
    });
    const hiw = opt.work && D.sketch[opt.work] ? lines.splice(Object.keys(D.sketch).indexOf(opt.work), 1) : [];
    const pt = opt.pt ? `<circle cx="${opt.pt[0]}" cy="${opt.pt[1]}" r="11" fill="var(--acc)" fill-opacity=".15"/><circle cx="${opt.pt[0]}" cy="${opt.pt[1]}" r="4.5" fill="var(--acc)" stroke="var(--paper)" stroke-width="1.5"/>
      <text x="${opt.pt[0] + (opt.pt[0] > 470 ? -12 : 12)}" y="${opt.pt[1] - 9}" text-anchor="${opt.pt[0] > 470 ? 'end' : 'start'}" class="hm-mlbl">${esc(opt.label || '')}</text>` : '';
    return `<svg class="hm-map" viewBox="0 0 600 310" role="img" aria-label="${esc(opt.aria || T('Схема маршрутов', 'Route sketch'))}" preserveAspectRatio="xMidYMid meet">
      <rect width="600" height="310" fill="var(--sea)"/><path d="${D.base.land}" fill="var(--land)" stroke="var(--land2)" stroke-width=".7"/>
      <path d="${D.base.rivers}" fill="none" stroke="var(--river)" stroke-width=".55" stroke-opacity=".7"/>${lines.join('')}${hiw.join('')}${pt}</svg>`;
  }
  // совместные упоминания: звезда «народ — три соседа», толщина ребра — число книг
  function coSVG(x) {
    const cx = 300, cy = 120, R = 92, k = x.co.length, mx = Math.max(...x.co.map((c) => c.works), 1);
    const P = x.co.map((c, i) => [cx + (i - (k - 1) / 2) * 190, 40 + (i === 1 ? 0 : 26)]);
    return `<svg class="hm-co" viewBox="0 0 600 220" role="img" aria-label="${esc(T('Сеть совместных упоминаний', 'Co-mention network'))}">
      ${x.co.map((c, i) => `<line x1="${cx}" y1="${cy + 40}" x2="${P[i][0]}" y2="${P[i][1] + 14}" stroke="var(--acc2)" stroke-opacity=".55" stroke-width="${(1.5 + 7 * c.works / mx).toFixed(1)}"/>`).join('')}
      ${x.co.map((c, i) => `<g><circle cx="${P[i][0]}" cy="${P[i][1] + 14}" r="7" fill="var(--acc2)"/><text x="${P[i][0]}" y="${P[i][1] - 2}" text-anchor="middle" class="hm-clbl">${esc(EN ? c.name_en : c.name)}</text><text x="${(cx + P[i][0]) / 2 + (i === 1 ? 26 : 0)}" y="${(cy + 40 + P[i][1] + 14) / 2 + 4}" text-anchor="middle" class="hm-cn">${fmt(c.works)}</text></g>`).join('')}
      <circle cx="${cx}" cy="${cy + 40}" r="11" fill="var(--acc)"/><text x="${cx}" y="${cy + 74}" text-anchor="middle" class="hm-clbl b">${esc(gname(x))}</text></svg>`;
  }

  // ---------- шаги «Разметка текста на примере одного абзаца» ----------
  const gGen = (x) => EN ? 'the ' + gprose(x) : x.gname_gen, gIns = (x) => EN ? 'the ' + gprose(x) : x.gname_ins;
  const STEPS = [
    [T('Абзац', 'Paragraph'), (x) => `<p class="hm-sk">${T('Текст книги получен распознаванием скана и разделён на абзацы. Каждый абзац имеет постоянный адрес, по которому на него можно сослаться.', 'The text was produced from the scanned book by OCR and divided into paragraphs; each paragraph has a permanent address for citation.')}</p>
      <blockquote class="hm-q" lang="${esc(x.lang)}">${esc(x.text)}${ell(x)}</blockquote>
      <p class="small mute">${esc(x.author)}. <i>${esc(x.title)}</i>, ${x.year} · ${T('абзац', 'paragraph')} ${x.pid} · <code>${esc(paraH(x))}</code></p>`],
    [T('Названия', 'Names'), (x) => `<p class="hm-sk">${T('Исторические и иноязычные формы этнонимов и топонимов отмечены в тексте по словарю и сопоставлены с принятыми названиями. Отождествления выполнены редакцией и могут быть оспорены.', 'Historical and foreign-language forms of ethnonyms and place names are marked in the text from a dictionary and matched to standard names. The identifications are made by the editors and are open to challenge.')}</p>
      <blockquote class="hm-q" lang="${esc(x.lang)}">${marked({...x, tr: null})}${ell(x)}</blockquote>
      <ul class="hm-map-l">${forms(x).map((f) => `<li><b class="hm-g">${esc(f)}</b> — <a href="#people-${toH(x.g)}">${esc(gname(x))}</a></li>`).join('')}
      ${pforms(x).length ? `<li><b class="hm-p">${esc(pforms(x).join(', '))}</b> — ${esc(pname(x))}</li>` : ''}</ul>`],
    [T('Место', 'Place'), (x, D) => { const R = D.sketch[x.w], P = esc(pname(x));
      const txt = !x.psp.length
        ? T('В этом абзаце место не названо.', 'No place is named in this paragraph.')
        : x.stop
          ? T(`${P} — <b>остановка маршрута</b>: этот абзац подтверждает, что автор там побывал.`, `${P} is a <b>stop on the route</b>: this paragraph confirms that the author was there.`)
          : x.stop_pid
            ? T(`Место (${P}) в этом абзаце только упомянуто. Остановка маршрута здесь подтверждена другим абзацем книги — <a href="#book-${toH(x.w)}-p${pad5(x.stop_pid)}">№ ${x.stop_pid}</a>.`, `${P} is only mentioned in this paragraph. The stop on the route is confirmed by another paragraph of the book, <a href="#book-${toH(x.w)}-p${pad5(x.stop_pid)}">no. ${x.stop_pid}</a>.`)
            : T(`Место (${P}) в этом абзаце только упомянуто; упоминание не означает, что автор там побывал.`, `${P} is only mentioned in this paragraph, which does not by itself mean the author was there.`);
      return `<p class="hm-sk">${txt}${R ? T(' Проверенный маршрут книги выделен.', ' The book’s verified route is highlighted.') : ''}</p>
      ${mapSVG(D, {work: x.w, pt: x.psp.length ? x.xy : null, label: pname(x), aria: T(`Схема: ${pname(x)} и маршрут книги ${x.label}`, `Sketch: ${pname(x)} and the route of ${x.label}`)})}
      <p class="small mute">${T('Серые линии — другие проверенные маршруты корпуса. Схема упрощена; подробная карта — в <a href="#atlas">атласе</a>.', 'Grey lines are other verified routes in the corpus. The sketch is simplified; the full map is in the <a href="#atlas">atlas</a>.')}</p>`; }],
    [T('Конкорданс', 'Concordance'), (x) => `<p class="hm-sk">${T(`Упоминания народа во всех книгах сведены в конкорданс (ключевое слово в контексте). Упоминания ${esc(gGen(x))} в других книгах:`, `Mentions of a people in all the books are collected in a concordance (key word in context). Mentions of ${esc(gGen(x))} in other books:`)}</p>
      <div class="hm-kwic" role="list">${x.kwic.map((k) => `<a role="listitem" href="#book-${toH(k.w)}-p${pad5(k.pid)}"><span class="l">${esc(k.l)}</span><b>${esc(k.k)}</b><span class="r">${esc(k.r)}</span><span class="s">${esc(k.label)}</span></a>`).join('')}</div>
      <p><a href="#concordance?g=${esc(x.g)}">${T('Все строки в конкордансе', 'All lines in the concordance')}</a></p>`],
    [T('Связи', 'Networks'), (x) => `<p class="hm-sk">${T(`Народы, чаще всего упоминаемые в одном предложении с ${esc(gIns(x))}; цифра — число книг, где есть такие предложения.`, `Peoples most often mentioned in the same sentence as ${esc(gIns(x))}; the figure is the number of books containing such sentences.`)}</p>
      ${x.co.length ? coSVG(x) : ''}
      <p><a href="#links?sel=n:${esc(x.g)}">${T('Открыть в разделе «Связи»', 'Open in Networks')}</a></p>`],
    [T('Сводка', 'Summary'), (x) => `<p class="hm-big">${T(`${esc(gprose(x)).replace(/^./, (c) => c.toUpperCase())} (в источниках — ${esc(forms(x).join(', '))} и другие формы) упоминаются в корпусе ${pl(x.g_mentions, ['раз', 'раза', 'раз'])} в ${books(x.g_works)}.`, `The ${esc(gprose(x))} (in the sources: ${esc(forms(x).join(', '))} and other forms) are mentioned ${fmt(x.g_mentions)} times in ${books(x.g_works)} of the corpus.`)}</p>
      <p class="hm-sk">${T('Отсюда можно перейти к карточке народа и к полному тексту абзаца.', 'From here you can go to the profile of the people and to the full paragraph.')}</p>
      <p class="hm-acts"><a class="btn primary" href="#people-${toH(x.g)}">${T('Карточка народа', 'Profile of the people')}</a> <a class="btn ghost" href="${paraH(x)}">${T('Абзац в книге', 'Paragraph in the book')}</a></p>`]];

  // ---------- наблюдения корпуса ----------
  const PSHORT = EN ? ['before 1855', '1856–80', '1881–1904', '1905–17', '1918–30'] : ['до 1855', '1856–80', '1881–1904', '1905–17', '1918–30'];
  // столбики по пяти периодам (одна или две серии); подписи периодов под осью
  function perBars(series, opt = {}) {
    const w = opt.w || 300, h = 96, top = 14, bot = 22, n = 5, gw = w / n, k = series.length, bw = Math.min(20, (gw - 14) / k);
    const mx = opt.max || Math.max(...series.flatMap((s_) => s_.v), ...(opt.ci || []).map((c) => c[1]), 1e-9);
    const bars = series.map((s_, j) => s_.v.map((v, i) => { const bh = (h - top - bot) * v / mx, x = i * gw + gw / 2 - (k * bw) / 2 + j * bw, y = h - bot - bh;
      return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${(bw - 2).toFixed(1)}" height="${Math.max(0.8, bh).toFixed(1)}" fill="${s_.c}"><title>${esc(PSHORT[i])}: ${esc(s_.t ? s_.t(i) : String(v))}</title></rect>${opt.lab && j === 0 && k === 1 ? `<text x="${(x + bw / 2 - 1).toFixed(1)}" y="${(y - 3).toFixed(1)}" text-anchor="middle" class="hm-bv">${esc(opt.lab(v, i))}</text>` : ''}`; }).join('')).join('');
    const sc = (v) => h - bot - (h - top - bot) * v / mx;
    const ci = (opt.ci || []).map(([lo, hi], i) => hi > lo ? `<line x1="${(i * gw + gw / 2 - 1).toFixed(1)}" x2="${(i * gw + gw / 2 - 1).toFixed(1)}" y1="${sc(lo).toFixed(1)}" y2="${sc(hi).toFixed(1)}" stroke="var(--ink)" stroke-width="1"/><line x1="${(i * gw + gw / 2 - 5).toFixed(1)}" x2="${(i * gw + gw / 2 + 3).toFixed(1)}" y1="${sc(hi).toFixed(1)}" y2="${sc(hi).toFixed(1)}" stroke="var(--ink)"/><line x1="${(i * gw + gw / 2 - 5).toFixed(1)}" x2="${(i * gw + gw / 2 + 3).toFixed(1)}" y1="${sc(lo).toFixed(1)}" y2="${sc(lo).toFixed(1)}" stroke="var(--ink)"/>` : '').join('');
    const axis = PSHORT.map((l, i) => `<text x="${(i * gw + gw / 2).toFixed(1)}" y="${h - 6}" text-anchor="middle" class="hm-bx">${esc(l)}</text>`).join('');
    return `<svg class="hm-bars" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(opt.aria || '')}"><line x1="0" x2="${w}" y1="${h - bot}" y2="${h - bot}" stroke="var(--line)"/>${bars}${ci}${axis}</svg>`
      + (series.length > 1 ? `<p class="hm-leg">${series.map((s_) => `<span><i style="background:${s_.c}"></i>${esc(s_.name)}</span>`).join('')}</p>` : '');
  }
  // горизонтальные полосы: подпись — число
  const hbars = (rows) => { const mx = Math.max(...rows.map((r) => r[1]), 1);
    return `<ul class="hm-hb">${rows.map(([l, v, href]) => `<li><span class="l">${href ? `<a href="${href}">${esc(l)}</a>` : esc(l)}</span><span class="b"><i style="width:${(100 * v / mx).toFixed(1)}%"></i></span><span class="v">${fmt(v)}</span></li>`).join('')}</ul>`; };
  function findingsHTML(F, X, D, routesN) {
    if (!F) return '';
    const sh = (r) => r[1] ? r[0] / r[1] : 0, pct = (r) => `${Math.round(100 * sh(r))}%`;
    const ofB = (a, b) => T(`${a} из ${b} ${b % 10 === 1 && b % 100 !== 11 ? 'книги' : 'книг'}`, `${a} of ${b} books`);
    const cityT = (r) => (i) => ofB(r[i][0], r[i][1]);
    const C1 = 'var(--acc)', C2 = 'var(--acc2)';
    const V = F.cities.vladivostok, Tb = F.cities.tobolsk, Pp = F.polit, N = F.ngram;
    const card = (cls, h, hyp, chart, text, links) => `<article class="hm-fc ${cls}"><h3>${h}${hyp ? ` <i class="hm-hyp">(${T('гипотеза', 'hypothesis')})</i>` : ''}</h3><div class="hm-fch">${chart}</div><div class="hm-fct"><p>${text}</p><p class="hm-fl">${links}</p></div></article>`;
    const out = [];
    out.push(card('wide', T('Тобольск и Владивосток в книгах разных периодов', 'Tobolsk and Vladivostok in books of different periods'), false,
      perBars([{v: Tb.map(sh), c: C2, name: T('Тобольск', 'Tobolsk'), t: cityT(Tb)}, {v: V.map(sh), c: C1, name: T('Владивосток', 'Vladivostok'), t: cityT(V)}], {max: 1, w: 420, aria: T('Доля книг, где назван город, по периодам', 'Share of books naming the city, by period')}),
      T(`Доля книг, где город назван не менее двух раз. Тобольск назван в ${ofB(Tb[0][0], Tb[0][1])} о поездках до 1855 г. и в ${ofB(Tb[3][0], Tb[3][1])} о поездках 1905–1917 гг. Владивосток (основан в 1860 г.) назван в ${ofB(V[2][0], V[2][1])} о поездках 1881–1904 гг. Вероятная причина — смена путей: Транссибирская магистраль прошла южнее Тобольска, а во Владивосток приходили пароходы из Европы и японских портов.`,
        `Share of books naming the city at least twice. Tobolsk is named in ${Tb[0][0]} of ${Tb[0][1]} books on journeys before 1855 and in ${Tb[3][0]} of ${Tb[3][1]} books on journeys of 1905–1917. Vladivostok (founded 1860) is named in ${V[2][0]} of ${V[2][1]} books on journeys of 1881–1904. The likely reason is a change of routes: the Trans-Siberian Railway bypassed Tobolsk to the south, while steamers from Europe and Japan called at Vladivostok.`),
      `<a href="#concordance?pl=vladivostok">${T('Владивосток в текстах', 'Vladivostok in the texts')}</a> · <a href="#concordance?pl=tobolsk">${T('Тобольск в текстах', 'Tobolsk in the texts')}</a>`));
    out.push(card('', T('Политическая ссылка в книгах 1881–1904 гг.', 'Political exile in books of 1881–1904'), false,
      perBars([{v: Pp.map(sh), c: C1, t: cityT(Pp)}], {max: 1, lab: (v) => `${Math.round(100 * v)}%`, aria: T('Доля книг, где названы политические ссыльные', 'Share of books naming political exiles')}),
      T(`Политические ссыльные названы в ${ofB(Pp[2][0], Pp[2][1])} о поездках 1881–1904 гг. (${pct(Pp[2])}) и в ${ofB(Pp[0][0], Pp[0][1])} о поездках до 1855 г. (${pct(Pp[0])}). В эти годы сибирская ссылка широко обсуждалась в европейской и американской печати; на Дж. Кеннана, автора книги «Siberia and the Exile System» (1891), ссылаются ${pl(F.kennan, ['книга', 'книги', 'книг'])} корпуса.`,
        `Political exiles are named in ${Pp[2][0]} of ${Pp[2][1]} books on journeys of 1881–1904 (${pct(Pp[2])}) and in ${Pp[0][0]} of ${Pp[0][1]} books on journeys before 1855 (${pct(Pp[0])}). In these years Siberian exile was widely discussed in the European and American press; George Kennan, author of <i>Siberia and the Exile System</i> (1891), is cited in ${fmt(F.kennan)} books of the corpus.`),
      `<a href="#concordance?g=political_exiles">${T('Политические ссыльные в текстах', 'Political exiles in the texts')}</a>`));
    out.push(card('', T('Convicts и settlers в английских текстах', 'Convicts and settlers in English texts'), false,
      perBars([{v: N.convicts, c: C2, name: 'convicts', t: (i) => T(`${N.convicts[i]} на млн слов`, `${N.convicts[i]} per million words`)}, {v: N.settlers, c: C1, name: 'settlers', t: (i) => T(`${N.settlers[i]} на млн слов`, `${N.settlers[i]} per million words`)}], {aria: T('Частота слов convicts и settlers по периодам', 'Frequency of convicts and settlers by period')}),
      T(`В английских абзацах о Сибири из книг, изданных в 1881–1904 гг., слово <i>convicts</i> встречается втрое чаще, чем <i>settlers</i> (${N.convicts[2]} и ${N.settlers[2]} на миллион слов), в книгах, изданных в 1905–1917 гг., — почти одинаково часто (${N.convicts[3]} и ${N.settlers[3]}). Слово-маркер каторги перестаёт преобладать; насколько это отражает перемену в образе Сибири, нужно проверять по контекстам.`,
        `In English paragraphs on Siberia from books published in 1881–1904, <i>convicts</i> is three times as frequent as <i>settlers</i> (${N.convicts[2]} and ${N.settlers[2]} per million words); in books published in 1905–1917 the two are almost equally frequent (${N.convicts[3]} and ${N.settlers[3]}). The marker of penal servitude no longer predominates; whether this reflects a changing image of Siberia must be checked in context.`),
      `<a href="#analytics-ngram">${T('Частоты слов по годам', 'Word frequencies by year')}</a>`));
    const E = X.ext || [];
    if (X.e0 && X.e3) out.push(card('', T('Мотив вымирания', 'The motif of extinction'), true,
      perBars([{v: E.map((r) => r.share), c: C1, t: (i) => `${X.pc(E[i].share)}% (${X.pc(E[i].lo)}–${X.pc(E[i].hi)}%), ${E[i].works} ${T('кн.', 'books')}`}], {ci: E.map((r) => [r.lo, r.hi]), aria: T('Доля абзацев с мотивом вымирания по периодам, с 95-процентными интервалами', 'Share of paragraphs with the extinction motif by period, with 95% intervals')})
        + `<span class="hm-note">${T('Столбик — доля абзацев, отрезок — 95-процентный доверительный интервал.', 'Bar: share of paragraphs; line: 95% confidence interval.')}</span>`,
      T(`Слова-маркеры этого мотива (<i>dying out</i>, <i>extinct</i>, <i>aussterben</i>, <i>s’éteindre</i> и др.) есть в ${X.pc(X.e0.share)}% абзацев о коренных народах в книгах о поездках до 1855 г. и в ${X.pc(X.e3.share)}% — в книгах о поездках 1881–1904 гг.; интервалы не пересекаются. Для 1905–1917 гг. оценка ненадёжна (${X.pc(X.e4.lo)}–${X.pc(X.e4.hi)}%), в четырёх книгах о поездках 1918–1930 гг. мотива нет. Точность слов-маркеров (доля верных срабатываний) пока не измерена на проверенной вручную выборке.`,
        `Marker words of the motif (<i>dying out</i>, <i>extinct</i>, <i>aussterben</i>, <i>s’éteindre</i> and others) occur in ${X.pc(X.e0.share)}% of paragraphs on indigenous peoples in books on journeys before 1855 and in ${X.pc(X.e3.share)}% in books on journeys of 1881–1904; the intervals do not overlap. For 1905–1917 the estimate is unreliable (${X.pc(X.e4.lo)}–${X.pc(X.e4.hi)}%); the four books on journeys of 1918–1930 do not contain the motif. The precision of the marker words has not yet been measured on a hand-checked sample.`),
      `<a href="#analytics-disc">${T('Дискурсы по периодам', 'Discourses by period')}</a>`));
    out.push(card('', T('Предшественники, на которых ссылаются', 'Predecessors cited'), false,
      hbars(F.auth.map((a) => [EN ? a.en : a.ru, a.books])),
      T(`Число книг корпуса, где названа фамилия предшественника (поиск по фамилии; однофамильцы, например генерал П. Н. Врангель, исключены не во всех случаях). Чаще других называют П. С. Палласа, руководителя одного из отрядов Академических экспедиций 1768–1774 гг. Кроме того, выявлено ${fmt(F.reuse)} пар абзацев с совпадающими фрагментами текста: цитаты, самоповторы, издательские объявления и заимствования без указания источника.`,
        `Number of books in the corpus that give the predecessor’s surname (a surname search; namesakes such as General P. N. Wrangel are not excluded in every case). P. S. Pallas, leader of one of the detachments of the Academy expeditions of 1768–1774, heads the list. In addition, ${fmt(F.reuse)} pairs of paragraphs share passages of text: quotations, self-repetition, publishers’ advertisements and borrowings without acknowledgement.`),
      `<a href="#links?m=i">${T('Ссылки и общие отрывки', 'References and shared passages')}</a>`));
    out.push(card('', T('Народы, названные в одном предложении', 'Peoples named in the same sentence'), false,
      hbars(F.pairs.map((p) => [`${F.gnames[p.a][EN ? 1 : 0]} — ${F.gnames[p.b][EN ? 1 : 0]}`, p.books, `#concordance?g=${p.a}&g2=${p.b}`])),
      T(`Число книг, где пара народов названа в одном предложении. Чаще всего с русскими упоминаются китайцы (${F.pairs[0].books} книга) и татары (${F.pairs[1].books}). Контексты этих упоминаний собраны в конкордансе.`.replace(/\((\d+) книга\)/, (m, n) => `(${pl(+n, ['книга', 'книги', 'книг'])})`),
        `Number of books in which the pair of peoples is named in one sentence. The Russians are most often mentioned together with the Chinese (${F.pairs[0].books} books) and the Tatars (${F.pairs[1].books}). The contexts of these mentions are collected in the concordance.`),
      `<a href="#links">${T('Сеть совместных упоминаний', 'Co-mention network')}</a>`));
    out.push(`<a class="hm-fc hm-mapcard" href="#atlas"><h3>${T('Маршруты путешествий', 'Travel routes')}</h3>${mapSVG(D, {aria: T('Схема маршрутов корпуса', 'Sketch of the routes of the corpus')})}<span class="hm-per">${PERK.map((k, i) => `<span><i style="background:var(${PERV[i]})"></i>${esc(PSHORT[i])}</span>`).join('')}</span><span class="hm-mapc-d">${T(`Маршруты ${fmt(routesN)} книг; остановки автоматически сверены с абзацами источника. Открыть атлас`, `Routes from ${fmt(routesN)} books; stops automatically checked against paragraphs of the source. Open the atlas`)}</span></a>`);
    return out.join('');
  }

  async function home() {
    // 06.12.2026: главная показывается после четырёх небольших файлов (~60 КБ в gzip): пример из источника, книги, проект, обновления.
    // Остальное (аналитика, маршруты, народы и места для поиска, иллюстрации) догружается в фоне и дорисовывает свои блоки;
    // иллюстрации — только когда их полоса подходит к экрану. Раньше первый показ ждал 10 файлов (~680 КБ).
    const [D, works, P, CL] = await Promise.all([get('home_demo.json'), get('works.json'), project(), get('changelog.json').catch(() => [])]);
    const langs = new Set(works.map((w) => w.lang)).size, wordsSib = works.reduce((a, w) => a + (w.words_sib || 0), 0);
    const pc = (v) => fmt(100 * v, 1);
    const rN = (n) => `<span class="hm-n" data-n="${n}">…</span>`;   // число, которое появится после фоновой загрузки
    const EX = D.examples;
    // пример выбирается случайно, но не повторяет предыдущее посещение
    let cur = Math.floor(Math.random() * EX.length); const last = +LS.get('is:hm');
    if (EX.length > 1 && cur === last) cur = (cur + 1) % EX.length;
    LS.set('is:hm', cur);
    const upd = CL.length ? CL[0].date : '';
    const ds = (P.datasets || [])[0];
    const Q = [
      [T('Тексты', 'Texts'), [
        [T('Народы Сибири в описаниях путешественников', 'The peoples of Siberia in travellers’ accounts'), '#peoples', T('Карточки народов с цитатами', 'Profiles of peoples with quotations')],
        [T(`Полные тексты: ${booksN(works.length)} на ${langs} языках`, `Full texts: ${booksN(works.length)} in ${langs} languages`), '#library', T('Библиотека; у каждого абзаца постоянная ссылка', 'Library; every paragraph has a permanent link')],
        [T('Иллюстрации: гравюры и фотографии', 'Illustrations: engravings and photographs'), '#illustrations', T('Из книг корпуса', 'From the books of the corpus')]]],
      [T('Поиск и сравнение', 'Search and comparison'), [
        [T('Поиск слова, имени или названия по всем текстам', 'Search for a word, name or place in all texts'), '#concordance?m=w', T('Конкорданс', 'Concordance')],
        [T('Шаманское камлание на всех языках корпуса', 'A shaman’s ritual in all languages of the corpus'), '#concordance/meaning?t=shaman', T('Поиск по смыслу: готовые подборки по 48 темам', 'Search by meaning: ready-made collections on 48 topics')],
        [T('О чём пишут путешественники: карта мотивов', 'What travellers write about: the map of motifs'), '#analytics/motifs', T('40 тем по смыслу текста, по периодам и народам', '40 topics by meaning, by period and people')],
        [T('Якуты и русские в одном абзаце', 'The Sakha and the Russians in the same paragraph'), '#concordance?g=sakha&g2=russian', T('Пример сравнения в конкордансе', 'An example comparison in the concordance')],
        [T('Маршруты путешествий', 'Travel routes'), '#atlas', T(`Маршруты ${rN('routes')} книг; каждая остановка автоматически сверена с абзацем источника`, `Routes from ${rN('routes')} books; every stop automatically checked against a paragraph of the source`)],
        [T('Буряты и соседние народы: совместные упоминания', 'The Buryats and neighbouring peoples: co-mentions'), '#links?sel=n:buryat', T('Сеть совместных упоминаний', 'Co-mention network')],
        [T('Заимствования и общие отрывки', 'Borrowings and shared passages'), '#links?m=i', T('Ссылки на предшественников', 'References to predecessors')]]],
      [T('Данные и метод', 'Data and method'), [
        [T('Метод и его ограничения', 'Method and its limitations'), '#method', T('Этапы работы и проверки', 'Workflow and checks')],
        [T('Скачать данные', 'Download the data'), '#data', T('Тексты, таблицы и маршруты; DOI', 'Texts, tables and routes; DOIs')],
        [T('Исходный код и история изменений', 'Source code and change history'), REPO, 'GitHub'],
        [T('Публикации по проекту', 'Publications of the project'), '#library/project', T('Статьи коллектива', 'Articles by the team')]]]];
    V.innerHTML = `<div data-noi18n>
    <section class="wrap hm-hero">
      <div class="hm-lead">
        <p class="hm-kick">${T('Проект Российского научного фонда <a href="https://rscf.ru/project/25-28-20397/">№ 25-28-20397</a> · Горно-Алтайский государственный университет', 'Russian Science Foundation <a href="https://rscf.ru/project/25-28-20397/">project No. 25-28-20397</a> · Gorno-Altaisk State University')}</p>
        <h1>${T('Сибирь глазами европейских путешественников, 1800–1930', 'Siberia through the eyes of European travellers, 1800–1930')}</h1>
        <p class="purpose">${T(`Народы и межнациональные отношения в ${fmt(works.length)} травелогах на ${langs} языках: полные тексты (${fmt(wordsSib / 1e6, 1)} млн слов в абзацах о Сибири), маршруты путешествий, сведения о народах и социальных группах, открытые наборы данных. Каждая цитата, место и остановка маршрута снабжены ссылкой на абзац источника.`, `Peoples and interethnic relations in ${fmt(works.length)} travelogues in ${langs} languages: full texts (${fmt(wordsSib / 1e6, 1)} million words in paragraphs on Siberia), travel routes, information on peoples and social groups, and open datasets. Every quotation, place and route stop carries a link to a paragraph of the source.`)}</p>
        <div class="finder">
          <label for="q" class="sr">${T('Поиск по ресурсу', 'Search the resource')}</label>
          <input id="q" type="search" placeholder="${esc(T('Автор, книга, народ, место или тема', 'Author, book, people, place or topic'))}" autocomplete="off" aria-describedby="qhint">
          <span class="hm-qex mute small">${T('Например: Lansdell, буряты, Иркутск, гостеприимство якутов', 'For example: Lansdell, Buryats, Irkutsk, hospitality of the Yakuts')}</span><span id="qhint" class="sr">${T('Результаты появятся ниже; стрелка вниз переходит к ним.', 'Results appear below; press the down arrow to move to them.')}</span>
          <ul id="qres" class="qres" hidden></ul><p id="qlive" class="sr" aria-live="polite"></p>
        </div>
        <nav class="hm-entry" aria-label="${T('Основные разделы', 'Main sections')}">
          <a href="#atlas"><b>${T('Атлас путешествий', 'Atlas of journeys')}</b><span>${T(`Маршруты ${rN('routes')} книг на карте, по годам и периодам`, `Routes from ${rN('routes')} books on the map, by year and period`)}</span></a>
          <a href="#peoples"><b>${T('Народы', 'Peoples')}</b><span>${T(`Народов и групп в корпусе: ${rN('groups')}. Цитаты, частоты, ареалы`, `${rN('groups')} peoples and groups: quotations, frequencies, areas`)}</span></a>
          <a href="#library"><b>${T('Библиотека', 'Library')}</b><span>${T(`${booksN(works.length)} на ${langs} языках: читать с картой и сканом`, `${booksN(works.length)} in ${langs} languages: read with the map and the scan`)}</span></a>
          <a href="#data"><b>${T('Данные', 'Data')}</b><span>${T('Открытые наборы с DOI, код, как цитировать', 'Open datasets with DOIs, code, how to cite')}</span></a>
        </nav>
      </div>
      <article class="hm-voice" id="voice" aria-labelledby="voiceH"></article>
    </section>
    <section class="band hm-sem" aria-labelledby="semH"><div class="wrap">
      <h2 id="semH">${T('Поиск по смыслу — на всех языках корпуса', 'Search by meaning — in all languages of the corpus')}</h2>
      <p class="hm-sub">${T('Языковая модель сопоставляет абзацы по содержанию, а не по словам: русский запрос находит описания на английском, французском и немецком, даже если нужных слов в них нет. Набирайте тему в строке поиска выше или начните с этих входов.', 'A language model matches paragraphs by content rather than by words: a Russian or English query finds descriptions in English, French and German even when they share no word with it. Type a topic in the search box above or start here.')}</p>
      <div class="hm-semg">
        <a href="#concordance/meaning?t=yakut_hospitality"><b>${T('Готовые подборки по 48 темам', 'Ready-made collections on 48 topics')}</b><span>${T('Например, «гостеприимство якутов»: 40 абзацев на английском, немецком, итальянском — от Эрмана до Стадлинга.', 'For example, “hospitality of the Yakuts”: 40 paragraphs in English, German, Italian — from Erman to Stadling.')}</span><em>${T('Открыть подборку', 'Open the collection')} →</em></a>
        <a href="#concordance/meaning?w=lansdell1883&p=00985"><b>${T('Похожие места у других авторов', 'Similar passages by other authors')}</b><span>${T('К каждому абзацу — десять самых близких по смыслу из других книг. Например, Якутск у Лансделла и ещё у девяти путешественников. В читалке: номер абзаца → «≈ Похожие».', 'For every paragraph, the ten closest in meaning from other books. For example, Yakutsk in Lansdell and in nine other travellers. In the reader: paragraph number → “≈ Similar”.')}</span><em>${T('Посмотреть пример', 'See an example')} →</em></a>
        <a href="#analytics/motifs"><b>${T('Карта мотивов', 'Map of motifs')}</b><span>${T('Все абзацы корпуса в 40 темах: шаманы и ламы, ссылка, тракт, торговля, охота. Выберите народ — увидите, в каких темах о нём пишут.', 'All paragraphs of the corpus in 40 topics: shamans and lamas, exile, the post road, trade, hunting. Choose a people to see the topics in which it appears.')}</span><em>${T('Открыть карту', 'Open the map')} →</em></a>
      </div>
      <p class="small mute">${T('Это инструмент поиска материала, а не подсчёта: выдача зависит от модели. Как это устроено и насколько точно —', 'It is a tool for finding material, not for counting: results depend on the model. How it works and how precise it is —')} <a href="#method">${T('в разделе «Метод»', 'see “Method”')}</a>.</p>
    </div></section>
    <section class="band hm-qs"><div class="wrap">
      <h2>${T('С чего начать', 'Where to start')}</h2>
      <div class="hm-qgrid">${Q.map(([h, items], qi) => `<div class="hm-qcol"><h3>${window.ICO ? ICO[['texts', 'find', 'data'][qi]] || '' : ''}${h}</h3><ul>${items.map(([q, href, d]) => `<li><a href="${esc(href)}"${href.startsWith('http') ? ' rel="noopener"' : ''}><span class="q">${q}</span><span class="d">${d}</span></a></li>`).join('')}</ul></div>`).join('')}</div>
    </div></section>
    <section class="band alt"><div class="wrap">
      <div class="sechead"><h2 id="stepsH">${T('Разметка текста на примере одного абзаца', 'Annotation of the text: one paragraph as an example')}</h2><button type="button" class="hm-play" id="hmPlay" aria-pressed="false">${T('Показать последовательно', 'Play through')}</button></div>
      <p class="mute hm-sub" id="stepsSub"></p>
      <div class="hm-steps">
        <div class="hm-tabs" role="tablist" aria-labelledby="stepsH">${STEPS.map(([t], i) => `<button type="button" role="tab" id="hmT${i}" aria-controls="hmP" aria-selected="${i ? 'false' : 'true'}" tabindex="${i ? -1 : 0}"><span class="n">${i + 1}</span>${t}</button>`).join('')}</div>
        <div class="hm-panel" role="tabpanel" id="hmP" aria-labelledby="hmT0" tabindex="0"></div>
      </div>
    </div></section>
    <section class="band hm-ill"><div class="wrap">
      <div class="sechead"><h2>${T('Иллюстрации из книг', 'Illustrations from the books')}</h2><span><button type="button" id="hmIllMore">${T('Другие', 'Show others')}</button> <a href="#illustrations">${T('Все иллюстрации', 'All illustrations')}</a></span></div>
      <div class="hm-illg" id="hmIll" aria-live="polite"></div>
    </div></section>
    <section class="band alt"><div class="wrap">
      <div class="sechead"><h2>${T('Что видно в корпусе', 'What the corpus shows')}</h2><a href="#analytics">${T('Аналитика', 'Analytics')}</a></div>
      <p class="mute hm-sub">${T('Предварительные наблюдения по данным корпуса; каждое можно проверить по абзацам, на которых оно основано.', 'Preliminary observations from the corpus data; each can be checked against the paragraphs on which it rests.')}</p>
      <div class="hm-find" id="hmFind" aria-busy="true"><p class="mute">${T('Загрузка…', 'Loading…')}</p></div>
    </div></section>
    <section class="band hm-proj"><div class="wrap">
        <h2>${T('Работа продолжается', 'Work in progress')}</h2>
        <p>${T('В библиотеку добавляются новые книги и журнальные публикации, эксперты проверяют разметку народов, мест и маршрутов. Наборы данных хранятся в открытом архиве <a href="https://zenodo.org/communities/iter-sibiricum">Zenodo</a>: каждое обновление выходит там отдельной версией со своим DOI, а прежние версии не меняются и остаются доступны. Поэтому числа, на которые сослалась статья, всегда можно проверить по той версии, с которой она работала. Об ошибках, недостающих источниках и предложениях о совместной работе просим писать руководителю проекта (см. <a href="#about?s=join">«О проекте»</a>).', 'New books and periodical pieces are being added to the library, and experts are reviewing the annotation of peoples, places and routes. The datasets are kept in the open archive <a href="https://zenodo.org/communities/iter-sibiricum">Zenodo</a>: each update is released there as a separate version with its own DOI, while earlier versions stay unchanged and available. Figures cited in a publication can therefore always be checked against the version it used. Please write to the project leader about errors, missing sources or proposals for joint work (see <a href="#about?s=join">About the project</a>).')}</p>
        <p class="name-note hm-name">${T('Название <i class="nm">Iter Sibiricum</i> означает «сибирское путешествие»: латинским словом <i>iter</i> называли и путешествие, и его описание (ср. <i>Iter Lapponicum</i> К. Линнея: путешествие 1732 г., впервые издано в английском переводе в 1811 г.).', 'The name <i class="nm">Iter Sibiricum</i> means “Siberian journey”: the Latin word <i>iter</i> was used both for a journey and for its written account (cf. Linnaeus’s <i>Iter Lapponicum</i>: journey of 1732, first published in English translation in 1811).')}</p>
        <p class="hm-ver">${ds ? `${T('Данные', 'Data')} v${esc(P.version || '1.0')} · <a href="https://doi.org/${esc(ds.doi)}">DOI ${esc(ds.doi)}</a>` : ''}${upd ? ` · ${T('сайт обновлён', 'site updated')} ${dd(upd)}` : ''} · <a href="#about?s=news">${T('Обновления', 'Updates')}</a></p>
    </div></section></div>`;

    // ---------- поиск ----------
    // указатель поиска: книги сразу, народы и места — по мере загрузки (см. фоновую загрузку ниже)
    const IDX = works.map((w) => ({t: w.author + ' — ' + w.label, k: (w.author + ' ' + w.label + ' ' + (w.nat_ru || '') + ' ' + (w.title || '')).toLowerCase(), h: '#book-' + toH(w.id), c: T('книга', 'book')}));
    const addIdx = (groups, places) => { IDX.push(...groups.map((g) => ({t: EN ? g.name_en : g.name, k: (g.name + ' ' + g.name_en + ' ' + (g.forms || []).map((f) => f[0] || f).join(' ')).toLowerCase(), h: '#people-' + toH(g.id), c: T('народ', 'people')})),
      ...places.map((p) => ({t: EN ? enName(p.name) : p.name, k: (p.name + ' ' + enName(p.name)).toLowerCase(), h: '#concordance?pl=' + p.id, c: T('место', 'place')}))); };
    const qi = document.getElementById('q'), qr = document.getElementById('qres');
    const showQ = (on) => { qr.hidden = !on; };
    qi.addEventListener('input', () => { const v = qi.value.trim().toLowerCase(); if (v.length < 2) { showQ(false); return; }
      const sc = (x) => (x.k.startsWith(v) ? 0 : x.k.includes(' ' + v) ? 1 : 2);
      const R = IDX.filter((x) => x.k.includes(v)).sort((a, b) => sc(a) - sc(b)).slice(0, 7);
      const raw = qi.value.trim(), qq = encodeURIComponent(raw);
      // поиск в самих текстах: по смыслу (на всех языках) и точный — всегда в конце списка
      const TX = raw.length >= 3 ? [{t: T(`«${raw}» — по смыслу во всех текстах`, `“${raw}” — by meaning in all texts`), h: '#concordance/meaning?q=' + qq, c: T('на всех языках', 'all languages')},
        {t: T(`«${raw}» — слова в текстах`, `“${raw}” — words in the texts`), h: '#concordance?m=w&q=' + qq, c: T('точный поиск', 'exact search')}].filter((x, i) => !i || !/[а-яё]/i.test(raw)) : [];   // тексты корпуса не на русском: точный поиск кириллицей бесполезен
      document.getElementById('qlive').textContent = R.length ? T(`Найдено: ${R.length}`, `${R.length} found`) : T('Ничего не найдено', 'Nothing found');
      qr.innerHTML = R.concat(TX).length ? R.map((x) => `<li><a href="${x.h}"><span>${esc(x.t)}</span><span class="mute small">${x.c}</span></a></li>`).join('')
        + TX.map((x, i) => `<li class="qtx${i ? '' : ' first'}"><a href="${x.h}"><span>${esc(x.t)}</span><span class="mute small">${x.c}</span></a></li>`).join('')
        : `<li class="mute small" style="padding:10px 14px">${T('Наберите ещё букву', 'Type one more letter')}</li>`;
      showQ(true); });
    qi.addEventListener('keydown', (e) => { if (e.key === 'Enter') { const a = qr.querySelector('a'); if (a) location.hash = a.getAttribute('href'); } if (e.key === 'Escape') showQ(false); if (e.key === 'ArrowDown') { const a = qr.querySelector('a'); if (a && !qr.hidden) { e.preventDefault(); a.focus(); } } });
    qr.addEventListener('keydown', (e) => { const L = [...qr.querySelectorAll('a')], i = L.indexOf(document.activeElement); if (i < 0) return;
      if (e.key === 'ArrowDown') { e.preventDefault(); (L[i + 1] || L[i]).focus(); } else if (e.key === 'ArrowUp') { e.preventDefault(); (i ? L[i - 1] : qi).focus(); } else if (e.key === 'Escape') { showQ(false); qi.focus(); } });

    // ---------- «Голос источника» ----------
    const voice = document.getElementById('voice');
    const drawVoice = () => {
      const x = EX[cur], tr = trText(x), fs = forms(x);
      const onMap = D.sketch[x.w] ? `#atlas?work=${esc(x.w)}` : `#atlas?g=${esc(x.g)}`;
      voice.innerHTML = `<header><h2 id="voiceH">${T('Из источников', 'From the sources')}</h2><button type="button" class="hm-next" id="hmNext" aria-label="${esc(T('Показать другой пример', 'Show another example'))}">${T('Другой пример', 'Another example')}</button></header>
        <div class="hm-vbody${x.spread ? ' spread' : ''}">
          <a class="hm-scan${x.spread ? ' spread' : ''}" href="${iaH(x)}" rel="noopener" title="${esc(T('Страница в Internet Archive', 'Page in the Internet Archive'))}"><img src="data/home/${esc(x.w)}-${x.pid}.webp" width="${x.spread ? 520 : 360}" alt="${esc(T(`Страница книги ${x.author} «${x.title}» (${x.year}), скан Internet Archive`, `Page of ${x.author}, ${x.title} (${x.year}), Internet Archive scan`))}" decoding="async"><span>${T('скан', 'scan')}</span></a>
          <div class="hm-vtext">
            <blockquote class="hm-orig" lang="${esc(x.lang)}">${marked(x)}${ell(x)}</blockquote>
            ${tr ? `<p class="hm-tr"><span class="lbl">${T('Перевод фразы', 'Translation')}:</span> ${esc(tr)}</p>` : ''}
            <p class="hm-src">${esc(x.author)}. <i lang="${esc(x.lang)}">${esc(x.title)}</i>, ${x.year} <span class="mute">· ${esc(T(...LANGN[x.lang] || [x.lang, x.lang]))} · ${T('абзац', 'paragraph')} ${x.pid}</span></p>
            <p class="hm-tag"><span class="mute">${T('в источнике', 'in the source')}:</span> <b class="hm-g">${esc(fs.join(', '))}</b>; <span class="mute">${T('принятое название', 'standard name')}:</span> <a href="#people-${toH(x.g)}">${esc(gname(x))}</a></p>
          </div>
        </div>
        <nav class="hm-acts" aria-label="${esc(T('Куда перейти от этого отрывка', 'Where to go from this passage'))}">
          <a class="btn primary" href="${paraH(x)}">${T('Читать абзац', 'Read the paragraph')}</a>
          <a class="btn ghost" href="${onMap}">${D.sketch[x.w] ? T('Маршрут на карте', 'Route on the map') : T('Народ на карте', 'People on the map')}</a>
          <a class="btn ghost" href="#concordance?g=${esc(x.g)}">${T(`Все упоминания (${fmt(x.g_mentions)} в ${books(x.g_works)})`, `All mentions (${fmt(x.g_mentions)} in ${booksN(x.g_works)})`)}</a>
        </nav>
        <p class="hm-cav">${T('Цитаты отражают представления своего времени. Названия народов и мест даны в написании источника, перевод выполнен редакцией.', 'Quotations reflect the views of their time. Names of peoples and places are spelled as in the source; translations are by the editors.')}</p>`;
      document.getElementById('hmNext').addEventListener('click', () => { cur = (cur + 1) % EX.length; LS.set('is:hm', cur); drawVoice(); drawStep(); document.getElementById('hmNext').focus(); });
    };

    // ---------- шаги ----------
    let step = 0, timer = null;
    const tabs = [...document.querySelectorAll('.hm-tabs [role=tab]')], panel = document.getElementById('hmP');
    const drawStep = () => {
      const x = EX[cur];
      document.getElementById('stepsSub').innerHTML = T(`Тот же отрывок, что и выше: ${esc(x.author)}, ${x.year}.`, `The same passage as above: ${esc(x.author)}, ${x.year}.`);
      tabs.forEach((t, i) => { t.setAttribute('aria-selected', i === step ? 'true' : 'false'); t.tabIndex = i === step ? 0 : -1; });
      panel.setAttribute('aria-labelledby', 'hmT' + step);
      panel.innerHTML = STEPS[step][1](x, D);
    };
    const go = (i, focus) => { step = (i + STEPS.length) % STEPS.length; drawStep(); if (focus) tabs[step].focus(); };
    const play = document.getElementById('hmPlay');
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) play.hidden = true;   // без автоматической смены шагов
    const stop = () => { clearInterval(timer); timer = null; play.setAttribute('aria-pressed', 'false'); play.textContent = T('Показать последовательно', 'Play through'); };
    play.addEventListener('click', () => {
      if (timer) { stop(); return; }
      play.setAttribute('aria-pressed', 'true'); play.textContent = T('Пауза', 'Pause');
      if (step === STEPS.length - 1) go(0);
      timer = setInterval(() => { if (!panel.isConnected) { clearInterval(timer); return; } if (step === STEPS.length - 1) { stop(); return; } go(step + 1); }, 6000);
    });
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => { stop(); go(i); });
      t.addEventListener('keydown', (e) => {
        const k = {ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1}[e.key];
        if (k) { e.preventDefault(); stop(); go(step + k, true); } else if (e.key === 'Home') { e.preventDefault(); stop(); go(0, true); } else if (e.key === 'End') { e.preventDefault(); stop(); go(STEPS.length - 1, true); }
      });
    });
    panel.addEventListener('focusin', stop);
    drawVoice(); drawStep();

    // ---------- фоновая загрузка: числа, указатель поиска, наблюдения, иллюстрации ----------
    const setN = (k, v) => document.querySelectorAll(`.hm-n[data-n="${k}"]`).forEach((e) => { e.textContent = fmt(v); });
    fetch('data/semantic/topics.json').then((r) => r.json()).then((d) => {
      IDX.push(...d.topics.map((t) => ({t: EN ? t.en : t.ru, k: (t.ru + ' ' + t.en).toLowerCase(), h: '#concordance/meaning?t=' + t.id, c: T('подборка по теме', 'topic collection')})));
      if (qi.isConnected && qi.value.trim().length >= 2) qi.dispatchEvent(new Event('input'));
    }).catch(() => {});
    Promise.all([get('groups.json'), get('places.json')]).then(([groups, places]) => {
      setN('groups', groups.length); addIdx(groups, places);
      if (qi.isConnected && qi.value.trim().length >= 2) qi.dispatchEvent(new Event('input'));   // запрос, набранный до загрузки
    }).catch(() => {});
    Promise.all([get('analytics.json'), getRoutes()]).then(([A, routes]) => {
      setN('routes', routes.length);
      const box = document.getElementById('hmFind'); if (!box) return;
      const ext = A.discourse.filter((r) => r.discourse === 'extinction' && r.dimension === 'period'), eK = (k) => ext.find((r) => r.key.startsWith(k));
      box.innerHTML = findingsHTML(D.findings, {e0: eK('до 1855'), e3: eK('1881'), e4: eK('1905'), e5: eK('1918'), pc, ext}, D, routes.length); box.removeAttribute('aria-busy');
    }).catch(() => { const box = document.getElementById('hmFind'); if (box) box.closest('section').hidden = true; });
    const ill = document.getElementById('hmIll');
    if (ill && 'IntersectionObserver' in window) { const io = new IntersectionObserver((en) => { if (en.some((e) => e.isIntersecting)) { io.disconnect(); illStrip(works); } }, {rootMargin: '600px 0px'}); io.observe(ill); }
    else illStrip(works);
  }

  // ---------- полоса иллюстраций: шесть случайных из отобранных (hero); без автосмены ----------
  async function illStrip(works) {
    const box = document.getElementById('hmIll'); if (!box || !getIll) return;
    let D; try { D = await getIll(); } catch (e) { box.closest('section').hidden = true; return; }
    const by = Object.fromEntries(D.items.map((x) => [x.id, x])), W = Object.fromEntries(works.map((w) => [w.id, w]));
    const L = (D.hero || []).map((id) => by[id]).filter((x) => x && !x.rx); if (!L.length) { box.closest('section').hidden = true; return; }
    const draw = () => {
      const pick = [...L].sort(() => Math.random() - 0.5).slice(0, 6);
      box.innerHTML = pick.map((x) => `<figure><a href="#illustrations?i=${encodeURIComponent(x.id)}"><img src="${esc(x.t)}" width="${x.tw}" height="${x.th}" loading="lazy" decoding="async" alt="${esc(x.c || T('Иллюстрация', 'Illustration'))}"></a>
        <figcaption><a href="#illustrations?i=${encodeURIComponent(x.id)}" lang="${esc((W[x.w] || {}).lang || 'en')}">${esc(x.c || T('Без подписи', 'Untitled'))}</a>${x.ru && !EN ? `<span class="tr">${esc(x.ru)}</span>` : ''}<span class="mute">${esc(illBy(x.w, W))}</span></figcaption></figure>`).join('');
    };
    draw();
    const more = document.getElementById('hmIllMore'); if (more) more.addEventListener('click', draw);
  }

  // ---------- О проекте ----------
  async function about() {
    const [P, CL, PUB, works] = await Promise.all([project(), get('changelog.json').catch(() => []), get('publications.json').catch(() => []), get('works.json')]);
    const team = P.team || [], lead = team[0], rest = team.slice(1);
    const papers = PUB.filter((p) => p.type === 'article' || p.type === 'conference');
    const pubN = papers.filter((p) => p.status === 'published').length, pressN = papers.filter((p) => p.status === 'accepted' || p.status === 'in_press').length;
    const nm = (t) => EN ? (t.name_short_en || t.name_en || enName(t.name)) : t.name.replace(/^(\S+) (.+)$/, '$2 $1');   // «Жданов С. С.» → «С. С. Жданов»
    const nb = (v) => String(v || '').replace(/(^|[\s(])([А-ЯЁA-Z]\.) (?=[А-ЯЁA-Z])/g, '$1$2\u00a0');   // неразрывный пробел после инициала
    const orcid = (t) => t.orcid ? `<a class="oid" href="https://orcid.org/${esc(t.orcid)}" aria-label="ORCID ${esc(nm(t))}"><span class="orcid">iD</span>${esc(t.orcid)}</a>` : '';
    const subj = (s) => `mailto:${MAIL}?subject=${encodeURIComponent('Iter Sibiricum: ' + s)}`;
    const ROAD = [
      ['run', T('идёт', 'in progress'), T('Экспертная проверка разметки (народы, места, маршруты)', 'Expert review of the annotation (peoples, places, routes)')],
      ['run', T('идёт', 'in progress'), T('Пополнение библиотеки новыми изданиями и травелогами из журналов', 'Adding new editions and travelogues from periodicals to the library')],
      ['plan', T('планируется', 'planned'), T('Переводы ключевых фрагментов на русский язык с комментарием', 'Annotated Russian translations of key passages')],
      ['plan', T('планируется', 'planned'), T('Консультации с представителями народов Сибири о названиях и описаниях', 'Consultation with members of Siberian peoples on names and descriptions')],
      ['fund', T('при финансировании', 'if funded'), T('Ручная выверка текста книг с низким качеством распознавания', 'Manual correction of books with poor OCR')]];
    const JOIN = [
      [T('Ошибки', 'Errors'), T('Неверная цитата, место, отождествление народа или опечатка в распознанном тексте. В читалке у каждого абзаца есть ссылка «Сообщить об ошибке»; сообщить об ошибке можно также через <a href="' + REPO + '/issues/new/choose">GitHub</a> или по электронной почте.', 'A wrong quotation, place, identification of a people or an OCR error. In the reader every paragraph has a “Report an error” link; errors can also be reported through <a href="' + REPO + '/issues/new/choose">GitHub</a> or by email.')],
      [T('Новые источники', 'New sources'), T('Европейские описания Сибири, которых нет в библиотеке, — книги и журнальные публикации. В письме достаточно указать автора, название, год и, если известно, где есть скан.', 'European accounts of Siberia missing from the library, whether books or periodical pieces. It is enough to give the author, title and year and, if known, where a scan is available.')],
      [T('Студенческая практика', 'Student placements'), T('Сверка распознанного текста и разметки с оригиналом под руководством участников проекта; оформляется как учебная или научно-исследовательская практика по договору с вузом.', 'Checking OCR text and annotation against the original under the supervision of project members, arranged as a study or research placement under an agreement with the university.')],
      [T('Совместные исследования', 'Joint research'), T('Самостоятельная тема на материале корпуса (народ, регион, язык, проблема). В письме просим описать тему и то, какие данные ресурса для неё нужны.', 'An independent topic based on the corpus (a people, region, language or problem). Please describe the topic and the data you need from the resource.')],
      [T('Консультации с представителями народов Сибири', 'Consultation with members of Siberian peoples'), T('Мы просим представителей народов Сибири сообщать, как сегодня воспринимаются исторические названия и какие описания путешественников ошибочны или нуждаются в комментарии.', 'We ask members of the peoples of Siberia to tell us how historical names are perceived today and which travellers’ descriptions are wrong or need comment.')]];
    const PRIN = [
      [T('Ссылка на абзац', 'Link to the paragraph'), T('Цитаты, места, остановки маршрутов и связи между народами снабжены ссылкой на абзацы источника, на которых они основаны.', 'Quotations, places, route stops and links between peoples carry links to the source paragraphs on which they rest.')],
      [T('Открытые данные и код', 'Open data and code'), T('Тексты, таблицы и скрипты открыты: каталог и разметка — CC BY 4.0, атлас — CC BY-NC 4.0, код — MIT. Наборы данных опубликованы на Zenodo с DOI.', 'Texts, tables and scripts are open: catalogue and annotation under CC BY 4.0, atlas under CC BY-NC 4.0, code under MIT. Datasets are published on Zenodo with DOIs.')],
      [T('Состав данных и проверка', 'Data and checking'), T('Названия народов и мест размечены автоматически по словарю. На сайте показаны только те данные, которые при автоматической сверке подтвердились текстом источника; экспертная проверка продолжается. Рабочие файлы, включая непроверенную разметку, открыты в репозитории.', 'Names of peoples and places are annotated automatically from a dictionary. The site shows only data confirmed by the text of the source in automatic checking; expert review continues. Working files, including unverified annotation, are open in the repository.')],
      [T('Названия народов', 'Names of peoples'), T('В интерфейсе используются современные названия (например: якуты (саха); эвенки, эвены), в цитатах сохраняется написание источника, включая устаревшие и оценочные наименования. Отождествление исторического названия с народом — решение редакции; спорные случаи (Tartar, Kalmyk, Ostiak) отмечены.', 'The interface uses present-day names (for example, Sakha (Yakuts); Evenki, Even); quotations keep the spelling of the source, including outdated and pejorative names. Identifying a historical name with a people is an editorial decision; contested cases (Tartar, Kalmyk, Ostiak) are flagged.') + ` <a href="#scope">${T('Границы и категории', 'Scope and categories')}</a>`]];
    const sec = new URLSearchParams(location.hash.split('?')[1] || '').get('s');
    V.innerHTML = `<div data-noi18n><section class="band"><div class="wrap ab">
      <h1>${T('О проекте', 'About the project')}</h1>
      <p class="lede">${T(`Iter Sibiricum — собрание европейских описаний Сибири 1800–1930 гг. с разметкой упоминаний народов, мест и маршрутов. Ресурс создан в рамках проекта Российского научного фонда № ${esc(P.grant)} «Межнациональные отношения в Сибири в рецепции европейских путешественников конца XIX — начала XX вв.» (2025–2026). Хронологические рамки корпуса шире рамок проекта: материал начала XIX в. и 1920-х гг. позволяет проследить, как складывались и менялись устойчивые представления о народах Сибири.`, `Iter Sibiricum is a collection of European accounts of Siberia from 1800 to 1930, annotated for mentions of peoples, places and routes. The resource was created within Russian Science Foundation project No. ${esc(P.grant)}, ‘Interethnic relations in Siberia as perceived by European travellers of the late 19th and early 20th centuries’ (2025–2026). The chronological range of the corpus is wider than that of the project: material from the early nineteenth century and the 1920s makes it possible to trace how persistent images of the peoples of Siberia formed and changed.`)}</p>
      <p>${T(`На декабрь 2026 г. в библиотеке ${pl(works.length, ['книга', 'книги', 'книг'])} (книга Ф. Нансена представлена английским и норвежским изданиями). По материалам проекта опубликовано ${pl(pubN, ['работа', 'работы', 'работ'])}${pressN ? `, ещё ${pressN} ${pressN === 1 ? 'принята' : 'приняты'} к печати` : ''} (см. <a href="#publications">«Публикации»</a>).`, `As of December 2026 the library holds ${fmt(works.length)} books (F. Nansen’s book is represented by its English and Norwegian editions). ${pubN === 7 ? 'Seven' : fmt(pubN)} papers based on the project have been published${pressN ? ` and ${pressN === 3 ? 'three' : pressN} more are in press` : ''} (see <a href="#publications">Publications</a>).`)}</p>

      <h2>${T('Автор ресурса и руководитель проекта', 'Author of the resource and project leader')}</h2>
      ${lead ? `<div class="ab-lead">
        <div><p class="ab-nm">${esc(EN ? lead.full_en || lead.name_en : lead.full || lead.name)}</p><p class="ab-deg">${esc(EN ? lead.degree_en : lead.degree)}<br>${esc(EN ? lead.position_en : lead.position)}, ${esc(EN ? lead.org_en : lead.org)}</p>${orcid(lead)}
          <p class="ab-mail"><a href="${subj(T('вопрос', 'question'))}">${esc(MAIL)}</a></p></div>
        <div><p>${esc(EN ? lead.bio_en : lead.bio)}</p>${lead.activity ? `<p>${esc(EN ? lead.activity_en : lead.activity)}</p>` : ''}
          ${(lead.works || []).length ? `<p class="small mute">${T('Избранные труды', 'Selected works')}:</p><ul class="ab-works">${lead.works.map((w) => `<li>${esc(w)}</li>`).join('')}</ul>` : ''}</div>
      </div>` : ''}

      <h2>${T('Коллектив научного проекта', 'Research team')}</h2>
      <p>${T('Участники исследования и соавторы статей проекта.', 'Members of the research project and co-authors of its articles.')}</p>
      <ul class="ab-team">${rest.map((t) => `<li><p class="ab-nm">${esc(nb(nm(t)))}</p>${t.role && t.role !== 'исполнитель' ? `<p class="ab-role">${esc(EN ? t.role_en || t.role : t.role)}</p>` : ''}<p class="ab-deg">${esc(EN ? t.degree_en || t.degree : t.degree)}<br>${t.position ? esc(EN ? t.position_en || t.position : t.position) + ', ' : ''}${esc(EN ? t.org_en || enName(t.org) : t.org)}</p><p>${esc(nb(EN ? t.bio_en : t.bio))}</p>${orcid(t)}</li>`).join('')}</ul>

      <h2>${T('Принципы', 'Principles')}</h2>
      <dl class="ab-prin">${PRIN.map(([h, d]) => `<div><dt>${h}</dt><dd>${d}</dd></div>`).join('')}</dl>

      <h2 id="join">${T('Участие в работе', 'Taking part')}</h2>
      <p>${T('К работе приглашаются исследователи, студенты, краеведы, носители языков народов Сибири. Специальной формы заявки нет: достаточно письма руководителю проекта с кратким рассказом о себе и о предполагаемой работе.', 'Researchers, students, local historians and speakers of the languages of Siberia are welcome to take part. There is no application form; a short email to the project leader about yourself and the work you propose is enough.')}</p>
      <dl class="ab-prin ab-join">${JOIN.map(([h, d]) => `<div><dt>${h}</dt><dd>${d}</dd></div>`).join('')}</dl>
      <p class="ab-contact">${T('Руководитель проекта', 'Project leader')}: ${esc(EN ? 'Pavel Alekseev' : 'Павел Викторович Алексеев')}, <a href="${subj(T('участие в проекте', 'taking part'))}">${esc(MAIL)}</a></p>
      <div class="ab-terms">
        <div><h3>${T('Учёт вклада', 'Credit for contributions')}</h3><p>${T('Участники перечисляются на сайте и в описании наборов данных на Zenodo с указанием роли. Совместные публикации и соавторство обсуждаются и закрепляются письменно до начала работы. Условия использования вклада согласуются в переписке и совместимы с открытыми лицензиями ресурса.', 'Contributors are listed on the site and in the Zenodo dataset records with their roles. Joint publications and co-authorship are agreed in writing before work begins. Terms of use for contributions are agreed by correspondence and are compatible with the resource’s open licences.')}</p></div>
        <div><h3>${T('Правила общения', 'Code of conduct')}</h3><p>${T('Участники обсуждений относятся с уважением друг к другу и к народам, о которых идёт речь. Исторические названия и оценки из источников обсуждаются как свидетельства эпохи, а не как позиция проекта; в собственных текстах используются принятые сегодня названия. Споры об отождествлениях решаются по текстам и научной литературе; при этом учитывается мнение представителей самих народов.', 'Participants treat one another and the peoples under discussion with respect. Historical names and judgements in the sources are discussed as evidence of their time, not as the project’s position; our own texts use names accepted today. Disputes over identifications are settled by the texts and the scholarship, giving particular weight to the views of members of the peoples concerned.')} <a href="${REPO}/blob/main/CODE_OF_CONDUCT.md">${T('Полный текст', 'Full text')}</a></p></div>
      </div>

      <h2>${T('Планы', 'Plans')}</h2>
      <ul class="ab-road">${ROAD.map(([k, s, d]) => `<li class="${k}"><span class="st">${s}</span>${d}</li>`).join('')}</ul>

      <h2 id="news">${T('Обновления', 'Updates')}</h2>
      <ul class="changelog">${CL.slice(0, 3).map((c) => `<li><span class="mute small">${esc(dd(c.date))}</span> ${esc(EN ? c.en : c.ru)}</li>`).join('')}</ul>
      <p class="small"><a href="#method">${T('Полная история изменений — на странице «Метод»', 'Full change history on the Method page')}</a> · <a href="${REPO}/commits/main">${T('журнал изменений в репозитории', 'commit log in the repository')}</a></p>

      <h2>${T('Как цитировать', 'How to cite')}</h2>
      <div class="cite" id="citeBox">${esc(citation(P))}</div>
      <p class="small mute">${T('У каждого абзаца в библиотеке постоянный адрес: ссылка вида', 'Every paragraph in the library has a permanent address: a link such as')} <code>#book-lansdell1883-p00502</code> ${T('откроет именно его.', 'opens exactly that paragraph.')}</p>
      <button type="button" id="copyCite">${T('Скопировать библиографическую ссылку', 'Copy the reference')}</button>
    </div></section></div>`;
    document.getElementById('copyCite').addEventListener('click', async (e) => { try { await navigator.clipboard.writeText(document.getElementById('citeBox').textContent); e.target.textContent = T('Ссылка скопирована', 'Reference copied'); } catch (err) { e.target.textContent = T('Скопируйте текст вручную', 'Copy the text manually'); } });
    if (sec) { const el = document.getElementById(sec); if (el) setTimeout(() => el.scrollIntoView(), 0); }
  }
  return {home, about};
};
