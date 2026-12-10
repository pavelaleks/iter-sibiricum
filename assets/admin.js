/* Рабочее место команды Iter Sibiricum.
   Сайт статический, поэтому админка пишет прямо в репозиторий GitHub через его API:
   каждое действие — коммит с именем сотрудника. Нужен личный токен GitHub с правом записи в репозиторий
   (fine-grained token: Repository access — iter-sibiricum, Permissions — Contents: Read and write).
   Токен хранится только в этом браузере (localStorage) и никуда, кроме api.github.com, не отправляется.
   Файлы решений:
     data/review/journeys_review.json — проверка маршрутов (статус, остановки, кто и когда)
     data/review/books_queue.json     — предложенные новые книги (обрабатывает конвейер при сборке)
     data/review/illustrations_review.json — проверка иллюстраций (подпись, перевод, тип, поворот, отбор)
     data/review/annotation_review.json — экспертная проверка разметки выборки (оценка, источник знания, рамка)
     data/review/semantic_eval_review.json — слепая оценка выдачи поиска по смыслу (pipeline/semantic/evaluate.py)
     data/review/semantic_reuse_review.json — проверка кандидатов в заимствования по смыслу (pipeline/semantic/reuse.py)
     data/publications.json, data/project.json — публикации и сведения о проекте */
const REPO = 'pavelaleks/iter-sibiricum', BRANCH = 'main';
const A = document.getElementById('A');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const today = () => new Date().toISOString().slice(0, 10);
const LS = {get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} }};
let TOKEN = LS.get('is_token'), WHO = LS.get('is_who');
const ST = {verified: ['подтверждён экспертом', 'rec'], checked: ['проверен по тексту', 'rec'], reconstructed: ['восстановлен по тексту', 'rec'], draft: ['черновик', 'draft'], no_journey: ['нет поездки', ''], none: ['нет черновика', '']};

// ---------- GitHub API ----------
const b64e = (s) => btoa(unescape(encodeURIComponent(s)));
const b64d = (s) => decodeURIComponent(escape(atob(s.replace(/\n/g, ''))));
async function gh(path, opt = {}) {
  const r = await fetch('https://api.github.com' + path, {...opt, headers: {Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + TOKEN, ...(opt.headers || {})}});
  if (!r.ok) { const t = await r.text(); const e = new Error(r.status + ': ' + t.slice(0, 200)); e.status = r.status; throw e; }
  return r.status === 204 ? null : r.json();
}
async function readJSON(path, fallback) {
  try { const f = await gh(`/repos/${REPO}/contents/${path}?ref=${BRANCH}&t=${Date.now()}`); return {data: JSON.parse(b64d(f.content)), sha: f.sha}; }
  catch (e) { if (e.status === 404) return {data: fallback, sha: null}; throw e; }
}
// Изменить JSON-файл в репозитории: прочитать свежую версию, применить mutate, записать; при конфликте — повторить.
async function commitJSON(path, mutate, message, fallback = {}) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const {data, sha} = await readJSON(path, fallback);
    const next = mutate(structuredClone(data)) ?? data;
    try {
      await gh(`/repos/${REPO}/contents/${path}`, {method: 'PUT', body: JSON.stringify({message: `${message} — ${WHO}`, content: b64e(JSON.stringify(next, null, 2) + '\n'), branch: BRANCH, ...(sha ? {sha} : {})})});
      return next;
    } catch (e) { if (e.status !== 409 && e.status !== 422) throw e; }
  }
  throw new Error('Файл одновременно изменил кто-то ещё. Обновите страницу и повторите.');
}
const site = (n) => fetch(n + (n.includes('?') ? '&' : '?') + 't=' + Date.now()).then((r) => r.ok ? r.json() : Promise.reject(new Error(n)));
function toast(msg, bad) { const t = document.createElement('div'); t.className = 'toast' + (bad ? ' bad' : ''); t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), bad ? 9000 : 4200); }

