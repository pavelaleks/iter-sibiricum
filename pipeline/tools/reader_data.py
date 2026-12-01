"""Данные для библиотеки и читалки.

data/books.json — по книге: обложка и файлы изданий в Internet Archive (PDF, страница просмотра),
  оценка качества распознавания, число абзацев, есть ли оглавление; ссылки на статьи коллектива.
data/books/<id>.json — оглавление (главы с номером абзаца) и служебные абзацы, которые читалка скрывает
  (предупреждение Google Books, «Digitized by the Internet Archive»…). Номера абзацев не меняются:
  все ссылки на абзацы остаются в силе.

Метаданные Internet Archive берутся из кэша pipeline/data/ia_files.json; с ключом --fetch он
обновляется запросами к archive.org/metadata/<id>.
Запуск из корня сайта: python3 pipeline/tools/reader_data.py [--fetch]
"""
import collections, csv, json, pathlib, re, subprocess, sys

SITE = pathlib.Path(__file__).resolve().parents[2]
J = lambda p: json.load(open(SITE / p, encoding='utf-8'))
CACHE = SITE / 'pipeline/data/ia_files.json'

# ---------- служебные абзацы ----------
BOILER = [r'google', r'public domain', r'pubblico dominio', r'ricerca libri', r'dominio p[uú]blico', r'copyright', r'domaine public', r'gemeinfrei', r'book ?search', r'recherche de livres', r'buchsuche', r'books\.google',
          r'digitized by', r'internet archive', r'digitale[ns]? (exemplar|kopie)', r'copie num[ée]rique', r'copia digitale', r'usage guidelines',
          r'consignes d.utilisation', r'nutzungsrichtlinien', r'non-?commercial', r'automated querying', r'requ[êe]tes automatis', r'with funding from']
BRX = [re.compile(x, re.I) for x in BOILER]


def boilerplate(P):
    """Абзацы в первых 40 и последних 15, где встречаются хотя бы два признака служебного текста оцифровщика."""
    out = []
    n = len(P)
    for i, p in enumerate(P):
        if 40 <= i < n - 15:
            continue
        t = p[4]
        hits = sum(bool(r.search(t)) for r in BRX)
        # в книге XIX — начала XX века Google, Internet Archive и адреса archive.org встретиться не могут: это след оцифровки
        if hits >= 2 or re.search(r'google|digiti[sz]ed by|internet archive|arc[hl]i[il]ve\.org|archive\.org|hathitrust|with funding from|witii funding', t, re.I):
            out.append(p[0])
    # след оцифровки в начале книги стоит после обложки и библиотечных штампов: всё до последнего такого абзаца в первых 40 —
    # тоже не текст автора (переплёт, экслибрис, «by Mrs. Raymond Daniell»); в конце книги скрываются только найденные абзацы
    ids = [p[0] for p in P]
    head = [x for x in out if ids.index(x) < 40]
    tail = [x for x in out if ids.index(x) >= 40]
    if head:
        out = ids[:ids.index(head[-1]) + 1] + tail
    return out


# ---------- оглавление ----------
ROMAN = re.compile(r'^(?=[MDCLXVI])M*(C[MD]|D?C{0,3})(X[CL]|L?X{0,3})(I[XV]|V?I{0,3})$')
CHAP = re.compile(r'^\s*(CHAPTER|CHAP\.?|KAPITEL|CHAPITRE|CAPITOLO|LUKU|KAPITTEL|KAPITEL|ROZDZIA[ŁL]|KAPITOLA|BOOK|PART|BUCH|LIVRE|PARTIE|TEIL|ABSCHNITT)\s+([IVXLC1lI0-9 ]{1,8}|[A-Z]+)[.,:]?\s*(.*)$', re.I)
NUM = re.compile(r'^\s*([IVXLC]{1,7})[.,]\s+(.{3,90})$')


def fix_roman(s):
    s = s.replace(' ', '').upper()
    if ROMAN.match(s) or s.isdigit():
        return s
    t = s.replace('L', 'I') if s.endswith('L') or 'VL' in s else s
    t = t.replace('1', 'I').replace('0', 'O')
    return t if ROMAN.match(t) else s


def nice(t):
    t = re.sub(r'\s+', ' ', t).strip(' .,;:-—')
    if sum(c.isupper() for c in t) > 0.6 * max(1, sum(c.isalpha() for c in t)):
        t = t.lower()
        t = t[:1].upper() + t[1:]
    return t


