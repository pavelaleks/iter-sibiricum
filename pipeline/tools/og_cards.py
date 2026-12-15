"""Картинки превью ссылок (og:image, 1200×630) для каждой книги, народа и места: img/og/{b,p,pl}/<id>-{ru,en}.jpg.

Слева — название и пара чисел шрифтами сайта. Справа — иллюстрация из книги (общественное достояние, data/illustrations.json)
с маленькой картой в углу; если подходящей иллюстрации нет — карта на всю правую часть. Иллюстрации тонируются в два цвета палитры сайта (--natural — без тонирования). Иллюстрация книги выбирается
из её собственных (виды, сцены, природа, портрет; с подписью источника, достаточного размера, не «пересвеченный» скан;
постановочные «типы» — в последнюю очередь); иллюстрация народа — только с привязкой, сверенной с подписью источника (data/verification.json → ill_tags). У мест сверенных привязок
иллюстраций пока нет, поэтому у них только карта. Карта:
  книга — её маршрут из открытой выгрузки (data/export/iter-sibiricum-routes.geojson, только остановки, сверенные
          с текстом); если маршрута нет — места Сибири, которые упоминаются в книге (data/bookgeo.json);
  народ — ареалы по этнографической карте 1914 г. (data/areas1914.geojson) и места, рядом с которыми его называют чаще всего;
  место — точка на карте и написания названия в источниках (data/export/iter-sibiricum-places.lpf.jsonld).
Страница маршрута /r/<книга>/ берёт картинку книги. Подложка — pipeline/data/og_basemap.json (pipeline/basemap/og_land.py).
Используются только данные, уже прошедшие проверку и показанные на сайте.

Запуск из корня сайта: python3 pipeline/tools/og_cards.py [--only b|p|pl] [--id <id>]   (нужны playwright и Chrome)
"""
import json, math, pathlib, re, sys, html, argparse
from collections import Counter

ROOT = pathlib.Path(__file__).resolve().parents[2]
D = ROOT / 'data'
OUT = ROOT / 'img/og'
ap = argparse.ArgumentParser()
ap.add_argument('--only', choices=['b', 'p', 'pl'])
ap.add_argument('--id')
ap.add_argument('--natural', action='store_true', help='иллюстрации как в источнике; по умолчанию — двухцветное тонирование в палитре сайта (чернила #13263a → бумага #f4efe4), чтобы жёлтая бумага и серые фото смотрелись одной серией')
args = ap.parse_args()

works = json.load(open(D / 'works.json', encoding='utf-8'))
groups = json.load(open(D / 'groups.json', encoding='utf-8'))
places = json.load(open(D / 'places.json', encoding='utf-8'))
bookgeo = json.load(open(D / 'bookgeo.json', encoding='utf-8'))
routes = json.load(open(D / 'export/iter-sibiricum-routes.geojson', encoding='utf-8'))['features']
lpf = json.load(open(D / 'export/iter-sibiricum-places.lpf.jsonld', encoding='utf-8'))['features']
areas = json.load(open(D / 'areas1914.geojson', encoding='utf-8'))['features']
base = json.load(open(ROOT / 'pipeline/data/og_basemap.json', encoding='utf-8'))
EN = json.loads(re.search(r'=\s*(\{.*\})\s*;?\s*$', (ROOT / 'assets/i18n-en.js').read_text(encoding='utf-8'), re.S).group(1))
tr = lambda s: EN.get(s, s)
PL = {p['id']: p for p in places}
W_BY_ID = {w['id']: w for w in works}
PLN = {p['name']: p for p in places}
GN = {g['name']: g for g in groups}


def plural(n, a, b, c):
    n = abs(int(n))
    return a if n % 10 == 1 and n % 100 != 11 else b if 2 <= n % 10 <= 4 and not 12 <= n % 100 <= 14 else c


bk = lambda n: 'book' if n == 1 else 'books'
num = lambda n, en: f'{n:,}'.replace(',', ',' if en else ' ')
e = lambda s: html.escape(str(s), quote=True)

