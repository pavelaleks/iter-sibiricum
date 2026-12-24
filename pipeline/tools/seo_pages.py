"""Статические страницы для поисковых систем.

Сайт — одностраничное приложение с адресами после «#», а поисковики считают всё после «#» одной страницей.
Скрипт делает по лёгкой HTML-странице на каждую книгу (/b/<id>/), народ (/p/<id>/), место (/pl/<id>/)
и маршрут (/r/<id>/ — для книг с маршрутом в открытой выгрузки data/export/iter-sibiricum-routes.geojson)
на русском и английском (/en/...), с заголовком, описанием, разметкой schema.org и ссылкой в сам ресурс;
плюс sitemap.xml и robots.txt. Тексты книг на эти страницы не выносятся — только описание и счётчики.

У каждой страницы своя картинка превью img/og/<b|p|pl>/<id>-<ru|en>.jpg (pipeline/tools/og_cards.py; маршрут берёт
картинку книги); если картинки нет — общая img/og-<ru|en>.jpg.

Запуск из корня сайта: python3 pipeline/tools/seo_pages.py
"""
import json, html, pathlib, re, shutil, datetime

ROOT = pathlib.Path(__file__).resolve().parents[2]
D = ROOT / 'data'
BASE = 'https://iter-sibiricum.ru/'
TODAY = datetime.date.today().isoformat()
works = json.load(open(D / 'works.json', encoding='utf-8'))
groups = json.load(open(D / 'groups.json', encoding='utf-8'))
places = json.load(open(D / 'places.json', encoding='utf-8'))
P = json.load(open(D / 'project.json', encoding='utf-8'))
REC = json.load(open(D / 'reception.json', encoding='utf-8'))   # отклики в печати (pipeline/tools/reception.py)
MON = (['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'],
       ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
       ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'])
def rec_date(d, en):
    p = d.split('-')
    return p[0] if len(p) == 1 else f"{MON[1 if en else 2][int(p[1]) - 1]} {p[0]}" if len(p) == 2 else f"{int(p[2])} {MON[1 if en else 0][int(p[1]) - 1]} {p[0]}"
HAS_ROUTE = {w for w, v in json.load(open(D / 'review/journeys_review.json', encoding='utf-8')).items() if v.get('status') in ('checked', 'verified', 'reconstructed') and len(v.get('stops') or []) >= 2}  # книги с маршрутом на карте
ROUTES = {}
for _f in json.load(open(D / 'export/iter-sibiricum-routes.geojson', encoding='utf-8'))['features']:
    ROUTES.setdefault(_f['properties']['work'], []).append(_f['properties'])
for _v in ROUTES.values():
    _v.sort(key=lambda r: r['journey'])
EN = json.loads(re.search(r'=\s*(\{.*\})\s*;?\s*$', (ROOT / 'assets/i18n-en.js').read_text(encoding='utf-8'), re.S).group(1))
VER = re.search(r'site\.css\?v=(\d+)', (ROOT / 'index.html').read_text(encoding='utf-8')).group(1)
W = {w['id']: w for w in works}
G = {g['id']: g for g in groups}
GN = {g['name']: g for g in groups}
e = lambda s: html.escape(str(s if s is not None else ''), quote=True)
toH = lambda i: str(i).replace('_', '-')
tr = lambda s: EN.get(s, s)
LANG = {'en': ('английский', 'English'), 'de': ('немецкий', 'German'), 'fr': ('французский', 'French'), 'it': ('итальянский', 'Italian'), 'sv': ('шведский', 'Swedish'),
        'no': ('норвежский', 'Norwegian'), 'fi': ('финский', 'Finnish'), 'cs': ('чешский', 'Czech'), 'pl': ('польский', 'Polish'), 'nl': ('нидерландский', 'Dutch'),
        'da': ('датский', 'Danish'), 'hu': ('венгерский', 'Hungarian'), 'es': ('испанский', 'Spanish'), 'ru': ('русский', 'Russian')}
lang_name = lambda c, en: LANG.get(c, (c, c))[1 if en else 0]
num = lambda n, en: f'{n:,}'.replace(',', ' ' if not en else ',')
def plural(n, a, b, c):
    n = abs(int(n)); return a if n % 10 == 1 and n % 100 != 11 else b if 2 <= n % 10 <= 4 and not 12 <= n % 100 <= 14 else c
yrs = lambda w: (f"{int(w['j0'])}" + (f"–{int(w['j1'])}" if w.get('j1') and int(w['j1']) != int(w['j0']) else '')) if w.get('j0') else ''
gname = lambda g, en: (g.get('name_en') or g['name']) if en else g['name']

STYLE = """<style>.seo{max-width:760px}.seo h1{font-size:clamp(28px,4.4vw,44px);line-height:1.12;margin:.2em 0 .35em}.seo .meta{color:var(--mute);margin:0 0 1.2em}
.seo dl{display:grid;grid-template-columns:max-content 1fr;gap:6px 18px;margin:1.2em 0}.seo dt{color:var(--mute)}.seo dd{margin:0}.seo ul{padding-left:1.1em}
.seo .go{display:inline-block;margin:1em 0 1.6em;padding:11px 18px;border-radius:999px;background:var(--ink);color:var(--paper);text-decoration:none;font-weight:600}
.seo .crumbs{font-size:14px;color:var(--mute);margin:1.4em 0 .4em}.seo .crumbs a{color:inherit}.seo footer{margin:3em 0 2em;font-size:13.5px;color:var(--mute)}.seo a,.seo dd{overflow-wrap:anywhere}</style>"""

def page(path, en, title, desc, body, ld, alt_path, og=None, og_alt=None):
    """path — относительный путь без языка ('b/x/'); en — английская версия."""
    url = BASE + ('en/' if en else '') + path
    ru_url, en_url = BASE + alt_path, BASE + 'en/' + alt_path
    depth = (2 if en else 1) + path.count('/') - 1
    up = '../' * depth
    home = up + ('?lang=en' if en else '')
    lg = 'en' if en else 'ru'
    img = f'{BASE}img/{og}-{lg}.jpg' if og and (ROOT / f'img/{og}-{lg}.jpg').exists() else f'{BASE}img/og-{lg}.jpg'
    img_alt = og_alt if og and img.endswith(f'{og}-{lg}.jpg') and og_alt else ('Iter Sibiricum: routes of European travellers across Siberia, 1800–1930' if en else 'Iter Sibiricum: маршруты европейских путешественников по Сибири, 1800–1930')
    doc = f"""<!DOCTYPE html>
<html lang="{'en' if en else 'ru'}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{e(title)} — Iter Sibiricum</title>
<meta name="description" content="{e(desc)}">
<link rel="canonical" href="{url}">
<link rel="alternate" hreflang="ru" href="{ru_url}">
<link rel="alternate" hreflang="en" href="{en_url}">
<link rel="alternate" hreflang="x-default" href="{ru_url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Iter Sibiricum">
<meta property="og:url" content="{url}">
<meta property="og:title" content="{e(title)}">
<meta property="og:description" content="{e(desc)}">
<meta property="og:locale" content="{'en_GB' if en else 'ru_RU'}">
<meta property="og:image" content="{img}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="{e(img_alt)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{e(title)}">
<meta name="twitter:description" content="{e(desc)}">
<meta name="twitter:image" content="{img}">
<link rel="stylesheet" href="{up}assets/site.css?v={VER}">
{STYLE}
<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>
<script src="{up}assets/stats.js?v=5" defer></script>
</head>
<body>
<header class="top"><div class="wrap"><a class="brand" href="{home}">Iter Sibiricum</a>
<nav style="display:flex;gap:18px"><a href="{(ru_url if en else en_url).replace(BASE, up)}" hreflang="{'ru' if en else 'en'}">{'RU' if en else 'EN'}</a></nav></div></header>
<main class="wrap seo">
{body.replace('{UP}', up).replace('{HOME}', home).replace('{Q}', '?lang=en' if en else '')}
<footer>{'Iter Sibiricum: European travelogues about Siberia, 1800–1930. Russian Science Foundation grant No. ' if en else 'Iter Sibiricum: европейские травелоги о Сибири, 1800–1930. Грант Российского научного фонда № '}{e(P['grant'])}. <a href="{home}">{'Home' if en else 'На главную'}</a> · <a href="{up}{'?lang=en' if en else ''}#data">{'Data' if en else 'Данные'}</a></footer>
</main>
</body>
</html>
"""
    out = ROOT / (('en/' if en else '') + path) / 'index.html'
    out.parent.mkdir(parents=True, exist_ok=True); out.write_text(doc, encoding='utf-8')
    return url

ISPART = {'@type': 'WebSite', 'name': 'Iter Sibiricum', 'url': BASE}
urls = []

# ---------- книги ----------
for w in works:
    for en in (False, True):
        t = w.get('title') or w['label']
        title = f"{w['author']}, {w['year']}: {w.get('title_short') or t}"
        tg = [(n, c) for n, c in (w.get('top_groups') or [])][:6]
        tgl = ', '.join(gname(GN[n], en) if n in GN else n for n, _ in tg[:4])
        desc = (f"{w['author']}, “{w.get('title_short') or t}” ({w['year']}): full text in the Iter Sibiricum library with permanent links to every paragraph{', the reconstructed route' if w['id'] in HAS_ROUTE else ''} and the peoples of Siberia the author describes"
                + (f" ({tgl})." if tgl else '.')) if en else \
               (f"{w['author']}, «{w.get('title_short') or t}» ({w['year']}): полный текст в библиотеке Iter Sibiricum с постоянными ссылками на абзацы{', восстановленный маршрут' if w['id'] in HAS_ROUTE else ''} и народы Сибири, о которых пишет автор"
                + (f" ({tgl})." if tgl else '.'))
        go = f"{{UP}}{{Q}}#book-{toH(w['id'])}"
        rows = [((('Author', 'Автор')[not en]), e(w['author'])), (('Published', 'Издание')[not en], e(', '.join(x for x in [w.get('publisher') or '', str(w['year'])] if x))),
                (('Language', 'Язык')[not en], e(lang_name(w['lang'], en)) + (e(f" ({'translated from' if en else 'перевод с'} {lang_name(w['orig_lang'], en) if en else lang_name(w['orig_lang'], en)[:-2] + 'ого'})") if w.get('translation') and w.get('orig_lang') and w['orig_lang'] != w['lang'] else '')),
                (('Journey', 'Поездка')[not en], e(yrs(w)) + (e(f" · {tr(w.get('stay_ru',''))}" if en else f" · {w.get('stay_ru','')}") if w.get('stay_ru') else '')),
                (('Length', 'Объём')[not en], e(f"{num(w['words'], en)} {'words' if en else plural(w['words'], 'слово', 'слова', 'слов')}") + (e(f"; {num(w['mentions'], en)} {'mentions of peoples' if en else plural(w['mentions'], 'упоминание', 'упоминания', 'упоминаний') + ' народов'}") if w.get('mentions') else ''))]
        src = ''.join(f'<li><a href="{e(u)}" rel="nofollow">{e(re.sub(r"^https?://(www\.)?", "", u)[:70])}</a></li>' for u in (w.get('sources') or [])[:3])
        peo = ''.join(f'<li><a href="{{UP}}{"en/" if en else ""}p/{toH(GN[n]["id"])}/">{e(gname(GN[n], en))}</a> — {c}</li>' if n in GN else f'<li>{e(n)} — {c}</li>' for n, c in tg)
        rec = ''.join(f'<li><a href="{e(r["u"])}" rel="nofollow">{e(r.get("je") if en and r.get("je") else r["j"])}</a>, {e(rec_date(r["d"], en))}{", " + e(r["we"] if en else r["w"]) if r.get("w") else ""}</li>' for r in REC.get(w['id'], []))
        body = f"""<p class="crumbs"><a href="{{HOME}}">Iter Sibiricum</a> › <a href="{{UP}}{{Q}}#library">{'Library' if en else 'Библиотека'}</a></p>
<h1>{e(t)}</h1>
<p class="meta">{e(w['author'])} · {w['year']}</p>
<a class="go" href="{go}">{'Read in the library' if en else 'Читать в библиотеке'}</a>{f' &nbsp;<a href="{{UP}}{"en/" if en else ""}r/{toH(w["id"])}/">{"The route on the map" if en else "Маршрут на карте"}</a>' if w['id'] in ROUTES else ''}
<dl>{''.join(f'<dt>{a}</dt><dd>{b}</dd>' for a, b in rows)}</dl>
{f'<h2>{"Peoples most often mentioned" if en else "Чаще всего упоминаемые народы"}</h2><ul>{peo}</ul>' if peo else ''}
{f'<h2>{"Digitised copy" if en else "Оцифрованное издание"}</h2><ul>{src}</ul>' if src else ''}{f'<h2>{"Reception in the press" if en else "Отклики в печати"}</h2><ul>{rec}</ul>' if rec else ''}"""
        ld = {'@context': 'https://schema.org', '@type': 'Book', 'name': t, 'author': {'@type': 'Person', 'name': w['author']}, 'datePublished': str(w['year']), 'inLanguage': w['lang'],
              'publisher': w.get('publisher') or None, 'url': BASE + ('en/' if en else '') + f"b/{toH(w['id'])}/", 'sameAs': (w.get('sources') or [])[:3], 'isPartOf': ISPART,
              'about': [{'@type': 'Place', 'name': 'Siberia'}] + [{'@type': 'Thing', 'name': gname(GN[n], True)} for n, _ in tg[:4] if n in GN]}
        ld = {k: v for k, v in ld.items() if v}
        urls.append(page(f"b/{toH(w['id'])}/", en, title, desc, body, ld, f"b/{toH(w['id'])}/", f"og/b/{w['id']}",
                         (f"{w['author']}, {w['year']}: " + ('route on the map' if en else 'маршрут на карте')) if w['id'] in ROUTES else None))

# ---------- народы ----------
for g in groups:
    for en in (False, True):
        nm = gname(g, en)
        cap = nm[:1].upper() + nm[1:]   # «буряты» → «Буряты» (заголовок и описание начинаются с заглавной)
        bw = (g.get('by_work') or [])[:12]
        forms = ', '.join((g.get('forms') or [])[:10])
        desc = (f"How European travellers of 1800–1930 described the {nm}: {num(g['mentions'], en)} mentions in {g['works']} books and the names used in the sources ({forms[:80]})."
                if en else f"{cap} в описаниях европейских путешественников 1800–1930 годов: {num(g['mentions'], en)} {plural(g['mentions'], 'упоминание', 'упоминания', 'упоминаний')} в {g['works']} {plural(g['works'], 'книге', 'книгах', 'книгах')}, формы названий в источниках ({forms[:80]}).")
        books = ''.join(f'<li><a href="{{UP}}{"en/" if en else ""}b/{toH(wid)}/">{e(W[wid]["author"])}, {W[wid]["year"]}</a> — {n}</li>' for wid, n in bw if wid in W)
        body = f"""<p class="crumbs"><a href="{{HOME}}">Iter Sibiricum</a> › <a href="{{UP}}{{Q}}#peoples">{'Peoples' if en else 'Народы'}</a></p>
<h1>{e(cap)}</h1>
<p class="meta">{num(g['mentions'], en)} {'mentions' if en else plural(g['mentions'], 'упоминание', 'упоминания', 'упоминаний')} · {g['works']} {'books' if en else plural(g['works'], 'книга', 'книги', 'книг')}</p>
<a class="go" href="{{UP}}{{Q}}#people-{toH(g['id'])}">{'Open the profile' if en else 'Открыть карточку'}</a>
{f'<p>{"Names in the travelogues" if en else "Названия в травелогах"}: {e(forms)}</p>' if forms else ''}
{f'<p>{e(g["note"]) if not en else ""}</p>' if g.get('note') and not en else ''}
{f'<h2>{"Books that mention them most" if en else "Книги, где они упоминаются чаще всего"}</h2><ul>{books}</ul>' if books else ''}
<p><a href="{{UP}}{{Q}}#concordance?g={e(g['id'])}">{'All contexts in the concordance' if en else 'Все контексты в конкордансе'}</a></p>"""
        ld = {'@context': 'https://schema.org', '@type': 'WebPage', 'name': nm, 'description': desc, 'url': BASE + ('en/' if en else '') + f"p/{toH(g['id'])}/", 'isPartOf': ISPART,
              'about': {'@type': 'Thing', 'name': g.get('name_en') or g['name'], 'alternateName': (g.get('forms') or [])[:10]}}
        urls.append(page(f"p/{toH(g['id'])}/", en, cap if en else f'{cap} в европейских травелогах', desc, body, ld, f"p/{toH(g['id'])}/", f"og/p/{g['id']}",
                         f"{cap}: places where travellers mention them most" if en else f"{cap}: места, рядом с которыми их чаще всего упоминают путешественники"))

# ---------- места ----------
for p in places:
    for en in (False, True):
        nm = tr(p['name']) if en else p['name']
        tw = (p.get('top_works') or [])[:10]
        desc = (f"{nm} in European travelogues of Siberia, 1800–1930: {num(p['mentions'], en)} mentions in {p['works']} books, with links to the paragraphs that mention it."
                if en else f"{nm} в европейских травелогах о Сибири, 1800–1930: {num(p['mentions'], en)} {plural(p['mentions'], 'упоминание', 'упоминания', 'упоминаний')} в {p['works']} {plural(p['works'], 'книге', 'книгах', 'книгах')} и абзацы, где упоминается это место.")
        books = ''.join(f'<li><a href="{{UP}}{"en/" if en else ""}b/{toH(wid)}/">{e(W[wid]["author"])}, {W[wid]["year"]}</a> — {n}</li>' for wid, n in tw if wid in W)
        body = f"""<p class="crumbs"><a href="{{HOME}}">Iter Sibiricum</a> › <a href="{{UP}}{{Q}}#atlas">{'Atlas' if en else 'Атлас'}</a></p>
<h1>{e(nm)}</h1>
<p class="meta">{num(p['mentions'], en)} {'mentions' if en else plural(p['mentions'], 'упоминание', 'упоминания', 'упоминаний')} · {p['works']} {'books' if en else plural(p['works'], 'книга', 'книги', 'книг')}</p>
<a class="go" href="{{UP}}{{Q}}#concordance?pl={e(p['id'])}">{'All contexts in the concordance' if en else 'Все контексты в конкордансе'}</a>
{f'<h2>{"Books that mention it most" if en else "Книги, в которых это место упоминается чаще всего"}</h2><ul>{books}</ul>' if books else ''}"""
        ld = {'@context': 'https://schema.org', '@type': 'Place', 'name': nm, 'description': desc, 'url': BASE + ('en/' if en else '') + f"pl/{toH(p['id'])}/",
              'geo': {'@type': 'GeoCoordinates', 'latitude': p['lat'], 'longitude': p['lon']}, 'isPartOf': ISPART} if p.get('lat') is not None else \
             {'@context': 'https://schema.org', '@type': 'Place', 'name': nm, 'url': BASE + ('en/' if en else '') + f"pl/{toH(p['id'])}/"}
        urls.append(page(f"pl/{toH(p['id'])}/", en, nm if en else f'{nm} в европейских травелогах о Сибири', desc, body, ld, f"pl/{toH(p['id'])}/", f"og/pl/{p['id']}",
                         f"{nm} on the map" if en else f"{nm} на карте"))

# ---------- маршруты ----------
PCO = {p['id']: p for p in places}
for wid, rs in ROUTES.items():
    if wid not in W:
        continue
    w = W[wid]
    t = w.get('title_short') or w.get('title') or w['label']
    n = sum(len(r['stops']) for r in rs)
    yrs_r = ', '.join(dict.fromkeys(r['years'] for r in rs))
    expert = all(r.get('verified_by_expert') for r in rs)
    for en in (False, True):
        title = (f"Route: {w['author']}, {w['year']}" if en else f"Маршрут: {w['author']}, {w['year']}")
        desc = (f"The journey of {w['author']} ({yrs_r}) reconstructed from the text of “{t}”: {n} stops on the map, each with a link to the paragraph that names it."
                if en else f"Путешествие {w['author']} ({yrs_r}), восстановленное по тексту книги «{t}»: {n} {plural(n, 'остановка', 'остановки', 'остановок')} на карте, у каждой — ссылка на абзац, где она названа.")
        status = rs[0].get('status_en' if en else 'status_ru') or ''
        jl = []
        for r in rs:
            li = ''.join(
                f'<li><a href="{{UP}}{{Q}}{e(s_["paragraph"].split(BASE, 1)[-1].lstrip("/"))}">{e(tr(s_["name"]) if en else s_["name"])}</a>{" ≈" if s_.get("approx") else ""}{(", passed" if en else ", проездом") if s_.get("kind") == "passed" else ""}</li>'
                for s_ in r['stops'])
            head = f'<h2>{"Journey" if en else "Поездка"} {r["journey"]} · {e(r["years"])}</h2>' if len(rs) > 1 else f'<h2>{"Stops" if en else "Остановки"}</h2>'
            jl.append(f'{head}<ol>{li}</ol>')
        lg = 'en' if en else 'ru'
        fig = f'<p><img src="{{UP}}img/og/b/{wid}-{lg}.jpg" width="1200" height="630" alt="{e(title)}" style="width:100%;height:auto;border-radius:10px" loading="lazy"></p>' if (ROOT / f'img/og/b/{wid}-{lg}.jpg').exists() else ''
        body = f"""<p class="crumbs"><a href="{{HOME}}">Iter Sibiricum</a> › <a href="{{UP}}{{Q}}#atlas">{'Atlas' if en else 'Атлас'}</a></p>
<h1>{e(title)}</h1>
<p class="meta"><a href="{{UP}}{"en/" if en else ""}b/{toH(wid)}/">{e(t)}</a> · {e(yrs_r)} · {n} {'stops' if en else plural(n, 'остановка', 'остановки', 'остановок')}</p>
<a class="go" href="{{UP}}{{Q}}#atlas?work={e(wid)}">{'Open the route in the atlas' if en else 'Открыть маршрут в атласе'}</a>
{fig}
<p>{e(status[:1].upper() + status[1:])}.{(' Approximate coordinates are marked ≈.' if en else ' Приблизительные координаты отмечены ≈.') if any(s_.get('approx') for r in rs for s_ in r['stops']) else ''}</p>
{''.join(jl)}
<p><a href="{{UP}}{{Q}}#book-{toH(wid)}">{'Read the book in the library' if en else 'Читать книгу в библиотеке'}</a></p>"""
        items = [{'@type': 'ListItem', 'position': i + 1, 'item': {'@type': 'Place', 'name': tr(s_['name']) if en else s_['name']}}
                 for i, s_ in enumerate(st for r in rs for st in r['stops'])]
        ld = {'@context': 'https://schema.org', '@type': 'Trip', 'name': title, 'description': desc, 'url': BASE + ('en/' if en else '') + f"r/{toH(wid)}/", 'isPartOf': ISPART,
              'subjectOf': {'@type': 'Book', 'name': t, 'author': {'@type': 'Person', 'name': w['author']}, 'datePublished': str(w['year'])},
              'itinerary': {'@type': 'ItemList', 'numberOfItems': len(items), 'itemListElement': items}}
        urls.append(page(f"r/{toH(wid)}/", en, title, desc, body, ld, f"r/{toH(wid)}/", f"og/b/{wid}",
                         f"{w['author']}: route on the map" if en else f"{w['author']}: маршрут на карте"))

# ---------- sitemap и robots ----------
def alt(u):
    rel = u.replace(BASE + 'en/', '').replace(BASE, '')
    return f'<xhtml:link rel="alternate" hreflang="ru" href="{BASE}{rel}"/><xhtml:link rel="alternate" hreflang="en" href="{BASE}en/{rel}"/>'
# ---------- английская главная (/en/): читается без JavaScript; /en/#atlas… по-прежнему ведёт в приложение ----------
_np = sum(len(v) for v in ROUTES.values())
_langs = len({w['lang'] for w in works})
_t = 'Siberia through the eyes of European travellers, 1800–1930'
_d = f'Full texts of {len(works)} European travel books about Siberia (1800–1930) in {_langs} languages, an interactive atlas of their routes, profiles of the peoples they describe, and open data.'
_sec = [('atlas', 'Atlas', f'routes of {len(ROUTES)} books and {_np} journeys, with a link from every stop to the paragraph that names it; maps of 1822 and 1914 can be laid underneath'),
        ('peoples', 'Peoples', f'{len(groups)} peoples and groups: the names used in the sources, who describes them and where'),
        ('library', 'Library', f'{len(works)} books to read online, with a permanent address for every paragraph'),
        ('concordance', 'Concordance', 'search by word, people, place or meaning in all the texts'),
        ('illustrations', 'Illustrations', 'engravings and photographs from the books'),
        ('links', 'Networks', 'peoples mentioned together and books that rely on one another'),
        ('analytics', 'Analytics', 'periods, themes and shared passages in the corpus'),
        ('data', 'Data', 'datasets, licences and how to cite')]
_b = f'<h1>{_t}</h1>\n<p>{e(_d)}</p>\n<a class="go" href="{{UP}}?lang=en">Open Iter Sibiricum</a>\n<h2>Sections</h2><ul>' \
     + ''.join(f'<li><a href="{{UP}}?lang=en#{h}">{n}</a>: {e(x)}</li>' for h, n, x in _sec) + '</ul>\n<h2>Peoples</h2><p>' \
     + ' · '.join(f'<a href="{{UP}}en/p/{toH(g["id"])}/">{e(gname(g, True))}</a>' for g in sorted(groups, key=lambda g: gname(g, True))) + '</p>\n<h2>Books</h2><ul>' \
     + ''.join(f'<li><a href="{{UP}}en/b/{toH(w["id"])}/">{e(w["author"])}, {w["year"]}</a>: <i>{e(w.get("title_short") or w.get("title") or w["label"])}</i></li>' for w in sorted(works, key=lambda w: (w['year'], w['author']))) + '</ul>'
_u = page('', True, _t, _d, _b, {'@context': 'https://schema.org', '@type': 'WebPage', 'name': _t, 'description': _d, 'url': BASE + 'en/', 'inLanguage': 'en', 'isPartOf': ISPART}, '')
_f = ROOT / 'en/index.html'
_f.write_text(_f.read_text(encoding='utf-8').replace('<meta charset="utf-8">', '<meta charset="utf-8">\n<script>if (location.hash.length > 1) location.replace(\'../?lang=en\' + location.hash);</script>', 1), encoding='utf-8')

sm = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
      f'<url><loc>{BASE}</loc><lastmod>{TODAY}</lastmod><xhtml:link rel="alternate" hreflang="ru" href="{BASE}"/><xhtml:link rel="alternate" hreflang="en" href="{BASE}en/"/><priority>1.0</priority></url>',
      f'<url><loc>{BASE}en/</loc><lastmod>{TODAY}</lastmod><xhtml:link rel="alternate" hreflang="ru" href="{BASE}"/><xhtml:link rel="alternate" hreflang="en" href="{BASE}en/"/></url>']
sm += [f'<url><loc>{u}</loc><lastmod>{TODAY}</lastmod>{alt(u)}</url>' for u in urls]
sm.append('</urlset>')
(ROOT / 'sitemap.xml').write_text('\n'.join(sm) + '\n', encoding='utf-8')
(ROOT / 'robots.txt').write_text(f'User-agent: *\nAllow: /\nDisallow: /admin.html\nDisallow: /pipeline/\n\nSitemap: {BASE}sitemap.xml\n', encoding='utf-8')
print('страниц:', len(urls))
