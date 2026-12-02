"""Примеры для анимации на главной «Как абзац становится данными» → data/home_demo.json.

Берутся только проверенные данные:
  - остановка маршрута подтверждена по тексту (data/verification.json → route_stops: «книга:абзац:место»);
  - в том же абзаце размечены народ (data/evidence/g/<народ>.json) и это место (data/evidence/p/<место>.json),
    причём оба названия найдены в одном и том же отрывке текста;
  - язык en / fr / de / it, текст выверенный (Project Gutenberg) или с хорошим распознаванием, есть страница скана;
  - народ — коренной или соседний (не «русские» и не обобщённые категории), длина отрывка 180–460 знаков.
Подходящих автоматически немного (остановок маршрута, где назван и народ, — единицы), поэтому список примеров
выбран вручную (PICK) из абзацев с проверенной разметкой народа и места: место должно быть названо в том же отрывке,
остановка маршрута — желательна, но не обязательна. Отрывки, где автор рассуждает о «расе», черепах, «отсутствии религии»
и т. п., на первый экран не берутся: такие суждения нужно показывать с комментарием, а не как витрину ресурса. Для каждого — 3 строки конкорданса
о том же народе из других книг (разные десятилетия) и число книг и упоминаний.
Запуск: python3 pipeline/tools/home_demo.py (в run_all — после evidence_joins и verify_all)."""
import collections, json, pathlib, random, re

SITE = pathlib.Path(__file__).resolve().parents[2]
J = lambda p: json.load(open(SITE / p, encoding='utf-8'))


PICK = [('stadling1901', 226, 'buryat', 'irkutsk'), ('lansdell1883', 985, 'sakha', 'yakutsk'), ('nansen1914', 1052, 'ket', 'yenisei'),
        ('cochrane1829', 723, 'evenki_even', 'olekminsk'), ('hooper1853', 825, 'chukchi', 'beringstrait'),
        ('bordeaux1904', 1143, 'chinese', 'vladivostok'), ('cotteau1885', 1348, 'korean', 'vladivostok')]
# Отбор (02.12.2026, по рецензиям): только книги, свободные от охраны и по праву РФ (автор умер до 1955 г.); есть скан;
# отрывок начинается на предыдущей странице: показывается разворот (картинка data/home/<книга>-<абзац>.webp — две страницы)
SPREAD = {'cotteau1885'}
# параллельные издания одной книги (считаются один раз)
PARALLEL = {'nansen1914_no'}
# фамилии, совпадающие с однофамильцами (генерал П. Н. Врангель, о. Врангеля, Ф. Нокс и А. Нокс): без ручной проверки не показываются
AMBIG_AUTH = {'auth:Wrangell', 'auth:Knox'}
# строки конкорданса — из книг до 1909 г. (заведомо свободных), без сбоев распознавания вокруг слова;
# без групп со спорным отождествлением (Tartar, Kalmyk, Kirghiz, Ostiak, Samoyed) и без рассуждений о «расе».
OK_OCR = ('good', 'pg')
# номер страницы, застрявший посреди фразы, убирается только в этих книгах (проверено по скану)
UNPAGE = {'nansen1914'}
# подпись места, если в абзаце названо не само место, а область вокруг него
# падежные формы названий народов для подписей на главной (родительный, творительный)
GCASE = {'buryat': ('бурят', 'бурятами'), 'sakha': ('якутов (саха)', 'якутами (саха)'), 'ket': ('кетов', 'кетами'), 'evenki_even': ('эвенков и эвенов', 'эвенками и эвенами'),
         'chukchi': ('чукчей', 'чукчами'), 'chinese': ('китайцев', 'китайцами'), 'korean': ('корейцев', 'корейцами')}