# ---------- проекция: равноугольная коническая Ламберта, центр на 95° в. д. ----------
LON0, LAT1, LAT2, LATB = map(math.radians, (95, 45, 70, 55))
N_ = math.log(math.cos(LAT1) / math.cos(LAT2)) / math.log(math.tan(math.pi / 4 + LAT2 / 2) / math.tan(math.pi / 4 + LAT1 / 2))
F_ = math.cos(LAT1) * math.tan(math.pi / 4 + LAT1 / 2) ** N_ / N_
R0 = F_ / math.tan(math.pi / 4 + LATB / 2) ** N_


def proj(lon, lat):
    if lon < -125:
        lon += 360   # Чукотка и Аляска — по ту сторону 180°
    lat = max(min(lat, 85), 10)
    r = F_ / math.tan(math.pi / 4 + math.radians(lat) / 2) ** N_
    t = N_ * (math.radians(lon) - LON0)
    return r * math.sin(t), -(R0 - r * math.cos(t))   # y вниз, как в SVG


def ring_d(ring):
    pts = [proj(x, y) for x, y in ring]
    return 'M' + 'L'.join(f'{x:.4f} {y:.4f}' for x, y in pts) + 'Z'


def geom_d(g):
    polys = [g['c']] if g['t'] == 'Polygon' else g['c']
    return ''.join(ring_d(r) for p in polys for r in p)


def line_d(coords):
    return 'M' + 'L'.join('%.4f %.4f' % proj(x, y) for x, y in coords)


LAND = ''.join(geom_d(g) for g in base['land'])
LAKES = ''.join(geom_d(g) for g in base['lakes'])
RIVERS = ''.join(line_d(c) for g in base['rivers'] for c in ([g['c']] if g['t'] == 'LineString' else g['c']))

# ---------- область карты на картинке ----------
BOX = (610, 1165, 60, 570)   # куда вписывается объект


INSET = (980, 1180, 458, 610)   # маленькая карта поверх иллюстрации
K = 1.0   # множитель толщин и радиусов (на маленькой карте — мельче)


def fit(pts, min_span=0.1, box=None):
    """pts — точки в проекции; возвращает (масштаб, dx, dy) для transform."""
    MX0, MX1, MY0, MY1 = box or (BOX)
    xs, ys = [p[0] for p in pts], [p[1] for p in pts]
    cx, cy = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
    w, h = max(max(xs) - min(xs), min_span), max(max(ys) - min(ys), min_span * 0.7)
    s = min((MX1 - MX0) / w, (MY1 - MY0) / h) * 0.86
    return s, (MX0 + MX1) / 2 - cx * s, (MY0 + MY1) / 2 - cy * s


def dot(lon, lat, r, s, fill, stroke='none', sw=0, op=1):
    x, y = proj(lon, lat)
    return f'<circle cx="{x:.4f}" cy="{y:.4f}" r="{r * K / s:.5f}" fill="{fill}" fill-opacity="{op}" stroke="{stroke}" stroke-width="{sw * K:.2f}" vector-effect="non-scaling-stroke"/>'