// ---------- вход ----------
async function login() {
  const team = (await site('data/project.json')).team || [];
  A.innerHTML = `<section class="band"><div class="wrap narrow">
    <h1>Рабочее место команды</h1>
    <p>Здесь сотрудники проекта проверяют маршруты, добавляют книги, публикации и сведения о проекте. Каждое изменение сохраняется в репозитории с вашим именем, и через одну-две минуты появляется на сайте.</p>
    <form id="lf" class="aform">
      <label>Кто вы<select id="lw" required><option value="">выберите</option>${team.map((t) => `<option ${t.name === WHO ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}<option value="other">другой сотрудник</option></select></label>
      <label id="lo" hidden>Фамилия и инициалы<input id="lon" type="text"></label>
      <label>Ключ доступа GitHub<input id="lt" type="password" required autocomplete="off" placeholder="github_pat_…"></label>
      <p class="small mute">Ключ создаёт владелец репозитория или вы сами в своём аккаунте GitHub: Settings → Developer settings → Fine-grained tokens → Generate. Repository access: только <code>${REPO}</code>; Permissions → Contents: Read and write. Ключ хранится только в этом браузере.</p>
      <button class="on" type="submit">Войти</button> <span id="lerr" class="neg small"></span>
    </form></div></section>`;
  const sel = document.getElementById('lw'); sel.addEventListener('change', () => { document.getElementById('lo').hidden = sel.value !== 'other'; });
  document.getElementById('lf').addEventListener('submit', async (e) => {
    e.preventDefault(); TOKEN = document.getElementById('lt').value.trim(); WHO = sel.value === 'other' ? document.getElementById('lon').value.trim() : sel.value;
    if (!WHO) { document.getElementById('lerr').textContent = 'Укажите, кто вы.'; return; }
    try { const r = await gh(`/repos/${REPO}`); if (!r.permissions || !r.permissions.push) throw new Error('У ключа нет права записи в репозиторий.');
      LS.set('is_token', TOKEN); LS.set('is_who', WHO); start(); }
    catch (err) { document.getElementById('lerr').textContent = err.status === 401 ? 'Ключ не принят GitHub: проверьте, что он скопирован целиком и не истёк.' : err.message; }
  });
}
function logout() { LS.set('is_token', null); TOKEN = null; location.hash = ''; login(); }

// ---------- каркас ----------
let D = null;
async function load() {
  const [works, routes, places, jw, gaps, rev, queue] = await Promise.all([site('data/works.json'), site('data/routes.json'), site('data/places.json'), site('data/journeys_works.json').catch(() => []), site('data/review/route_gaps.json').catch(() => ({works: {}})),
    readJSON('data/review/journeys_review.json', {}), readJSON('data/review/books_queue.json', [])]);
  D = {works, routes, places, gaps: gaps.works || {}, rev: rev.data, queue: queue.data, W: Object.fromEntries(works.map((w) => [w.id, w])), P: Object.fromEntries(places.map((p) => [p.id, p])), R: Object.fromEntries(routes.map((r) => [r.work, r])), texts: {}};
}
async function start() {
  if (!TOKEN || !WHO) return login();
  document.getElementById('who').innerHTML = `${esc(WHO)} · <a href="#" id="lout">выйти</a>`; document.getElementById('lout').onclick = (e) => { e.preventDefault(); logout(); };
  document.getElementById('atabs').hidden = false;
  A.innerHTML = '<div class="wrap loading">Загрузка данных…</div>';
  try { await load(); } catch (e) { if (e.status === 401) return logout(); A.innerHTML = `<div class="wrap band"><h2>Не удалось загрузить данные</h2><p>${esc(e.message)}</p></div>`; return; }
  window.addEventListener('hashchange', route); route();
}
function route() {
  const t = (location.hash.slice(1) || 'routes').split('/');
  document.querySelectorAll('#atabs a').forEach((a) => a.classList.toggle('on', a.dataset.t === t[0]));
  ({routes, books, ills, ann, sem, reuse, pubs, team, log}[t[0]] || routes)(t[1]);
}

// ---------- маршруты ----------
function statusOf(w) { const v = D.rev[w]; if (v) return v.status; const r = D.R[w]; return r ? r.status : 'none'; }
function routes(work) {
  if (work) return editRoute(work);
  const order = ['draft', 'none', 'checked', 'reconstructed', 'verified', 'no_journey'];
  const rows = D.works.map((w) => ({w, s: statusOf(w.id), g: (D.gaps[w.id] || []).length, n: (D.rev[w.id] ? D.rev[w.id].stops : (D.R[w.id] || {stops: []}).stops).length})).sort((a, b) => order.indexOf(a.s) - order.indexOf(b.s) || a.w.year - b.w.year);
  const cnt = (s) => rows.filter((r) => r.s === s).length;
  A.innerHTML = `<section class="band"><div class="wrap">
    <h1>Проверка маршрутов</h1>
    <p>Откройте книгу, сверьте остановки с абзацами и сохраните решение. Подтверждённый маршрут сразу рисуется на карте сайта линией с пометкой «подтверждён экспертом».</p>
    <div class="ctl"><input type="search" id="rf" placeholder="Автор или книга"> ${order.map((s) => `<button data-s="${s}">${ST[s][0]} · ${cnt(s)}</button>`).join('')} <button data-s="gaps" title="Перегоны длиннее 800 км, внутри которых текст называет место по пути">возможны пропуски · ${rows.filter((r) => r.g).length}</button></div>
    <div class="scroll"><table><thead><tr><th>Книга</th><th>Автор</th><th class="n">Поездка</th><th class="n">Остановок</th><th class="n" title="Перегоны, где могли пропустить остановку">Пропуски?</th><th>Статус</th><th>Кто проверил</th></tr></thead><tbody id="rt"></tbody></table></div>
  </div></section>`;
  let fs = '';
  const draw = () => { const q = document.getElementById('rf').value.toLowerCase();
    document.getElementById('rt').innerHTML = rows.filter((r) => (!fs || (fs === 'gaps' ? r.g : r.s === fs)) && (!q || (r.w.label + r.w.author).toLowerCase().includes(q))).map((r) => `<tr class="click" data-w="${r.w.id}"><td><a href="#routes/${r.w.id}">${esc(r.w.label)}</a></td><td>${esc(r.w.author)}</td><td class="n">${r.w.j0 || '?'}${r.w.j1 && r.w.j1 !== r.w.j0 ? '–' + r.w.j1 : ''}</td><td class="n">${r.n}</td><td class="n">${r.g || ''}</td><td><span class="status ${ST[r.s][1]}">${ST[r.s][0]}</span></td><td class="small">${esc((D.rev[r.w.id] || {}).reviewer || '')} ${esc((D.rev[r.w.id] || {}).date || '')}</td></tr>`).join(''); };
  document.getElementById('rf').addEventListener('input', draw);
  document.querySelectorAll('[data-s]').forEach((b) => b.addEventListener('click', () => { fs = fs === b.dataset.s ? '' : b.dataset.s; document.querySelectorAll('[data-s]').forEach((x) => x.classList.toggle('on', x.dataset.s === fs)); draw(); }));
  document.getElementById('rt').addEventListener('click', (e) => { const tr = e.target.closest('tr'); if (tr && e.target.tagName !== 'A') location.hash = 'routes/' + tr.dataset.w; });
  draw();
}
async function text(w) { return D.texts[w] ||= site(`texts/${w}.json`).then((T) => Object.fromEntries(T.p.map((p) => [p[0], p[4]]))); }
async function editRoute(w) {
  const wk = D.W[w]; if (!wk) return routes();
  const v = D.rev[w], r = D.R[w];
  let stops = v ? structuredClone(v.stops) : (r ? r.stops.map((s) => ({place: s[0], name: s[1], lon: s[2], lat: s[3], pid: s[4] ? s[4].split('_p')[1] : '', quote: '', journey: 1})) : []);
  const T = await text(w);
  A.innerHTML = `<section class="band"><div class="wrap">
    <p class="small"><a href="#routes">← все книги</a></p>
    <h1>${esc(wk.label)}</h1>
    <p class="mute">${esc(wk.author)} · ${esc(wk.nat_ru)} · ${esc(wk.stay_ru)} · поездка ${wk.j0 || '?'}${wk.j1 && wk.j1 !== wk.j0 ? '–' + wk.j1 : ''} · статус: <span class="status ${ST[statusOf(w)][1]}">${ST[statusOf(w)][0]}</span>${v ? ` · ${esc(v.reviewer)}, ${esc(v.date)}` : ''}</p>
    ${v && v.summary ? `<p>${esc(v.summary)}</p>` : ''}
    <div class="editor">
      <div><div class="mapbox" id="em"></div><p class="small mute">Линия соединяет остановки в текущем порядке. Пунктирные кружки — остановки без абзаца-доказательства.</p></div>
      <div>
        <ol class="stops" id="sl"></ol>
        <form id="addf" class="aform row">
          <input list="pl" id="ap" placeholder="Добавить место из справочника">
          <datalist id="pl">${D.places.map((p) => `<option value="${esc(p.name)}">`).join('')}</datalist>
          <button type="submit">Добавить</button>
        </form>
        <details class="small"><summary>Места нет в справочнике</summary>
          <form id="newf" class="aform row"><input id="nn" placeholder="Название"><input id="nlat" placeholder="широта, напр. 52.29" inputmode="decimal"><input id="nlon" placeholder="долгота, напр. 104.28" inputmode="decimal"><button type="submit">Добавить</button></form></details>
      </div>
    </div>
    <div id="gapbox"></div>
    <div id="para" class="para"></div>
    <form id="savef" class="aform">
      <label>Комментарий<textarea id="note" rows="2" placeholder="Что исправлено, что спорно">${esc(v ? v.note || '' : '')}</textarea></label>
      <div class="ctl">
        <button type="button" class="on" data-save="verified">Подтвердить маршрут</button>
        <button type="button" data-save="checked">Сохранить: проверен по тексту</button>
        <button type="button" data-save="draft">Сохранить как черновик</button>
        <button type="button" data-save="no_journey">В книге нет поездки автора</button>
      </div>
    </form>
  </div></section>`;
  const el = document.getElementById('em');
  const redraw = () => SibMap.draw(el, {geo: D.geo, places: [], works: D.works, routes: [{work: w, method: 'manual', status: 'edit', stops: stops.filter((s) => s.lat != null).map((s) => [s.place, s.name, +s.lon, +s.lat, s.pid ? w + '_p' + s.pid : null, s.pid ? 'text' : 'not_found_in_text'])}], focusWork: w, showPlaces: false});
  D.geo ||= await site('data/geo.json'); redraw();
  const list = () => {
    document.getElementById('sl').innerHTML = stops.map((s, i) => `<li data-i="${i}"><div class="sh"><b>${esc(s.name)}</b>
      <span class="sb"><button type="button" data-a="up" title="Выше" aria-label="Выше">↑</button><button type="button" data-a="down" title="Ниже" aria-label="Ниже">↓</button><button type="button" data-a="del" title="Убрать" aria-label="Убрать">✕</button></span></div>
      <div class="sp small">абзац <input class="pid" value="${esc(s.pid || '')}" size="6" aria-label="Номер абзаца"> <a href="#" data-a="show">показать</a>${String(s.place).startsWith('new:') ? ` · координаты <input class="crd" data-k="lat" value="${s.lat ?? ''}" size="6" aria-label="Широта" placeholder="шир."> <input class="crd" data-k="lon" value="${s.lon ?? ''}" size="6" aria-label="Долгота" placeholder="долг."> <span class="mute">${({geonames: 'GeoNames', wikidata: 'Wikidata', expert: 'эксперт', estimate: 'приблизительно', geonames_ctx: 'приблизительно (GeoNames)', wikidata_ctx: 'приблизительно (Wikidata)'})[s.coord_source] || 'не установлены'}</span>` : ''}${s.quote ? ` · <span class="mute">«${esc(s.quote)}»</span>` : ''}</div></li>`).join('') || '<li class="mute">Остановок нет.</li>';
    redraw(); gapBox();
  };
  // перегоны > 800 км, внутри которых текст называет место по пути (pipeline/tools/route_gaps.py)
  const gapBox = () => {
    const G = (D.gaps[w] || []).map((g) => ({...g, candidates: g.candidates.filter((c) => !stops.some((s) => s.place === c.place))})).filter((g) => g.candidates.length);
    document.getElementById('gapbox').innerHTML = G.length ? `<details open class="gaps"><summary><b>Возможно, пропущены остановки</b> · ${G.length}</summary>
      <p class="small mute">Перегоны длиннее 800 км (на карте — пунктир), внутри которых текст называет место по пути. Упоминание — ещё не посещение: откройте абзац и вставляйте только места, где автор был или проезжал. Мест, которых нет в справочнике, этот список не видит — их добавляйте вручную.</p>
      ${G.map((g, gi) => `<div class="gap"><div><b>${esc(g.from)} → ${esc(g.to)}</b> <span class="mute">${g.km} км</span></div><ul>${g.candidates.map((c, ci) => `<li><b>${esc(c.name)}</b> · абзац ${+c.pid} · <a href="#" data-g="${gi}" data-c="${ci}" data-ga="show">показать</a> · <a href="#" data-g="${gi}" data-c="${ci}" data-ga="add">вставить</a><div class="small mute">${esc(c.snippet)}</div></li>`).join('')}</ul></div>`).join('')}</details>` : '';
    document.querySelectorAll('[data-ga]').forEach((a) => a.addEventListener('click', (e) => {
      e.preventDefault(); const g = G[+a.dataset.g], c = g.candidates[+a.dataset.c];
      if (a.dataset.ga === 'show') return showPara(c.pid);
      // вставка после начала перегона и уже вставленных остановок с меньшим номером абзаца
      let i = stops.findIndex((s) => s.name === g.from); if (i < 0) i = stops.length - 1;
      while (i + 1 < stops.length && stops[i + 1].name !== g.to && +(stops[i + 1].pid || 0) <= +c.pid) i++;
      stops.splice(i + 1, 0, {place: c.place, name: c.name, lat: c.lat, lon: c.lon, pid: c.pid, quote: '', journey: stops[i] ? stops[i].journey || 1 : 1});
      list(); showPara(c.pid); toast(`${c.name}: вставлено после «${stops[i] ? stops[i].name : ''}». Проверьте порядок и сохраните маршрут.`);
    }));
  };
  const showPara = (pid) => { const t = T[pid]; document.getElementById('para').innerHTML = t ? `<h3>Абзац ${esc(+pid)}</h3><p class="src">${esc(t)}</p>` : '<p class="mute">Абзаца с таким номером нет.</p>'; };
  document.getElementById('sl').addEventListener('click', (e) => {
    const li = e.target.closest('li'); const a = e.target.dataset.a; if (!li || !a) return; e.preventDefault(); const i = +li.dataset.i;
    if (a === 'up' && i > 0) [stops[i - 1], stops[i]] = [stops[i], stops[i - 1]];
    if (a === 'down' && i < stops.length - 1) [stops[i + 1], stops[i]] = [stops[i], stops[i + 1]];
    if (a === 'del') stops.splice(i, 1);
    if (a === 'show') return showPara(stops[i].pid);
    list();
  });
  document.getElementById('sl').addEventListener('change', (e) => { if (e.target.classList.contains('crd')) { const i = +e.target.closest('li').dataset.i, v = parseFloat(e.target.value.replace(',', '.')); stops[i][e.target.dataset.k] = isNaN(v) ? null : v; stops[i].coord_source = 'expert'; return list(); } if (e.target.classList.contains('pid')) { const i = +e.target.closest('li').dataset.i; stops[i].pid = e.target.value.trim().padStart(5, '0'); showPara(stops[i].pid); } });
  document.getElementById('addf').addEventListener('submit', (e) => { e.preventDefault(); const nm = document.getElementById('ap').value.trim(); const p = D.places.find((x) => x.name === nm);
    if (!p) return toast('Такого места нет в справочнике. Добавьте его как новое.', true);
    stops.push({place: p.id, name: p.name, lat: p.lat, lon: p.lon, pid: '', quote: '', journey: 1}); document.getElementById('ap').value = ''; list(); });
  document.getElementById('newf').addEventListener('submit', (e) => { e.preventDefault(); const nm = document.getElementById('nn').value.trim(), la = parseFloat(document.getElementById('nlat').value.replace(',', '.')), lo = parseFloat(document.getElementById('nlon').value.replace(',', '.'));
    if (!nm) return; stops.push({place: 'new:' + nm.toLowerCase().replace(/\s+/g, '_'), name: nm, lat: isNaN(la) ? null : la, lon: isNaN(lo) ? null : lo, pid: '', quote: '', journey: 1, new_place: true}); e.target.reset(); list(); });
  document.querySelectorAll('[data-save]').forEach((b) => b.addEventListener('click', async () => {
    const status = b.dataset.save, note = document.getElementById('note').value.trim();
    if (status === 'verified' && stops.some((s) => !s.pid) && !confirm('У некоторых остановок нет абзаца-доказательства. Всё равно подтвердить?')) return;
    b.disabled = true;
    try {
      D.rev = await commitJSON('data/review/journeys_review.json', (R) => { R[w] = {...(R[w] || {}), status, stops: status === 'no_journey' ? [] : stops, reviewer: WHO, date: today(), note, history: [...((R[w] || {}).history || []), {status, by: WHO, date: today()}]}; return R; }, `Маршрут ${wk.label}: ${ST[status][0]}`);
      toast('Сохранено. На сайте появится через 1–2 минуты.'); location.hash = 'routes';
    } catch (e) { toast('Не сохранено: ' + e.message, true); b.disabled = false; }
  }));
  list(); if (stops[0] && stops[0].pid) showPara(stops[0].pid);
}

// ---------- книги ----------
function books() {
  A.innerHTML = `<section class="band"><div class="wrap">
    <h1>Новые книги</h1>
    <p>Предложите издание для корпуса — ссылкой на Internet Archive, Project Gutenberg или Gallica. При следующей сборке конвейер (tools/ingest_queue.py, затем run_all.sh) скачает текст, очистит, разметит и добавит книгу в библиотеку; статус обработки виден здесь в очереди.</p>
    <form id="bf" class="aform grid2">
      <label>Автор<input name="author" required placeholder="Lansdell, Henry"></label>
      <label>Заглавие<input name="title" required></label>
      <label>Год издания<input name="year" type="number" min="1700" max="1960" required></label>
      <label>Язык текста<select name="lang"><option>en</option><option>de</option><option>fr</option><option>it</option><option>nl</option><option>pl</option><option>cs</option><option>da</option><option>no</option><option>sv</option><option>fi</option><option>ru</option></select></label>
      <label>Страна автора<input name="nationality" placeholder="британец, француз…"></label>
      <label>Годы поездки<input name="journey" placeholder="1879 или 1879–1880"></label>
      <label>Тип пребывания<select name="stay"><option value="transit">транзит</option><option value="expedition">экспедиция</option><option value="service">служба</option><option value="exile">ссылка</option><option value="captivity">плен</option><option value="residence">жизнь в Сибири</option><option value="unknown">не ясно</option></select></label>
      <label>Ссылка на цифровую копию<input name="source" type="url" required placeholder="https://archive.org/details/…"></label>
      <label class="wide">Почему эта книга и где она в библиографии<textarea name="note" rows="2" placeholder="Cross № …; описывает поездку по Якутии…"></textarea></label>
      <div class="wide"><button class="on" type="submit">Добавить в очередь</button></div>
    </form>
    <h2 style="margin-top:40px">Очередь</h2>
    <div class="scroll"><table><thead><tr><th>Автор</th><th>Заглавие</th><th class="n">Год</th><th>Источник</th><th>Предложил</th><th>Статус</th></tr></thead><tbody>${D.queue.slice().reverse().map((b) => `<tr><td>${esc(b.author)}</td><td>${esc(b.title)}</td><td class="n">${esc(b.year)}</td><td><a href="${esc(b.source)}">ссылка</a></td><td class="small">${esc(b.by)}, ${esc(b.date)}</td><td><span class="status ${b.status === 'added' ? 'rec' : 'draft'}">${({added: 'в корпусе', queued: 'текст скачан, ждёт сборки', error: 'ошибка', needs_manual: 'нужна ссылка на IA, Gutenberg или Gallica', duplicate: 'уже в корпусе'})[b.status] || 'в очереди'}</span>${b.message ? `<div class="small mute">${esc(b.message)}</div>` : ''}</td></tr>`).join('') || '<tr><td colspan="6" class="mute">Очередь пуста.</td></tr>'}</tbody></table></div>
  </div></section>`;
  document.getElementById('bf').addEventListener('submit', async (e) => {
    e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)); const btn = e.target.querySelector('button'); btn.disabled = true;
    try { D.queue = await commitJSON('data/review/books_queue.json', (Q) => { Q.push({...f, year: +f.year, by: WHO, date: today(), status: 'proposed'}); return Q; }, `Новая книга в очередь: ${f.author}, ${f.year}`, []); toast('Книга добавлена в очередь.'); books(); }
    catch (err) { toast('Не сохранено: ' + err.message, true); btn.disabled = false; }
  });
}

// ---------- иллюстрации ----------
const KINDS = {people: 'люди', portrait: 'портрет', view: 'вид', map: 'карта', nature: 'природа', object: 'предмет', other: 'прочее'};
async function ills(arg) {
  A.innerHTML = '<div class="wrap loading">Загрузка иллюстраций…</div>';
  const [I, rev] = await Promise.all([D.ill ||= site('data/illustrations.json'), readJSON('data/review/illustrations_review.json', {})]);
  const R = rev.data, items = I.items, heroSet = new Set(I.hero);
  const books = [...new Set(items.map((x) => x.w))].sort((a, b) => (D.W[a]?.year || 0) - (D.W[b]?.year || 0));
  const st = {w: '', f: 'todo', page: 0}; const PER = 40; const ch = {};
  A.innerHTML = `<section class="wrap band"><h1>Иллюстрации</h1>
    <p class="lede">Проверьте подпись (исправьте ошибки распознавания), добавьте перевод, уточните тип, поверните картинку, если она лежит боком, и уберите то, что иллюстрацией не является. Отметка «на главную» включает картинку в смену на главной странице. Изменения сохраняются одной кнопкой внизу.</p>
    <div class="row"><label>Книга <select id="iw"><option value="">все (${items.length})</option>${books.map((w) => `<option value="${w}">${esc(D.W[w] ? D.W[w].label : w)} (${items.filter((x) => x.w === w).length})</option>`).join('')}</select></label>
    <label>Показать <select id="if"><option value="todo">непроверенные</option><option value="nocap">без подписи</option><option value="hero">на главной</option><option value="done">проверенные</option><option value="">все</option></select></label></div>
    <div id="ilist" class="ilist"></div><div class="row" id="ipg"></div>
    <p class="savebar"><button id="isave" class="primary" disabled>Сохранить изменения</button> <span id="icnt" class="mute"></span></p></section>`;
  const val = (x, k, d) => (ch[x.id] && k in ch[x.id]) ? ch[x.id][k] : (R[x.id] && k in R[x.id]) ? R[x.id][k] : d;
  const draw = () => {
    let L = items.filter((x) => !st.w || x.w === st.w);
    if (st.f === 'todo') L = L.filter((x) => !R[x.id]); else if (st.f === 'done') L = L.filter((x) => R[x.id]);
    else if (st.f === 'nocap') L = L.filter((x) => !val(x, 'caption', x.c)); else if (st.f === 'hero') L = L.filter((x) => val(x, 'hero', heroSet.has(x.id)));
    const pages = Math.ceil(L.length / PER); st.page = Math.min(st.page, Math.max(0, pages - 1));
    document.getElementById('ilist').innerHTML = L.slice(st.page * PER, st.page * PER + PER).map((x) => { const rot = val(x, 'rot', 0), rej = val(x, 'status', '') === 'rejected';
      return `<div class="icard${rej ? ' rej' : ''}" data-id="${x.id}"><div class="iimg"><img src="${x.t}" style="transform:rotate(${rot}deg)" loading="lazy" alt=""></div>
      <div class="ifields"><div class="small mute">${esc(D.W[x.w]?.label || x.w)} · <a href="${x.src === 'pg' ? x.u : `https://archive.org/details/${x.ia}/page/n${x.n}/mode/1up`}" target="_blank" rel="noopener">${x.src === 'pg' ? 'Gutenberg' : 'скан'}</a>${x.p ? ` · <a href="./#book-${x.w.replace(/_/g, '-')}-p${x.p}" target="_blank">текст рядом</a>` : ''}</div>
      <label>Подпись<input data-k="caption" value="${esc(val(x, 'caption', x.c))}"></label>
      <label>Перевод<input data-k="ru" value="${esc(val(x, 'ru', x.ru || ''))}" placeholder="по-русски"></label>
      <div class="row"><select data-k="kind">${Object.entries(KINDS).map(([k, t]) => `<option value="${k}" ${val(x, 'kind', x.k) === k ? 'selected' : ''}>${t}</option>`).join('')}</select>
      <button type="button" data-rot="-90" title="Повернуть против часовой">↺</button><button type="button" data-rot="90" title="Повернуть по часовой">↻</button>
      <label class="ck"><input type="checkbox" data-k="hero" ${val(x, 'hero', heroSet.has(x.id)) ? 'checked' : ''}> на главную</label>
      <label class="ck"><input type="checkbox" data-k="rejected" ${rej ? 'checked' : ''}> не иллюстрация</label></div></div></div>`; }).join('') || '<p class="mute">Здесь пусто.</p>';
    document.getElementById('ipg').innerHTML = pages > 1 ? Array.from({length: pages}, (_, i) => `<button type="button" data-p="${i}" ${i === st.page ? 'class="on"' : ''}>${i + 1}</button>`).join('') : '';
    const n = Object.keys(ch).length; document.getElementById('isave').disabled = !n; document.getElementById('icnt').textContent = n ? `изменено: ${n}` : '';
  };
  const set = (id, k, v) => { (ch[id] ||= {})[k] = v; const n = Object.keys(ch).length; document.getElementById('isave').disabled = !n; document.getElementById('icnt').textContent = `изменено: ${n}`; };
  const list = document.getElementById('ilist');
  list.addEventListener('input', (e) => { const c = e.target.closest('.icard'), k = e.target.dataset.k; if (!c || !k) return;
    if (k === 'rejected') { set(c.dataset.id, 'status', e.target.checked ? 'rejected' : 'checked'); c.classList.toggle('rej', e.target.checked); }
    else set(c.dataset.id, k, e.target.type === 'checkbox' ? e.target.checked : e.target.value); });
  list.addEventListener('click', (e) => { const b = e.target.closest('[data-rot]'); if (!b) return; const c = b.closest('.icard'), x = items.find((y) => y.id === c.dataset.id);
    const r = ((val(x, 'rot', 0) + +b.dataset.rot) % 360 + 360) % 360; set(x.id, 'rot', r); c.querySelector('img').style.transform = `rotate(${r}deg)`; });
  document.getElementById('ipg').addEventListener('click', (e) => { const b = e.target.closest('[data-p]'); if (b) { st.page = +b.dataset.p; draw(); scrollTo(0, 0); } });
  document.getElementById('iw').onchange = (e) => { st.w = e.target.value; st.page = 0; draw(); };
  document.getElementById('if').onchange = (e) => { st.f = e.target.value; st.page = 0; draw(); };
  document.getElementById('isave').onclick = async (e) => { e.target.disabled = true;
    try { const n = Object.keys(ch).length;
      await commitJSON('data/review/illustrations_review.json', (Q) => { for (const [id, v] of Object.entries(ch)) { const prev = Q[id] || {}; Q[id] = {...prev, ...v, status: v.status || (prev.status === 'rejected' ? 'rejected' : 'checked'), by: WHO, date: today()}; } return Q; }, `Иллюстрации: проверено ${n}`);
      toast(`Сохранено: ${n}. На сайте — через 1–2 минуты.`); ills(); } catch (err) { toast(err.message, true); e.target.disabled = false; } };
  draw();
}

// ---------- экспертная проверка разметки выборки ----------
// 250 описаний коренных народов размечены предварительно (языковая модель по протоколу проекта).
// Эксперт подтверждает или исправляет каждую метку; решения — data/review/annotation_review.json (кто и когда),
// конвейер (09_expert_models.py) берёт экспертные метки вместо предварительных.
const POL = {pos: 'положительная', neg: 'отрицательная', neu: 'нейтральная', amb: 'амбивалентная', invalid: 'не описание народа'};
const OBS = {personal: 'личное наблюдение', reported: 'пересказ', bookish: 'из книг', generalization: 'обобщение'};
const FRAME = {ethno: 'этнографическое описание', contact: 'бытовой контакт', econ: 'хозяйство и торговля', relig: 'религия', conflict: 'конфликт', civ: 'иерархия «цивилизованности»', decline: 'упадок, вымирание', admin: 'власть', other: 'другое', '-': '—'};
async function ann() {
  A.innerHTML = '<div class="wrap loading">Загрузка выборки…</div>';
  const [U, rev] = await Promise.all([site('data/review/annotation_units.json'), readJSON('data/review/annotation_review.json', {})]);
  const R = rev.data, ch = {}, st = {f: 'todo', page: 0}, PER = 20;
  const done = () => U.filter((u) => R[u.id]).length;
  A.innerHTML = `<section class="wrap band"><h1>Проверка разметки</h1>
    <p class="lede">Предварительную разметку выборки сделала языковая модель по протоколу проекта. Прочитайте фрагмент и подтвердите или исправьте оценку, источник знания и рамку описания. Проверенные единицы получат ваше имя как разметчика; пока проверены не все, выводы на сайте помечены как предварительные.</p>
    <p class="mute">Проверено: <b id="adone">${done()}</b> из ${U.length}. Протокол разметки — <a href="https://github.com/${REPO}/blob/main/pipeline/validation/ANNOTATION_PROTOCOL.md" target="_blank" rel="noopener">ANNOTATION_PROTOCOL.md</a>.</p>
    <div class="row"><label>Показать <select id="af"><option value="todo">непроверенные</option><option value="done">проверенные</option><option value="all">все</option></select></label></div>
    <div id="alist"></div><div class="row" id="apg"></div>
    <p class="savebar"><button id="asave" class="primary" disabled>Сохранить проверку</button> <span id="acnt" class="mute"></span></p></section>`;
  const v = (u, k) => (ch[u.id] && k in ch[u.id]) ? ch[u.id][k] : (R[u.id] && k in R[u.id]) ? R[u.id][k] : u[k];
  const sel = (u, k, M) => `<select data-k="${k}">${Object.entries(M).map(([a, t]) => `<option value="${a}" ${v(u, k) === a ? 'selected' : ''}>${t}${u[k] === a ? ' ·' : ''}</option>`).join('')}</select>`;
  const draw = () => {
    let L = U; if (st.f === 'todo') L = U.filter((u) => !R[u.id]); else if (st.f === 'done') L = U.filter((u) => R[u.id]);
    const pages = Math.ceil(L.length / PER); st.page = Math.min(st.page, Math.max(0, pages - 1));
    document.getElementById('alist').innerHTML = L.slice(st.page * PER, st.page * PER + PER).map((u) => `<div class="acard${R[u.id] ? ' ok' : ''}" data-id="${u.id}">
      <div class="small mute">${esc(u.work)} · ${esc(u.gn)} · <a href="./#book-${u.w.replace(/_/g, '-')}-p${u.pid.split('_p').pop()}" target="_blank" rel="noopener">абзац</a>${R[u.id] ? ` · проверил(а) ${esc(R[u.id].by)}, ${esc(R[u.id].date)}` : ''}</div>
      <blockquote>${esc(u.t)}</blockquote>
      <div class="row">${sel(u, 'pol', POL)} ${sel(u, 'obs', OBS)} ${sel(u, 'frame', FRAME)}</div>
      <label>Комментарий<input data-k="note" value="${esc(v(u, 'note') || '')}" placeholder="почему изменено (необязательно)"></label>
      <label class="ck"><input type="checkbox" data-k="confirm" ${ch[u.id] ? 'checked' : ''}> проверено</label>
      <p class="small mute">Точкой (·) отмечена предварительная метка${u.st ? '; предварительный комментарий: ' + esc(u.st) : ''}.</p></div>`).join('') || '<p class="mute">Здесь пусто.</p>';
    document.getElementById('apg').innerHTML = pages > 1 ? Array.from({length: pages}, (_, i) => `<button type="button" data-p="${i}" ${i === st.page ? 'class="on"' : ''}>${i + 1}</button>`).join('') : '';
    upd();
  };
  const upd = () => { const n = Object.keys(ch).length; document.getElementById('asave').disabled = !n; document.getElementById('acnt').textContent = n ? `к сохранению: ${n}` : ''; };
  const list = document.getElementById('alist');
  list.addEventListener('input', (e) => { const c = e.target.closest('.acard'), k = e.target.dataset.k; if (!c || !k) return; const id = c.dataset.id;
    if (k === 'confirm') { if (e.target.checked) ch[id] ||= {}; else delete ch[id]; }
    else { (ch[id] ||= {})[k] = e.target.value; c.querySelector('[data-k="confirm"]').checked = true; }
    upd(); });
  document.getElementById('apg').addEventListener('click', (e) => { const b = e.target.closest('[data-p]'); if (b) { st.page = +b.dataset.p; draw(); scrollTo(0, 0); } });
  document.getElementById('af').onchange = (e) => { st.f = e.target.value; st.page = 0; draw(); };
  document.getElementById('asave').onclick = async (e) => { e.target.disabled = true;
    try { const n = Object.keys(ch).length;
      await commitJSON('data/review/annotation_review.json', (Q) => { for (const [id, x] of Object.entries(ch)) { const u = U.find((y) => y.id === id);
        Q[id] = {pol: x.pol ?? Q[id]?.pol ?? u.pol, obs: x.obs ?? Q[id]?.obs ?? u.obs, frame: x.frame ?? Q[id]?.frame ?? u.frame, note: x.note ?? Q[id]?.note ?? '', by: WHO, date: today()}; } return Q; }, `Разметка: проверено ${n}`);
      toast(`Сохранено: ${n}.`); ann(); } catch (err) { toast(err.message, true); e.target.disabled = false; } };
  draw();
}

// ---------- смысловой слой: тексты абзацев по сквозному номеру (как в конкордансе) ----------
let SMETA = null;
async function smeta() {
  if (SMETA) return SMETA;
  const m = await site('data/search/meta.json'); m.offs = m.books.map((b) => b.o); m.byId = Object.fromEntries(m.books.map((b) => [b.id, b])); m.blocks = {};
  return (SMETA = m);
}
function sloc(m, gi) { let lo = 0, hi = m.offs.length - 1; while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (m.offs[mid] <= gi) lo = mid; else hi = mid - 1; }
  const b = m.books[lo]; let k = gi - b.o, kk = k, pid = 0; for (const [s, n] of b.r) { if (kk < n) { pid = s + kk; break; } kk -= n; } return {w: b.id, k, p: String(pid).padStart(5, '0')}; }
function sgi(m, w, pid) { const b = m.byId[w]; if (!b) return null; let k = 0; for (const [s, n] of b.r) { if (+pid >= s && +pid < s + n) return b.o + k + +pid - s; k += n; } return null; }
async function stext(gi) { const m = await smeta(), L = sloc(m, gi), j = Math.floor(L.k / m.block); const B = await (m.blocks[L.w + j] ||= site(`data/search/t/${L.w}-${j}.json`)); return {...L, t: B[L.k % m.block][2]}; }
const wlab = (w) => (D.W[w] ? `${D.W[w].label} · ${D.W[w].lang}` : w);

// ---------- проверка поиска по смыслу (слепая оценка) ----------
// Пул: data/review/semantic_eval.json (по запросу — объединение первых 10 абзацев трёх режимов, порядок случайный).
// Оценки: data/review/semantic_eval_review.json = {запрос: {gi: {r: 0|1|2, by, date}}}.
async function sem(qid) {
  A.innerHTML = '<div class="wrap loading">Загрузка…</div>';
  const [pool, rev] = await Promise.all([site('data/review/semantic_eval.json'), readJSON('data/review/semantic_eval_review.json', {})]);
  const R = rev.data, Q = pool.queries, ch = {};
  const nDone = (q) => q.items.filter((g) => R[q.id] && R[q.id][g] != null).length;
  const rel = (q, g) => (R[q.id] && R[q.id][g] ? R[q.id][g].r : null);
  // показатели по оценённым запросам (все абзацы пула оценены)
  const RUNS = {lex: 'точный поиск (BM25)', site_ru: 'по смыслу на сайте (e5)', bge_ru: 'bge-m3 (без браузера)'};
  const metrics = () => { const full = Q.filter((q) => nDone(q) === q.items.length); if (!full.length) return '<p class="mute">Показатели появятся, когда будет полностью оценён хотя бы один запрос.</p>';
    const dcg = (L) => L.reduce((a, r, i) => a + (2 ** r - 1) / Math.log2(i + 2), 0);
    const row = (k) => { let p = 0, nd = 0, m = 0; for (const q of full) { const L = q.runs[k].map((g) => rel(q, g) || 0); p += L.filter((r) => r >= 1).length / 10; m += L.reduce((a, b) => a + b, 0) / 10;
      const ideal = q.items.map((g) => rel(q, g) || 0).sort((a, b) => b - a).slice(0, 10); nd += dcg(ideal) ? dcg(L) / dcg(ideal) : 0; }
      return `<tr><td>${RUNS[k]}</td><td class="n">${(p / full.length).toFixed(2)}</td><td class="n">${(m / full.length).toFixed(2)}</td><td class="n">${(nd / full.length).toFixed(2)}</td></tr>`; };
    return `<table><thead><tr><th>Режим</th><th class="n">P@10 (≥ 1)</th><th class="n">ср. оценка</th><th class="n">nDCG@10</th></tr></thead><tbody>${Object.keys(RUNS).map(row).join('')}</tbody></table><p class="small mute">По ${full.length} полностью оценённым запросам из ${Q.length}. nDCG@10 считается относительно лучшего порядка абзацев пула.</p>`; };
  if (!qid || !Q.find((q) => q.id === qid)) {
    A.innerHTML = `<section class="wrap band"><h1>Проверка поиска по смыслу</h1>
      <p class="lede">Для каждого проверочного запроса собраны абзацы, найденные тремя способами: точным поиском по словам, поиском по смыслу на сайте и более сильной моделью bge-m3. Способ не указан, порядок случайный. Оцените, насколько абзац отвечает запросу: <b>2</b> — о том, <b>1</b> — отчасти, <b>0</b> — не о том. По оценкам считаются показатели качества; поиск по смыслу открывается читателям как основной режим, только если он не уступает точному.</p>
      <h2>Показатели</h2>${metrics()}
      <h2>Запросы</h2><div class="scroll"><table><thead><tr><th>Запрос</th><th class="n">Абзацев</th><th class="n">Оценено</th></tr></thead><tbody>${Q.map((q) => `<tr class="click"><td><a href="#sem/${q.id}">${esc(q.ru)}</a></td><td class="n">${q.items.length}</td><td class="n">${nDone(q)}</td></tr>`).join('')}</tbody></table></div></section>`;
    return;
  }
  const q = Q.find((x) => x.id === qid), idx = Q.indexOf(q);
  A.innerHTML = `<section class="wrap band"><p><a href="#sem">← все запросы</a></p><h1>«${esc(q.ru)}»</h1><p class="mute">${esc(q.en)} · запрос ${idx + 1} из ${Q.length}</p>
    <div id="slist"><p class="mute">Загрузка абзацев…</p></div>
    <p class="savebar"><button id="ssave" class="primary" disabled>Сохранить оценки</button> <span id="scnt" class="mute"></span> ${idx + 1 < Q.length ? `<a href="#sem/${Q[idx + 1].id}">следующий запрос →</a>` : ''}</p></section>`;
  const T = await Promise.all(q.items.map(stext));
  document.getElementById('slist').innerHTML = T.map((x, i) => { const g = q.items[i], r = rel(q, g);
    return `<div class="acard${r != null ? ' ok' : ''}" data-g="${g}"><div class="small mute">${i + 1}. ${esc(wlab(x.w))} · <a href="./#book-${x.w}-p${x.p}" target="_blank" rel="noopener">абз. ${+x.p}</a>${r != null ? ` · оценил(а) ${esc(R[q.id][g].by)}` : ''}</div>
      <blockquote lang="${esc(D.W[x.w] ? D.W[x.w].lang : '')}">${esc(x.t)}</blockquote>
      <div class="row seg">${[2, 1, 0].map((v) => `<button type="button" data-r="${v}" class="${r === v ? 'on' : ''}">${v} — ${pool.scale[v]}</button>`).join('')}</div></div>`; }).join('');
  const upd = () => { const n = Object.keys(ch).length; document.getElementById('ssave').disabled = !n; document.getElementById('scnt').textContent = n ? `к сохранению: ${n}` : ''; };
  document.getElementById('slist').addEventListener('click', (e) => { const b = e.target.closest('[data-r]'); if (!b) return; const c = b.closest('.acard'); ch[c.dataset.g] = +b.dataset.r; c.querySelectorAll('[data-r]').forEach((x) => x.classList.toggle('on', x === b)); upd(); });
  document.getElementById('ssave').onclick = async (e) => { e.target.disabled = true;
    try { const n = Object.keys(ch).length; await commitJSON('data/review/semantic_eval_review.json', (X) => { X[q.id] ||= {}; for (const [g, r] of Object.entries(ch)) X[q.id][g] = {r, by: WHO, date: today()}; return X; }, `Поиск по смыслу: оценки «${q.ru}» (${n})`);
      toast(`Сохранено: ${n}.`); sem(qid); } catch (err) { toast(err.message, true); e.target.disabled = false; } };
}

// ---------- кандидаты в заимствования по смыслу ----------
// data/semantic/reuse_candidates.json (pipeline/semantic/reuse.py); решения — data/review/semantic_reuse_review.json = {ключ: {v, note, by, date}}.
const RV = {borrow: 'заимствование (пересказ, перевод, цитата)', source: 'общий источник', theme: 'только сходная тема', error: 'ошибка (служебный текст, распознавание)'};
async function reuse() {
  A.innerHTML = '<div class="wrap loading">Загрузка…</div>';
  const [C, rev] = await Promise.all([site('data/semantic/reuse_candidates.json'), readJSON('data/review/semantic_reuse_review.json', {})]);
  const R = rev.data, ch = {}, st = {f: 'xl', todo: true, page: 0}, PER = 10;
  const key = (r) => `${r.b}_${r.bp}|${r.s}_${r.sp}`;
  A.innerHTML = `<section class="wrap band"><h1>Заимствования: кандидаты по смыслу</h1>
    <p class="lede">Пары абзацев из разных книг, очень близкие по смыслу (модель bge-m3), которых нет среди дословных совпадений 8-грамм. Так находятся пересказы, переводы и сокращённые цитаты — в том числе между книгами на разных языках. Прочитайте оба абзаца и отметьте, что это. Решения сохраняются в <code>data/review/semantic_reuse_review.json</code>; подтверждённые пары — материал для раздела «Общие отрывки» и для статей о том, как сведения переходили из книги в книгу.</p>
    <p class="mute">Кандидатов: ${C.length}; межъязыковых — ${C.filter((r) => r.xl).length}; проверено — <b>${C.filter((r) => R[key(r)]).length}</b>.</p>
    <div class="row"><label>Показать <select id="rf"><option value="xl">на разных языках, разные авторы</option><option value="same">на одном языке, не дословно</option><option value="verb">на одном языке, близко к дословному</option><option value="sa">у одного автора (самоповторы, переводы своей книги)</option><option value="all">все</option></select></label>
      <label class="ck"><input type="checkbox" id="rt" checked> только непроверенные</label></div>
    <div id="rlist"></div><div class="row" id="rpg"></div>
    <p class="savebar"><button id="rsave" class="primary" disabled>Сохранить</button> <span id="rcnt" class="mute"></span></p></section>`;
  const flt = (r) => (st.f === 'xl' ? r.xl && !r.sa : st.f === 'same' ? !r.xl && r.ov < 0.2 && !r.sa : st.f === 'verb' ? !r.xl && r.ov >= 0.2 : st.f === 'sa' ? r.sa : true) && (!st.todo || !R[key(r)]);
  const draw = async () => {
    const L = C.filter(flt), pages = Math.ceil(L.length / PER); st.page = Math.min(st.page, Math.max(0, pages - 1));
    const P = L.slice(st.page * PER, st.page * PER + PER), m = await smeta();
    const T = await Promise.all(P.map(async (r) => [await stext(sgi(m, r.b, r.bp)), await stext(sgi(m, r.s, r.sp))]));
    document.getElementById('rlist').innerHTML = P.map((r, i) => { const k = key(r), v = (ch[k] || R[k] || {}).v;
      return `<div class="acard${R[k] ? ' ok' : ''}" data-k="${esc(k)}"><div class="small mute">близость ${(r.c / 1000).toFixed(3)} · общих 5-грамм ${Math.round(r.ov * 100)} %${r.sa ? ' · тот же автор' : ''}${R[k] ? ` · проверил(а) ${esc(R[k].by)}, ${esc(R[k].date)}` : ''}</div>
        <div class="cols"><div><p class="small"><b>${esc(wlab(r.b))}</b>, <a href="./#book-${r.b}-p${r.bp}" target="_blank" rel="noopener">абз. ${+r.bp}</a> (позднее)</p><blockquote>${esc(T[i][0].t)}</blockquote></div>
          <div><p class="small"><b>${esc(wlab(r.s))}</b>, <a href="./#book-${r.s}-p${r.sp}" target="_blank" rel="noopener">абз. ${+r.sp}</a> (ранее)</p><blockquote>${esc(T[i][1].t)}</blockquote></div></div>
        <div class="row seg">${Object.entries(RV).map(([a, t]) => `<button type="button" data-v="${a}" class="${v === a ? 'on' : ''}">${t}</button>`).join('')}</div>
        <label>Комментарий<input data-n value="${esc((ch[k] || R[k] || {}).note || '')}" placeholder="например: перевод с указанием источника на с. 42"></label></div>`; }).join('') || '<p class="mute">Здесь пусто.</p>';
    document.getElementById('rpg').innerHTML = pages > 1 ? Array.from({length: pages}, (_, i) => `<button type="button" data-p="${i}" ${i === st.page ? 'class="on"' : ''}>${i + 1}</button>`).join('') : '';
  };
  const upd = () => { const n = Object.keys(ch).length; document.getElementById('rsave').disabled = !n; document.getElementById('rcnt').textContent = n ? `к сохранению: ${n}` : ''; };
  const list = document.getElementById('rlist');
  list.addEventListener('click', (e) => { const b = e.target.closest('[data-v]'); if (!b) return; const c = b.closest('.acard'), k = c.dataset.k; ch[k] = {...(ch[k] || {}), v: b.dataset.v}; c.querySelectorAll('[data-v]').forEach((x) => x.classList.toggle('on', x === b)); upd(); });
  list.addEventListener('input', (e) => { if (!e.target.hasAttribute('data-n')) return; const k = e.target.closest('.acard').dataset.k; ch[k] = {...(ch[k] || {}), note: e.target.value}; upd(); });
  document.getElementById('rpg').addEventListener('click', (e) => { const b = e.target.closest('[data-p]'); if (b) { st.page = +b.dataset.p; draw(); scrollTo(0, 0); } });
  document.getElementById('rf').onchange = (e) => { st.f = e.target.value; st.page = 0; draw(); };
  document.getElementById('rt').onchange = (e) => { st.todo = e.target.checked; st.page = 0; draw(); };
  document.getElementById('rsave').onclick = async (e) => { e.target.disabled = true;
    try { const bad = Object.entries(ch).filter(([, x]) => !x.v); if (bad.length) throw new Error('Выберите решение для каждой изменённой пары.');
      const n = Object.keys(ch).length; await commitJSON('data/review/semantic_reuse_review.json', (X) => { for (const [k, x] of Object.entries(ch)) X[k] = {v: x.v, note: x.note ?? X[k]?.note ?? '', by: WHO, date: today()}; return X; }, `Заимствования по смыслу: проверено ${n}`);
      toast(`Сохранено: ${n}.`); reuse(); } catch (err) { toast(err.message, true); e.target.disabled = false; } };
  draw();
}

// ---------- публикации ----------
async function pubs() {
  const {data: P} = await readJSON('data/publications.json', []);
  const STP = {published: 'опубликовано', accepted: 'принято к печати (есть справка)', submitted: 'на рецензировании'}, TY = {article: 'статья', monograph: 'монография', chapter: 'глава', conference: 'тезисы / доклад', dataset: 'набор данных'};
  A.innerHTML = `<section class="band"><div class="wrap">
    <h1>Публикации</h1>
    <p>Список выводится на странице «Публикации». Если заполнено поле «Готовая ссылка», она показывается как есть; иначе ссылка собирается из полей.</p>
    <ol class="refs">${P.map((p, i) => `<li><span class="ref">${esc(p.cite || [p.authors, p.title, p.venue, p.year].filter(Boolean).join('. '))}</span> <span class="status">${esc(TY[p.type] || p.type || 'статья')}</span> <span class="status ${p.status === 'published' ? 'rec' : 'draft'}">${esc(STP[p.status] || p.status)}</span> <a href="#" data-e="${i}">изменить</a> · <a href="#" data-d="${i}">удалить</a></li>`).join('')}</ol>
    <h2 id="pfh">Добавить публикацию</h2>
    <form id="pf" class="aform grid2">
      <label>Тип<select name="type">${Object.entries(TY).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label>
      <label>Статус<select name="status">${Object.entries(STP).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label>
      <label>Авторы<input name="authors" placeholder="Алексеев П. В., Шарыпова В. С."></label>
      <label>Название<input name="title"></label>
      <label>Название по-английски (для английской версии; названия книг — между *звёздочками*)<input name="title_en"></label>
      <label>Журнал, сборник, издательство<input name="venue"></label>
      <label>Год<input name="year" type="number" min="2020" max="2035"></label>
      <label>Страницы, том, номер<input name="pages"></label>
      <label>DOI<input name="doi" placeholder="10.xxxx/…"></label>
      <label>Справка о принятии: дата (для «принято к печати»)<input name="accepted" type="date"></label>
      <label>Когда выйдет (например «№ 2, 2027»)<input name="issue"></label>
      <label>Ссылка на текст<input name="url" type="url"></label>
      <label>Народы (id через запятую)<input name="groups" placeholder="sakha, buryat"></label>
      <label class="wide">Готовая ссылка (необязательно)<textarea name="cite" rows="2"></textarea></label>
      <label class="wide">Аннотация<textarea name="abstract" rows="3"></textarea></label>
      <div class="wide"><button class="on" type="submit">Сохранить</button> <button type="reset">Очистить</button></div>
    </form></div></section>`;
  const form = document.getElementById('pf'); let edit = -1;
  A.querySelectorAll('[data-e]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); edit = +a.dataset.e; const p = P[edit];
    for (const el of form.elements) if (el.name) el.value = Array.isArray(p[el.name]) ? p[el.name].join(', ') : (p[el.name] ?? ''); document.getElementById('pfh').textContent = 'Изменить публикацию'; form.scrollIntoView({behavior: 'smooth'}); }));
  A.querySelectorAll('[data-d]').forEach((a) => a.addEventListener('click', async (e) => { e.preventDefault(); const i = +a.dataset.d; if (!confirm('Удалить публикацию из списка?')) return;
    try { await commitJSON('data/publications.json', (L) => { L.splice(i, 1); return L; }, 'Публикация удалена', []); toast('Удалено.'); pubs(); } catch (err) { toast(err.message, true); } }));
  form.addEventListener('reset', () => { edit = -1; document.getElementById('pfh').textContent = 'Добавить публикацию'; });
  form.addEventListener('submit', async (e) => { e.preventDefault(); const f = Object.fromEntries(new FormData(form));
    const rec = Object.fromEntries(Object.entries(f).filter(([, v]) => String(v).trim() !== '')); if (rec.year) rec.year = +rec.year; if (rec.groups) rec.groups = rec.groups.split(',').map((x) => x.trim()).filter(Boolean);
    if (!rec.cite && !rec.title) return toast('Заполните название или готовую ссылку.', true);
    try { await commitJSON('data/publications.json', (L) => { edit >= 0 ? (L[edit] = rec) : L.push(rec); return L; }, edit >= 0 ? 'Публикация изменена' : 'Публикация добавлена', []); toast('Сохранено. На сайте — через 1–2 минуты.'); pubs(); }
    catch (err) { toast('Не сохранено: ' + err.message, true); } });
}

// ---------- проект ----------
async function team() {
  const {data: P} = await readJSON('data/project.json', {});
  A.innerHTML = `<section class="band"><div class="wrap">
    <h1>Сведения о проекте</h1>
    <p>Из этих сведений собираются строка о гранте, блок «Коллектив» и ссылка для цитирования.</p>
    <form id="tf" class="aform">
      <label>Строка о поддержке<textarea name="acknowledgment" rows="2">${esc(P.acknowledgment || '')}</textarea></label>
      <div class="grid2"><label>Номер гранта<input name="grant" value="${esc(P.grant || '')}"></label><label>Страница проекта на сайте РНФ<input name="grant_url" value="${esc(P.grant_url || '')}"></label></div>
      <h2>Коллектив</h2>
      <div id="tm">${(P.team || []).map((t) => member(t)).join('')}</div>
      <p><button type="button" id="addm">Добавить участника</button></p>
      <button class="on" type="submit">Сохранить</button>
    </form></div></section>`;
  function member(t = {}) { return `<fieldset class="grid2 mem"><label>ФИО<input data-k="name" value="${esc(t.name || '')}"></label><label>Роль<input data-k="role" value="${esc(t.role || 'исполнитель')}"></label><label>Степень, должность<input data-k="degree" value="${esc(t.degree || '')}"></label><label>Организация<input data-k="org" value="${esc(t.org || '')}"></label><label>ORCID<input data-k="orcid" value="${esc(t.orcid || '')}" placeholder="0000-0000-0000-0000"></label><label>Google Scholar (user=…)<input data-k="scholar" value="${esc(t.scholar || '')}" placeholder="aV0CPWAAAAAJ"></label><label>Academia.edu (адрес профиля)<input data-k="academia" value="${esc(t.academia || '')}" placeholder="https://….academia.edu/…"></label><label>Scopus Author ID<input data-k="scopus" value="${esc(t.scopus || '')}" placeholder="57205061972"></label><label>Web of Science ResearcherID<input data-k="wos" value="${esc(t.wos || '')}" placeholder="Q-2212-2018"></label><p class="wide"><a href="#" class="rm">убрать участника</a></p></fieldset>`; }
  document.getElementById('addm').addEventListener('click', () => document.getElementById('tm').insertAdjacentHTML('beforeend', member()));
  document.getElementById('tm').addEventListener('click', (e) => { if (e.target.classList.contains('rm')) { e.preventDefault(); e.target.closest('fieldset').remove(); } });
  document.getElementById('tf').addEventListener('submit', async (e) => { e.preventDefault(); const f = e.target;
    const tm = [...f.querySelectorAll('.mem')].map((fs) => Object.fromEntries([...fs.querySelectorAll('[data-k]')].map((i) => [i.dataset.k, i.value.trim()]))).filter((t) => t.name);
    try { await commitJSON('data/project.json', (Q) => ({...Q, acknowledgment: f.acknowledgment.value.trim(), grant: f.grant.value.trim(), grant_url: f.grant_url.value.trim(), team: tm}), 'Сведения о проекте обновлены'); toast('Сохранено.'); }
    catch (err) { toast('Не сохранено: ' + err.message, true); } });
}

// ---------- журнал ----------
async function log() {
  A.innerHTML = '<div class="wrap loading">Загрузка журнала…</div>';
  const C = await gh(`/repos/${REPO}/commits?sha=${BRANCH}&per_page=40`);
  A.innerHTML = `<section class="band"><div class="wrap"><h1>Журнал изменений</h1><p>Последние 40 изменений в репозитории: из рабочего места и из конвейера.</p>
    <div class="scroll"><table><thead><tr><th>Когда</th><th>Что</th><th></th></tr></thead><tbody>${C.map((c) => `<tr><td class="small n">${esc(c.commit.author.date.slice(0, 16).replace('T', ' '))}</td><td>${esc(c.commit.message.split('\n')[0])}</td><td><a href="${esc(c.html_url)}">подробно</a></td></tr>`).join('')}</tbody></table></div></div></section>`;
}

start();