def toc(P, skip):
    P = [p for p in P if p[0] not in skip]
    out = []
    for i, p in enumerate(P):
        t = p[4].strip()
        if len(t) > 140:
            continue
        m = CHAP.match(t)
        if m and (p[1] == 'h' or len(t) < 60):
            num = fix_roman(m.group(2)) if m.group(2).strip() else ''
            title = m.group(3).strip()
            # название главы часто стоит следующим коротким абзацем-заголовком
            if not title and i + 1 < len(P):
                nx = P[i + 1][4].strip()
                caps = sum(c.isupper() for c in nx) > 0.6 * max(1, sum(c.isalpha() for c in nx))
                if len(nx) < 90 and not CHAP.match(nx) and (P[i + 1][1] == 'h' or caps):
                    title = nx
            word = m.group(1).capitalize().rstrip('.')
            out.append({'p': p[0], 'n': f'{word} {num}'.strip(), 't': nice(title)[:90] if title else ''})
            continue
        m = NUM.match(t)
        if m and p[1] == 'h' and ROMAN.match(m.group(1)):
            out.append({'p': p[0], 'n': m.group(1), 't': nice(m.group(2))[:90]})
    # номера глав должны идти подряд (допускается пропуск одного-двух из-за OCR и новый отсчёт с I в следующем томе);
    # всё, что выпадает из последовательности (колонтитулы, страницы «Contents», ссылки на главы в тексте), отбрасывается
    def num(e):
        x = e['n'].split()[-1] if e['n'] else ''
        if x.isdigit():
            return int(x)
        if not ROMAN.match(x):
            return None
        v, prev = 0, 0
        for ch in reversed(x):
            d = {'I': 1, 'V': 5, 'X': 10, 'L': 50, 'C': 100, 'D': 500, 'M': 1000}[ch]
            v, prev = (v - d, prev) if d < prev else (v + d, d)
        return v
    res, last = [], 0
    for e in out:
        k = num(e)
        if k is None:
            continue
        if (k == 1 and last != 1) or 0 < k - last <= 3:
            res.append(e); last = k
    return res if len(res) >= 4 else []


# ---------- абзацы, разорванные границей страницы, и служебные строки ----------
# Распознанный текст делится на абзацы и по разрывам страниц: абзац обрывается на полуслове, продолжение
# начинается со строчной буквы (иногда между ними — колонтитул или номер страницы). Номера абзацев не меняются:
# продолжение остаётся отдельным абзацем со своим номером, но приписывается к «головному» (join: {продолжение: голова}).
# Читалка показывает их одним абзацем, поиск и конкорданс считают одним абзацем; ссылки на номер продолжения работают.
TERM = set('.!?:;…»"”“’)]\'')
LOWSTART = re.compile(r'^[\s"“„«\'‘(\[—–-]*([^\W\d_])', re.U)
NUMW = re.compile(r'\b\d{1,4}\b')
TOC_LEAD = re.compile(r'^\s*(?:\d{1,3}|[IVXLC]{1,6})[.)]\s+\S')
IDX_ENTRY = re.compile(r'[^\W\d_]{3,}[^,.;]{0,40},\s*(?:[IVX]+,\s*)?\d{1,4}\b', re.U)


def nwords(t):
    return len(t.split())


RUNCHAP = re.compile(r'\b(chap|chapter|kapitel|chapitre|capitolo|kapitola|kapittel|rozdzia|part|teil|livre|book|buch|глава)\w*', re.I)
FOOT = re.compile(r'^\s*(?:\*+\s*\)?|†|\(\s*\d{1,2}\s*\)|\d{1,2}\s*\)|\[\d{1,2}\])\s*\S')


ENUM = re.compile(r'^\s*\(?(?:[a-z]|[ivx]{1,4})[.)]\s')   # пункт перечня «(a) …», «ii) …» — не продолжение


def page_artefact(p):
    """Колонтитул или номер страницы: до 8 слов, с числом, заглавными буквами или без букв.
    Колонтитул с номером страницы распознаётся и тогда, когда разметка приняла его за заголовок («186 CHINESE ARMY.»)."""
    t = p[4].strip()
    if nwords(t) > 8:
        return False
    letters = [c for c in t if c.isalpha()]
    if p[1] == 'h':
        return bool(re.search(r'\d{2,}', t)) and not RUNCHAP.search(t)
    return (not letters) or bool(NUMW.search(t)) or sum(c.isupper() for c in letters) / len(letters) > 0.8