PNAME = {'stadling1901': ('Иркутская губерния', 'Irkutsk Governorate')}
# параллельные издания одной книги (считаются один раз)
PARALLEL = {'nansen1914_no'}
# фамилии, совпадающие с однофамильцами (генерал П. Н. Врангель, о. Врангеля, Ф. Нокс и А. Нокс): без ручной проверки не показываются
AMBIG_AUTH = {'auth:Wrangell', 'auth:Knox'}
# строки конкорданса с ошибками распознавания, которые не ловит фильтр
KWIC_SKIP = {('meakin1901', None), ('dobell1830', None)}
# перевод одной фразы (редакция ресурса); src — фраза оригинала, которая выделяется в отрывке
TR = {
 'stadling1901': ('The so-called Barga-Buriats live in the government of Irkutsk, and the Mongolian-Buriats in Transbaikalia.',
   'Так называемые барга-буряты живут в Иркутской губернии, а монгольские буряты — в Забайкалье.', None),
 'lansdell1883': ('The town of Yakutsk, which the natives proudly call "the city of the Yakutes," presents a curious medley of dwellings; for there are seen not only the Government buildings, and the wooden houses of the Russians, but also the less pretentious winter dwellings of the Yakutes, and even their summer yourts.',
   'Город Якутск, который местные жители с гордостью называют «городом якутов», застроен вперемешку самыми разными жилищами: здесь не только казённые здания и деревянные дома русских, но и более скромные зимние жилища якутов и даже их летние юрты.', None),
 'nansen1914': ('We have now left Samoyedes and Yuraks behind and are in the land of the Yenisei-Ostiaks and Tunguses.',
   'Самоеды и юраки остались позади: теперь мы в краю енисейских остяков и тунгусов.', None),
 'cochrane1829': ('Having parted with the Tongousians, for a long time I was delivered over to the Yakuti.',
   'Расставшись с тунгусами, я надолго оказался на попечении якутов.', None),
 'hooper1853': ('I have now little more to say of the Tuski, we had only trifling further communication with them in our passage up Behring’s Straits',
   'О туски [чукчах] мне осталось сказать немного: проходя Беринговым проливом, мы общались с ними лишь мимоходом.', None),
 'bordeaux1904': ('Les Chinois ont un important commerce à Vladivostok : il y a de riches marchands chinois : on m\'en cite quatre, qui ont épousé des femmes russes.',
   'У китайцев во Владивостоке крупная торговля: здесь есть богатые китайские купцы; мне называют четверых, женатых на русских.',
   'The Chinese carry on an important trade in Vladivostok: there are rich Chinese merchants; I am told of four who have married Russian women.'),
 'cotteau1885': ('on évalue à 5000 au moins le nombre des Chinois et des Coréens qui sont venus s’y fixer',
   'Число китайцев и корейцев, осевших здесь, оценивают по меньшей мере в 5000 человек.',
   'The Chinese and Koreans who have settled here are estimated at no fewer than 5,000.'),
}   # параллельные издания одной книги (считаются один раз)
PARALLEL = {'nansen1914_no'}
# фамилии, совпадающие с однофамильцами (генерал П. Н. Врангель, о. Врангеля, Ф. Нокс и А. Нокс): без ручной проверки не показываются
AMBIG_AUTH = {'auth:Wrangell', 'auth:Knox'}
# строки конкорданса — только из книг с хорошим или выверенным текстом