CARMINE, BLUE = '#a3173a', '#2f6690'
FONTS = (ROOT / 'assets').as_uri() + '/'
PAGE = f"""<!doctype html><html><head><meta charset="utf-8"><base href="{FONTS}"><link rel="stylesheet" href="fonts.css"><style>
html,body{{margin:0;width:1200px;height:630px;overflow:hidden;background:#e9eff3}}
svg{{position:absolute;inset:0}}
.ph,.pane,#frame{{display:none}} body.photo .ph,body.photo .pane{{display:block}} body.photo .veil{{display:none}}
.pane{{position:absolute;left:0;top:0;width:560px;height:630px;background:#f4f7f9}}
.ph{{position:absolute;left:560px;top:0;width:640px;height:630px;object-fit:cover;filter:saturate(.85) contrast(1.03)}}
body.duo .ph{{filter:url(#duo)}}
body.photo .t{{width:440px}}
.cap{{font:italic 400 16px/1.35 "Literata Variable",Georgia,serif;color:#5a6b7c;margin:0 0 14px;display:none;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}} body.photo .cap{{display:-webkit-box}}
.veil{{position:absolute;inset:0;background:linear-gradient(90deg,#f4f7f9 0,#f4f7f9 500px,rgba(244,247,249,.9) 560px,rgba(244,247,249,0) 650px)}}
.t{{position:absolute;left:68px;top:56px;bottom:56px;width:490px;display:flex;flex-direction:column;color:#13263a}}
.k{{font:italic 500 26px "Literata Variable",Georgia,serif;color:{CARMINE};margin:0 0 auto}}
h1{{font:500 52px/1.08 "Literata Variable",Georgia,serif;margin:0 0 18px;letter-spacing:-.01em;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}}
h1.m{{font-size:44px}} h1.l{{font-size:37px}}
.m1{{font:500 24px/1.35 "Onest Variable",system-ui,sans-serif;color:#2b3c4d;margin:0 0 12px}}
.m2{{font:400 21px/1.4 "Onest Variable",system-ui,sans-serif;color:#4f6072;margin:0 0 auto;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}}
.u{{font:400 19px "Onest Variable",system-ui,sans-serif;color:#6a7b8c;margin:0}}
</style></head><body>
<div class="pane"></div><img class="ph" id="ph" alt="">
<svg width="0" height="0" style="position:absolute"><filter id="duo" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values=".3 .59 .11 0 0 .3 .59 .11 0 0 .3 .59 .11 0 0 0 0 0 1 0"/><feComponentTransfer><feFuncR type="table" tableValues="0.075 0.957"/><feFuncG type="table" tableValues="0.149 0.937"/><feFuncB type="table" tableValues="0.227 0.894"/></feComponentTransfer></filter></svg>
<svg viewBox="0 0 1200 630"><defs><clipPath id="cp"><rect id="cr" x="0" y="0" width="1200" height="630" rx="0"/></clipPath></defs>
<rect id="frame" x="976" y="454" width="208" height="160" rx="8" fill="#e9eff3" stroke="#fff" stroke-width="4"/><g clip-path="url(#cp)"><g id="g"><path d="{LAND}" fill="#f7f1e3" stroke="#d6cbb2" stroke-width=".7" vector-effect="non-scaling-stroke"/>
<path d="{RIVERS}" fill="none" stroke="#c3d3df" stroke-width=".9" vector-effect="non-scaling-stroke"/>
<path d="{LAKES}" fill="#e9eff3" stroke="#c3d3df" stroke-width=".6" vector-effect="non-scaling-stroke"/><g id="o"></g></g></g></svg>
<div class="veil"></div><div class="t"><p class="k">Iter Sibiricum</p><h1 id="h"></h1><p class="m1" id="m1"></p><p class="m2" id="m2"></p><p class="cap" id="cap"></p><p class="u">iter-sibiricum.ru</p></div></body></html>"""

SET = """async ([tf, o, h, cls, m1, m2, img, cap]) => { const $ = (i) => document.getElementById(i);
document.body.className = (img ? 'photo' : '') + (DUO ? ' duo' : ''); const ins = img && !o.includes('noinset'); $('frame').style.display = ins ? 'block' : 'none'; $('g').style.display = (img && !ins) ? 'none' : '';
const r = $('cr'); if (img) { r.setAttribute('x', 976); r.setAttribute('y', 454); r.setAttribute('width', 208); r.setAttribute('height', 160); r.setAttribute('rx', 8); }
else { r.setAttribute('x', 0); r.setAttribute('y', 0); r.setAttribute('width', 1200); r.setAttribute('height', 630); r.setAttribute('rx', 0); }
$('cap').textContent = cap || ''; if (img) { const ph = $('ph'); ph.src = img; await ph.decode().catch(() => {}); }
document.getElementById('g').setAttribute('transform', tf); document.getElementById('o').innerHTML = o;
const H = document.getElementById('h'); H.textContent = h; H.className = cls; document.getElementById('m1').textContent = m1; document.getElementById('m2').textContent = m2; }"""


def card(pts, overlay_fn, min_span, inset=False):
    global K
    K = 0.5 if inset else 1.0
    s, dx, dy = fit(pts, min_span, INSET if inset else None)
    o = overlay_fn(s)
    K = 1.0
    return f'matrix({s:.3f} 0 0 {s:.3f} {dx:.2f} {dy:.2f})', o


# ---------- иллюстрации ----------
ILL = json.load(open(D / 'illustrations.json', encoding='utf-8'))
HERO = set(ILL['hero'])
ILL_OK_TAGS = json.load(open(D / 'verification.json', encoding='utf-8'))['ill_tags']
BAD_CAP = re.compile(r'savage|sauvage|barbar|ugly|hässlich', re.I)
TYPES = re.compile(r'\btyp|\btype|\bтип', re.I)   # постановочные «типы» — ниже в выборе: сцены и виды предпочтительнее
KW_BOOK = {'view': 2.0, 'people': 1.6, 'nature': 1.2, 'portrait': 0.8}
KW_GROUP = {'people': 2.0, 'view': 1.5, 'nature': 0.8}