def footnote(p):
    """Сноска внизу страницы: «*) …», «(1) …», «9) …», «† …»."""
    return p[1] == 't' and bool(FOOT.match(p[4]))


def caption(p):
    """Подпись к иллюстрации между частями абзаца: до 8 слов, с заглавной буквы, кончается точкой (или набрана
    заглавными). Строки основного текста, разбитые распознаванием, кончаются запятой, словом или кавычкой — их не пропускаем:
    иначе строка выпала бы из середины предложения."""
    t = p[4].strip()
    m = LOWSTART.match(t)
    if not (p[1] in ('t', 'h') and t and nwords(t) <= 8 and m and m.group(1).isupper()):
        return False
    letters = [c for c in t if c.isalpha()]
    caps = letters and sum(c.isupper() for c in letters) / len(letters) > 0.8
    return caps or (t.endswith('.') and not t.endswith('..') and not re.search(r'[,;:]\s*\S*$', t[:-1]) and '„' not in t and '"' not in t and '«' not in t)


def joins_aux(P, skip):
    """Продолжение абзаца после разрыва страницы. Между частями пропускаются (до четырёх строк) колонтитулы
    и номера страниц (они становятся служебными), сноски и подписи к иллюстрациям (они остаются текстом
    и в читалке стоят после склеенного абзаца). Сноска никогда не приклеивается к основному тексту."""
    P = [p for p in P if p[0] not in skip]
    join, aux = {}, set()
    i = 0
    while i < len(P) - 1:
        A, t = P[i], P[i][4].rstrip()
        if A[1] != 't' or nwords(t) < 12 or footnote(A):
            i += 1
            continue
        hyph = t.endswith('-') and not t.endswith('--')
        if not hyph and t[-1] in TERM:
            i += 1
            continue
        j, arts = i + 1, []
        while j < len(P) and j - i <= 4:
            q = P[j]
            if page_artefact(q):
                arts.append(q[0]); j += 1; continue
            if footnote(q) or caption(q):
                j += 1; continue
            break
        if j >= len(P) or j - i > 4:
            i += 1
            continue
        B = P[j]
        m = LOWSTART.match(B[4])
        letters = sum(c.isalpha() for c in B[4])
        if (B[1] == 't' and not footnote(B) and m and m.group(1).islower() and not ENUM.match(B[4])
                and letters >= 8 and letters / max(1, len(B[4].strip())) > 0.6):
            head = join.get(A[0], A[0])
            join[B[0]] = head
            aux.update(arts)
            i = j
            continue
        i += 1
    n = len(P)
    # предметный указатель в конце книги: «Слово, 12, 45.» — много чисел, записи кончаются номером страницы
    # короткие записи указателя («Explores Yakutsk, 126.», «Religion, 136.»): строка кончается номером страницы и содержит
    # «слово, число»; считаются указателем, если таких строк не меньше трёх среди десяти соседних
    IDX1 = re.compile(r'[^\W\d_]{3,}[^.;]{0,60},\s*(?:[IVX]+,\s*)?\d{1,4}(?:\s*[-–]\s*\d{1,4})?\W*$', re.U)
    cand = [k for k, p in enumerate(P) if k >= n * 0.75 and p[0] not in join and nwords(p[4]) <= 60 and (IDX1.search(p[4].strip()) or len(IDX_ENTRY.findall(p[4])) >= 2)]
    cs = set(cand)
    for k in cand:
        if sum(1 for x in range(k - 5, k + 6) if x in cs) >= 3:
            aux.add(P[k][0])
    for k, p in enumerate(P):
        if k < n * 0.8 or p[0] in join:
            continue
        t = p[4]; w = nwords(t)
        if w and w <= 160 and len(NUMW.findall(t)) / w >= 0.18 and len(IDX_ENTRY.findall(t)) >= 3:
            segs = [x for x in re.split(r'\.\s+', t) if x.strip()]
            if segs and sum(1 for x in segs if re.search(r'\d\W*$', x.strip())) / len(segs) >= 0.5:
                aux.add(p[0])
    # оглавления и списки иллюстраций в начале книги: от четырёх коротких строк подряд с номером в начале или в конце
    run = []
    for p in P[:max(40, int(n * 0.15))] + [None]:
        ok = p is not None and nwords(p[4]) <= 30 and (TOC_LEAD.match(p[4]) or re.search(r'\b\d{1,4}\s*$', p[4]))
        if ok:
            run.append(p[0])
        else:
            if len(run) >= 4:
                aux.update(run)
            run = []
    # продолжение служебной строки — тоже служебное (и не склеивается)
    for c, h in list(join.items()):
        if h in aux:
            aux.add(c); del join[c]
    return join, sorted(aux)