def main():
    W = {w['id']: w for w in J('data/works.json')}
    B = J('data/books.json')
    VF = set(J('data/verification.json').get('route_stops', []))
    REV = J('data/review/journeys_review.json')
    G = {g['id']: g for g in J('data/groups.json')}
    stops = {}
    for w, v in REV.items():
        if v.get('status') == 'no_journey':
            continue
        for s in v.get('stops', []):
            if f"{w}:{s.get('pid')}:{s.get('place')}" in VF and s.get('lon') is not None:
                stops[(w, int(s['pid']), s['place'])] = (s['name'], float(s['lon']), float(s['lat']))
    # место: (книга, абзац) → отрывок и вхождения
    P = {}
    for pl in {k[2] for k in stops}:
        f = SITE / f'data/evidence/p/{pl}.json'
        if not f.exists():
            continue
        for r in json.load(open(f, encoding='utf-8'))['r']:
            P[(r[0], int(r[1]), pl)] = (r[3], r[4])
    PL = {p['id']: p for p in J('data/places.json')}
    NET = J('data/net/groups.json')
    GN = {g: G[g]['name'] for g in G}

    def co_of(gid):
        # с какими группами этот народ чаще всего назван в одних предложениях (сеть «Связи»): число книг
        rows = [(e['b'] if e['a'] == gid else e['a'], len(e['w'])) for e in NET['edges'] if gid in (e['a'], e['b'])]
        rows = [r for r in rows if r[0] in G and G[r[0]]['category'] != 'generic']
        return [{'g': g, 'name': G[g]['name'], 'name_en': G[g].get('name_en') or G[g]['name'], 'works': n} for g, n in sorted(rows, key=lambda r: -r[1])[:3]]

    def unpage(x):
        if x['w'] not in UNPAGE:
            return x
        # колонтитул-номер страницы, застрявший посреди фразы («near 166 the shore»): убирается, разметка сдвигается
        m = re.search(r'(?<=[a-z,]) (\d{1,4}) (?=[a-z])', x['text'])
        if not m:
            return x
        a, b = m.start(1), m.end(1) + 1
        sh = lambda s_: [[u - (b - a) if u >= b else u for u in sp] for sp in s_]
        x['text'] = x['text'][:a] + x['text'][b:]
        x['gsp'], x['psp'] = sh(x['gsp']), sh(x['psp'])
        return unpage(x)

    def tr_of(w, txt):
        if w not in TR:
            return None
        src, ru, en = TR[w]
        a = txt.find(src)
        if a < 0:
            raise SystemExit(f'home_demo: фраза для перевода не найдена в отрывке {w}')
        return {'a': a, 'b': a + len(src), 'ru': ru, 'en': en}
    out = []
    for w, pid, gid, pl in PICK:
        g = G[gid]
        grows = json.load(open(SITE / f'data/evidence/g/{gid}.json', encoding='utf-8'))['r']
        gr = next((r for r in grows if r[0] == w and int(r[1]) == pid), None)
        prow = next((r for r in json.load(open(SITE / f'data/evidence/p/{pl}.json', encoding='utf-8'))['r'] if r[0] == w and int(r[1]) == pid), None)
        if not gr or not prow or prow[3] != gr[3]:
            print('пропущен (нет проверенной разметки в одном отрывке):', w, pid, gid, pl); continue
        ww, p = W[w], PL[pl]
        scan = None
        pf = SITE / f'data/pages/{w}.json'
        if pf.exists():
            pg = json.load(open(pf, encoding='utf-8'))
            sc = [x for x in pg['s'] if x[0] <= pid]
            if sc:
                scan = {'ia': pg['v'][sc[-1][1]], 'n': sc[-1][2]}
        kw, seen = [], {w}
        for r in sorted(grows, key=lambda r: W.get(r[0], {}).get('j0') or 9999):
            if r[0] in seen or (r[0], None) in KWIC_SKIP or r[0] not in W or (B.get(r[0]) or {}).get('ocr') not in OK_OCR or (W[r[0]]['year'] > 1908) or re.search(r'[\^~«»|\\*\[\]]|\b[A-Z]{2}[a-z]|tovm|rn\b', r[3][max(0, r[4][0][0] - 70):r[4][0][1] + 70]) or re.search(r'(?i)\b(savage|barbar|wild|dirty|filthy|race|lazy|skin|peau|cuivr|sauvage|wilde|haut|miserable|misérable|elend|glutton|gourmand|drunk|ivrogn)', r[3]):
                continue
            dec = int((W[r[0]].get('j0') or W[r[0]]['year']) // 10 * 10)
            if any(k['dec'] == dec for k in kw):
                continue
            a0, b0 = r[4][0]
            if re.search(r"(?<![\w'’])(?![aAIàyoeè])[^\W\d_](?![\w'’.])", r[3][max(0, a0 - 60):b0 + 60]):
                continue   # одиночная буква посреди строки — почти всегда ошибка распознавания
            left, right = r[3][max(0, a0 - 60):a0], r[3][b0:b0 + 60]
            kw.append({'w': r[0], 'label': W[r[0]]['label'], 'dec': dec, 'pid': int(r[1]), 'l': re.sub(r'^\S*\s', '', left) if a0 > 60 else left, 'k': r[3][a0:b0], 'r': re.sub(r'\s\S*$', '', right)})
            seen.add(r[0])
        kw = [kw[0], kw[len(kw) // 2], kw[-1]] if len(kw) > 3 else kw
        x = unpage({'w': w, 'label': ww['label'], 'author': ww['author'], 'title': ww.get('title_short') or ww['title'], 'year': ww['year'], 'lang': ww['lang'],
                    'pid': pid, 'text': gr[3], 'gsp': gr[4], 'psp': prow[4], 'g': gid, 'gname': g['name'], 'gname_en': g.get('name_en') or g['name'],
                    'g_works': g['works'], 'g_mentions': g['mentions'], 'place': pl, 'pname': p['name'], 'pname_en': p.get('name_en') or '', 'lon': p['lon'], 'lat': p['lat'],
                    'stop': f'{w}:{pid:05d}:{pl}' in VF, 'scan': scan, 'kwic': kw, 'co': co_of(gid)})
        # место внутри названия народа (Yenisei в «Yenisei-Ostiaks») местом не считается
        x['psp'] = [sp for sp in x['psp'] if not any(a <= sp[0] < b for a, b in x['gsp'])]
        if w in PNAME:
            x['pname'], x['pname_en'] = PNAME[w]
        else:   # остановка маршрута той же книги в том же месте, подтверждённая другим абзацем
            sp_ = sorted(k[1] for k in stops if k[0] == w and k[2] == pl and k[1] != pid)
            if sp_ and not x['stop']:
                x['stop_pid'] = min(sp_, key=lambda q: abs(q - pid))
        x['gname_gen'], x['gname_ins'] = GCASE[gid]
        if w in SPREAD:
            x['spread'] = True
        x['more'] = not re.search(r'[.!?…»"”)]\s*$', x['text'])
        x['tr'] = tr_of(w, x['text'])
        out.append(x)
    # набросок проверенных маршрутов для статичной карты (равнопромежуточная проекция, 25° в. д. — 165° з. д., 38–78° с. ш.;
    # западные долготы Чукотки и Берингова пролива переносятся за 180°)
    L = lambda lon: lon + 360 if lon < -100 else lon
    px = lambda lon, lat: [round((L(lon) - 25) / 170 * 600, 1), round((78 - lat) / 40 * 310, 1)]
    sketch = {}
    for w, v in REV.items():
        if v.get('status') == 'no_journey':
            continue
        segs, cur = [], []   # линия рвётся на остановках без координат или вне рамки, как в атласе
        for s_ in v.get('stops', []):
            if f"{w}:{s_.get('pid')}:{s_.get('place')}" not in VF:
                continue
            ok = s_.get('lon') is not None and 25 <= L(float(s_['lon'])) <= 195 and 38 <= float(s_['lat']) <= 78
            if ok:
                cur.append(px(float(s_['lon']), float(s_['lat'])))
            elif cur:
                segs.append(cur); cur = []
        segs = [g for g in segs + [cur] if len(g) > 1]
        if segs:
            sketch[w] = segs
    for x in out:
        x['xy'] = px(x['lon'], x['lat'])
    # подложка: суша и крупные реки (Natural Earth из data/geo.json), прорежено до ~1,5 px
    GEO = J('data/geo.json')

    def path(coords, close):
        pts, last = [], None
        for lon, lat in coords:
            x, y = px(min(max(L(lon), 20), 200), min(max(lat, 34), 82))
            if last is None or abs(x - last[0]) + abs(y - last[1]) >= 1.5:
                pts.append((x, y)); last = (x, y)
        if len(pts) < 3:
            return ''
        return 'M' + 'L'.join(f'{x:.0f} {y:.0f}' for x, y in pts) + ('Z' if close else '')

    def inside(coords):
        return any(25 <= L(lon) <= 195 and 38 <= lat <= 78 for lon, lat in coords)
    land = []
    for f in GEO['land']['features']:
        g = f['geometry']
        polys = [g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']
        land += [path(r[0], True) for r in polys if inside(r[0])]
    rivers = []
    for f in GEO['rivers']['features']:
        g = f['geometry']
        if f['properties'].get('scalerank', 9) > 5:
            continue
        lines = [g['coordinates']] if g['type'] == 'LineString' else g['coordinates']
        rivers += [path(l, False) for l in lines if inside(l)]
    base = {'land': ''.join(land), 'rivers': ''.join(r for r in rivers if r)}
    # ---- наблюдения корпуса для главной: только по проверенным данным (evidence, сеть, ссылки, ngram) ----
    PK = sorted({ww['period'] for ww in W.values()})
    # книги о поездках: без компиляций (нет года поездки) и без параллельного издания той же книги
    TRIP = {k for k, ww in W.items() if ww.get('j0') is not None and k not in PARALLEL}
    NPER = collections.Counter(W[k]['period'] for k in TRIP)
    def books_by_period(counter, th=2):   # доля книг периода, где название встречается не реже th раз
        c = collections.Counter(W[w_]['period'] for w_, n_ in counter.items() if w_ in TRIP and n_ >= th)
        return [[c[k], NPER[k]] for k in PK]
    def place_counter(pl_):
        return collections.Counter(r[0] for r in json.load(open(SITE / f'data/evidence/p/{pl_}.json', encoding='utf-8'))['r'])
    def group_counter(g_):
        bw = G[g_]['by_work']
        return collections.Counter(bw if isinstance(bw, dict) else {r[0]: r[1] for r in bw})
    NG = J('data/ngram_en.json')
    BINS = [(1800, 1855), (1856, 1880), (1881, 1904), (1905, 1917), (1918, 1930)]
    def ngram(word):
        Y, C_ = NG['year_totals'], NG['ngrams'].get(word, {})
        return [round(sum(v for y, v in C_.items() if a_ <= int(y) <= b_) / max(1, sum(v for y, v in Y.items() if a_ <= int(y) <= b_)) * 1e6) for a_, b_ in BINS]
    IT = J('data/net/intertext.json')
    lab = {n_['id']: n_['label'] for n_ in IT['nodes']}
    cited = collections.defaultdict(set)
    for l_ in IT['links']:
        if l_['type'] == 'cites' and l_['t'] not in AMBIG_AUTH and l_['s'] not in PARALLEL:
            cited[l_['t']].add(l_['s'])
    AUTH_RU = {'Pallas': 'П. С. Паллас', 'Humboldt': 'А. фон Гумбольдт', 'Wrangell': 'Ф. П. Врангель', 'Gmelin': 'Гмелин', 'Middendorff': 'А. Ф. Миддендорф',
               'Erman 1833': 'А. Эрман', 'Kennan': 'Дж. Кеннан', 'Lansdell 1883': 'Г. Лансделл', 'Atkinson 1858': 'Т. Аткинсон', 'Cochrane 1829': 'Дж. Кокрейн', 'Castrén 1856': 'М. А. Кастрен', 'Krapotkin': 'П. А. Кропоткин'}
    AUTH_EN = {'Pallas': 'P. S. Pallas', 'Humboldt': 'A. von Humboldt', 'Wrangell': 'F. von Wrangel', 'Gmelin': 'Gmelin', 'Middendorff': 'A. von Middendorff', 'Erman 1833': 'A. Erman', 'Kennan': 'G. Kennan',
               'Lansdell 1883': 'H. Lansdell', 'Atkinson 1858': 'T. W. Atkinson', 'Cochrane 1829': 'J. D. Cochrane', 'Castrén 1856': 'M. A. Castrén', 'Krapotkin': 'P. Kropotkin'}
    auth = [{'id': t_, 'ru': AUTH_RU.get(lab.get(t_, t_.split(':', 1)[-1]), lab.get(t_, t_)), 'en': AUTH_EN.get(lab.get(t_, t_.split(':', 1)[-1]), lab.get(t_, t_)), 'books': len(s_)} for t_, s_ in sorted(cited.items(), key=lambda kv: -len(kv[1]))[:6]]
    pairs = [{'a': e['a'], 'b': e['b'], 'books': len(e['w'])} for e in sorted(NET['edges'], key=lambda e: -len(e['w']))
             if all(G.get(g_, {}).get('category') not in ('generic', 'social') for g_ in (e['a'], e['b']))][:5]
    short = lambda t_: re.sub(r'\s*\(.*?\)', '', t_).split(' / ')[0].strip()
    gnames = {g_: [short(G[g_]['name']), short(G[g_].get('name_en') or G[g_]['name'])] for p_ in pairs for g_ in (p_['a'], p_['b'])}
    findings = {
        'periods': PK,
        'cities': {'vladivostok': books_by_period(place_counter('vladivostok')), 'tobolsk': books_by_period(place_counter('tobolsk'))},
        'polit': books_by_period(group_counter('political_exiles')),
        'ngram': {'convicts': ngram('convicts'), 'settlers': ngram('settlers')},
        'auth': auth, 'pairs': pairs, 'gnames': gnames,
        'reuse': len(J('data/reuse.json')), 'kennan': len(cited.get('auth:Kennan', ())),
    }
    json.dump({'findings': findings, 'examples': out, 'sketch': sketch, 'base': base, 'per': {w: W[w]['period'] for w in sketch}}, open(SITE / 'data/home_demo.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print(f'home_demo: {len(out)} примеров:', ', '.join(f"{x['label']} / {x['gname']} / {x['pname']}" for x in out))


if __name__ == '__main__':
    main()