_TONE = {}


def tonal(x):
    """Отсекает «пересвеченные» сканы, где почти всё — чистый чёрный или белый (бинаризация при оцифровке)."""
    if x['id'] not in _TONE:
        from PIL import Image
        h = Image.open(ROOT / x['t']).convert('L').histogram()
        n = sum(h)
        _TONE[x['id']] = (sum(h[:28]) + sum(h[228:])) / n < 0.6
    return _TONE[x['id']]


def usable(x, kinds, min_h):
    return (x.get('c') and not BAD_CAP.search(x['c']) and x['k'] in kinds and 0.45 <= x['tw'] / max(1, x['th']) <= 1.9
            and x['th'] >= min_h and (ROOT / x['t']).exists() and tonal(x))


def pick(cands, kinds):
    def score(x):
        return (kinds[x['k']] + 3 * (x['id'] in HERO) + (x.get('rg') == 'sib') + 2 * x.get('a', 0) + x['th'] / 640
                - 2.5 * bool(TYPES.search(x['c'] + ' ' + (x.get('ru') or ''))))
    return max(cands, key=score) if cands else None


ILL_BY_BOOK = {}
for x in ILL['items']:
    if usable(x, KW_BOOK, 520):
        ILL_BY_BOOK.setdefault(x['w'], []).append(x)
ILL_BY_GROUP = {}
for x in ILL['items']:
    if x['id'] in ILL_OK_TAGS and usable(x, KW_GROUP, 450):
        tg = ILL_OK_TAGS[x['id']]['g']
        if tg:   # только первый народ в подписи: на «офицерах монгольской армии, обученных русскими» — монголы, а не русские
            ILL_BY_GROUP.setdefault(tg[0], []).append(x)


def ill_caption(x, lang, with_book):
    w = W_BY_ID[x['w']]
    c = (x.get('ru') or x['c']) if lang == 'ru' else x['c']
    c = c.strip().strip('"“”«»').rstrip('.')
    if with_book:
        return (f'Иллюстрация: «{c}» — {w["author"]}, {w["year"]}' if lang == 'ru' else f'Illustration: “{c}” — {w["author"]}, {w["year"]}')
    return (f'Иллюстрация из книги: «{c}»' if lang == 'ru' else f'Illustration from the book: “{c}”')


def h1cls(t, photo=False):
    a, b = (48, 26) if photo else (62, 34)
    return 'l' if len(t) > a else 'm' if len(t) > b else ''


# ---------- книги ----------
def in_region(lon, lat):
    """Евразия и север Тихого океана (как на подложке); остальное — Америка, тропики — на картинку не попадает."""
    return lat >= 15 and (-25 <= lon <= 180 or lon <= -125) and abs(lon) != 180


def route_parts(f):
    """Части маршрута в пределах региона; искусственные точки разрыва на 180° отбрасываются, части через 180° сшиваются."""
    g = f['geometry']
    raw = [p for part in ([g['coordinates']] if g['type'] == 'LineString' else g['coordinates']) for p in part]
    out, cur = [], []
    for lon, lat in raw:
        if abs(lon) == 180:
            continue
        if in_region(lon, lat):
            cur.append([lon, lat])
        elif cur:
            out.append(cur); cur = []
    if cur:
        out.append(cur)
    return [c for c in out if len(c) >= 2] or [c for c in out]


BYWORK = {}
for f in routes:
    BYWORK.setdefault(f['properties']['work'], []).append(f)