def ia_files(ids, fetch):
    cache = json.load(open(CACHE, encoding='utf-8')) if CACHE.exists() else {}
    for i in ids:
        if i in cache and not fetch:
            continue
        try:
            r = subprocess.run(['curl', '-s', '-m', '40', f'https://archive.org/metadata/{i}'], capture_output=True, text=True, timeout=60)
            m = json.loads(r.stdout or '{}')
        except Exception:
            continue
        files = m.get('files', [])
        pref = {'Text PDF': 0, 'Image Container PDF': 1, 'Grayscale PDF': 2, 'Additional Text PDF': 3}
        pdf = sorted([f for f in files if f['name'].lower().endswith('.pdf')], key=lambda f: pref.get(f.get('format'), 9))
        md = m.get('metadata', {})
        cache[i] = {'pdf': pdf[0]['name'] if pdf else None, 'pdf_size': int(pdf[0].get('size') or 0) if pdf else 0,
                    'pdf_format': pdf[0].get('format') if pdf else None, 'title': md.get('title'), 'volume': md.get('volume'),
                    'contributor': md.get('contributor'), 'rights': md.get('possible-copyright-status') or ''}
    CACHE.write_text(json.dumps(cache, ensure_ascii=False, indent=0, sort_keys=True), encoding='utf-8')
    return cache


def main():
    fetch = '--fetch' in sys.argv
    W = J('data/works.json')
    ids = sorted({s.split('/details/')[1].split('/')[0] for w in W for s in w['sources'] if 'archive.org/details/' in s})
    IA = ia_files(ids, fetch)
    ocr = {r['work_id']: r for r in csv.DictReader(open(SITE / 'pipeline/data/ocr_quality.csv', encoding='utf-8'))}
    pubs = collections.defaultdict(list)
    for i, p in enumerate(J('data/publications.json')):
        for w in p.get('works') or []:
            pubs[w].append(i)
    (SITE / 'data/books').mkdir(exist_ok=True)
    books, JN, AUX = {}, {}, {}
    for w in W:
        P = J(f'texts/{w["id"]}.json')['p']
        skip = boilerplate(P)
        T = toc(P, set(skip))
        jn, aux = joins_aux(P, set(skip))
        JN[w['id']], AUX[w['id']] = len(jn), len(aux)
        json.dump({'toc': T, 'skip': skip, 'join': jn, 'aux': aux}, open(SITE / f'data/books/{w["id"]}.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
        src = []
        for s in w['sources']:
            if 'archive.org/details/' in s:
                i = s.split('/details/')[1].split('/')[0]
                f = IA.get(i, {})
                src.append({'ia': i, 'pdf': f.get('pdf'), 'size': f.get('pdf_size'), 'fmt': f.get('pdf_format')})
            else:
                src.append({'url': s})
        o = ocr.get(w['id'])
        pg = any('gutenberg' in s for s in w['sources'])
        if pg:
            q = 'pg'          # выверенный текст Project Gutenberg
        elif o and o['verdict'] == 'good' and float(o['junk_char_share'] or 1) < 0.004 and float(o['function_word_share'] or 0) > 0.38:
            q = 'good'
        elif o and o['verdict'] in ('good', 'usable'):
            q = 'fair'
        else:
            q = 'weak'
        books[w['id']] = {'src': src, 'cover': next((x['ia'] for x in src if x.get('ia')), None), 'ocr': q, 'paras': len(P) - len(skip),
                          'toc': len(T), 'pubs': pubs.get(w['id'], []),
                          'scan': (SITE / f'data/pages/{w["id"]}.json').exists()}
    json.dump(books, open(SITE / 'data/books.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    c = collections.Counter(b['ocr'] for b in books.values())
    print(f'книг: {len(books)}; с оглавлением: {sum(1 for b in books.values() if b["toc"])}; служебных абзацев скрыто: '
          f'{sum(len(J(f"data/books/{k}.json")["skip"]) for k in books)}; склеено продолжений абзацев: {sum(JN.values())}; служебных строк (оглавления, указатели, колонтитулы): {sum(AUX.values())}; качество: {dict(c)}; с PDF: {sum(1 for b in books.values() if any(s.get("pdf") for s in b["src"]))}')


if __name__ == '__main__':
    main()