def book_cards():
    for w in works:
        rs = BYWORK.get(w['id'], [])
        lines = [c for f in rs for c in route_parts(f)]
        if lines:
            pts = [proj(x, y) for c in lines for x, y in c]

            def ov(s, lines=lines):
                o = ''.join(f'<path d="{line_d(c)}" fill="none" stroke="{CARMINE}" stroke-width="{3.2 * K:.2f}" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>' for c in lines)
                o += ''.join(dot(x, y, 3.6, s, '#fff', CARMINE, 1.6) for c in lines for x, y in c[1:-1])
                o += ''.join(dot(*c[0], 6.5, s, CARMINE, '#fff', 2) + dot(*c[-1], 5, s, '#fff', CARMINE, 2.4) for c in lines)
                return o
            n_stops = sum(len(f['properties']['stops']) for f in rs)
            yrs = sorted({f['properties']['years'] for f in rs})
            yrs_s = ', '.join(yrs)
        else:
            sib = [(PL[pid], n) for pid, n in bookgeo.get(w['id'], []) if pid in PL and PL[pid].get('sib') and PL[pid].get('lat') is not None]
            if not sib:
                sib = [(PL[pid], n) for pid, n in bookgeo.get(w['id'], []) if pid in PL and PL[pid].get('lat') is not None]
            if not sib:
                sib = [(PL['irkutsk'], 1)]
            pts = [proj(p['lon'], p['lat']) for p, _ in sib]
            mx = max(n for _, n in sib)

            def ov(s, sib=sib, mx=mx):
                return ''.join(dot(p['lon'], p['lat'], 4 + 14 * math.sqrt(n / mx), s, BLUE, '#fff', 1.2, .55) for p, n in sorted(sib, key=lambda t: -t[1]))
            n_stops, yrs_s = 0, ''
        ill = pick(ILL_BY_BOOK.get(w['id'], []), KW_BOOK)
        tf, o = card(pts, ov, 0.12, inset=bool(ill))
        img = (ROOT / ill['t']).as_uri() if ill else ''
        t = w.get('title_short') or w.get('title') or w['label']
        tg = [n for n, _ in (w.get('top_groups') or [])][:3]
        for lang in ('ru', 'en'):
            en = lang == 'en'
            m1 = f"{w['author']} · {w['year']}"
            if n_stops:
                m2 = (f"Route reconstructed from the text: {yrs_s} · {n_stops} stops" if en else
                      f"Маршрут по тексту: {yrs_s} · {n_stops} {plural(n_stops, 'остановка', 'остановки', 'остановок')}")
            else:
                names = ', '.join((GN[n].get('name_en') or n) if en and n in GN else n for n in tg)
                m2 = (f"Full text with links to every paragraph" + (f" · peoples: {names}" if names else '') if en else
                      f"Полный текст с ссылками на абзацы" + (f" · народы: {names}" if names else ''))
            yield 'b', w['id'], lang, (tf, o, t, h1cls(t, bool(ill)), m1, m2, img, ill_caption(ill, lang, False) if ill else '')


# ---------- народы ----------
AREAS = {}
for f in areas:
    for gid in f['properties']['groups']:
        AREAS.setdefault(gid, []).append(f['geometry'])


def group_cards():
    for g in groups:
        geoms = AREAS.get(g['id'], [])
        pls = [(PLN[n], c) for n, c in (g.get('places') or []) if n in PLN and PLN[n].get('lat') is not None]
        pls = [(p, c) for p, c in pls if c >= 0.08 * max(c for _, c in pls)][:10] if pls else []
        pts = [proj(p['lon'], p['lat']) for p, _ in pls]
        for gm in geoms:
            polys = [gm['coordinates']] if gm['type'] == 'Polygon' else gm['coordinates']
            pts += [proj(x, y) for p in polys for x, y in p[0][::5]]
        if not pts:
            pts = [proj(100, 60)]
        mx = max([c for _, c in pls] or [1])

        def ov(s, geoms=geoms, pls=pls, mx=mx):
            o = ''
            for gm in geoms:
                polys = [gm['coordinates']] if gm['type'] == 'Polygon' else gm['coordinates']
                d = ''.join(ring_d(r) for p in polys for r in p)
                o += f'<path d="{d}" fill="{BLUE}" fill-opacity=".2" stroke="{BLUE}" stroke-width="1.3" vector-effect="non-scaling-stroke"/>'
            o += ''.join(dot(p['lon'], p['lat'], 4 + 13 * math.sqrt(c / mx), s, CARMINE, '#fff', 1.3, .7) for p, c in sorted(pls, key=lambda t: -t[1]))
            return o
        ill = pick(ILL_BY_GROUP.get(g['id'], []), KW_GROUP)
        tf, o = card(pts, ov, 0.25, inset=bool(ill))
        if ill and not (geoms or pls):
            tf, o = 'none', '<!--noinset-->'
        elif not ill and not (geoms or pls):
            continue   # ни иллюстрации, ни мест на карте — страница берёт общую картинку сайта

        img = (ROOT / ill['t']).as_uri() if ill else ''
        forms = ' · '.join((g.get('forms') or [])[:5])
        for lang in ('ru', 'en'):
            en = lang == 'en'
            nm = (g.get('name_en') or g['name']) if en else g['name']
            nm = nm[:1].upper() + nm[1:]
            m1 = (f"{num(g['mentions'], en)} mentions in {g['works']} {bk(g['works'])}" if en else
                  f"{num(g['mentions'], en)} {plural(g['mentions'], 'упоминание', 'упоминания', 'упоминаний')} в {g['works']} {plural(g['works'], 'книге', 'книгах', 'книгах')}")
            m2 = (f"In the sources: {forms}" if en else f"В источниках: {forms}") if forms else ''
            yield 'p', g['id'], lang, (tf, o, nm, h1cls(nm, bool(ill)), m1, m2, img, ill_caption(ill, lang, True) if ill else '')


# ---------- места ----------
FORMS = {}
for f in lpf:
    pid = f['@id'].split('#')[1]
    cnt = Counter()
    for n in f['names']:
        c = [x for x in n.get('citations', []) if '#book-' in x['@id']]
        if c:
            cnt[n['toponym']] += len(c)
    FORMS[pid] = [t for t, _ in cnt.most_common(5)]


def place_cards():
    for p in places:
        if p.get('lat') is None:
            continue
        others = [q for q in places if q['id'] != p['id'] and q.get('lat') is not None and abs(q['lat'] - p['lat']) < 20 and abs(((q['lon'] - p['lon'] + 180) % 360) - 180) < 45]
        pts = [proj(p['lon'] - 16, p['lat'] - 8), proj(p['lon'] + 16, p['lat'] + 8)]

        def ov(s, p=p, others=others):
            o = ''.join(dot(q['lon'], q['lat'], 3.2, s, '#8a9aa8', '#fff', 1, .8) for q in others)
            return o + dot(p['lon'], p['lat'], 22, s, CARMINE, 'none', 0, .16) + dot(p['lon'], p['lat'], 8, s, CARMINE, '#fff', 2.4)
        tf, o = card(pts, ov, 0.1)
        forms = ' · '.join(FORMS.get(p['id'], [])[:5])
        for lang in ('ru', 'en'):
            en = lang == 'en'
            nm = tr(p['name']) if en else p['name']
            m1 = (f"{num(p['mentions'], en)} mentions in {p['works']} {bk(p['works'])}" if en else
                  f"{num(p['mentions'], en)} {plural(p['mentions'], 'упоминание', 'упоминания', 'упоминаний')} в {p['works']} {plural(p['works'], 'книге', 'книгах', 'книгах')}")
            m2 = (f"In the sources: {forms}" if en else f"В источниках: {forms}") if forms else ''
            yield 'pl', p['id'], lang, (tf, o, nm, h1cls(nm), m1, m2, '', '')


if __name__ == '__main__':
    from playwright.sync_api import sync_playwright
    gens = {'b': book_cards, 'p': group_cards, 'pl': place_cards}
    tmp = ROOT / 'pipeline/tools/_og_cards.html'
    tmp.write_text(PAGE, encoding='utf-8')
    n = 0
    with sync_playwright() as pw:
        br = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--allow-file-access-from-files'])
        pg = br.new_page(viewport={'width': 1200, 'height': 630})
        pg.goto(tmp.as_uri())
        pg.evaluate('document.fonts.ready')
        for kind, gen in gens.items():
            if args.only and kind != args.only:
                continue
            (OUT / kind).mkdir(parents=True, exist_ok=True)
            for k, oid, lang, data in gen():
                if args.id and oid != args.id:
                    continue
                pg.evaluate(SET.replace('DUO', 'false' if args.natural else 'true'), list(data))
                pg.evaluate('document.fonts.ready')
                pg.screenshot(path=str(OUT / k / f'{oid}-{lang}.jpg'), type='jpeg', quality=76)
                n += 1
        br.close()
    tmp.unlink()
    print('картинок:', n)
