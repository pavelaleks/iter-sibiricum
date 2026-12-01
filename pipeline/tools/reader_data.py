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
    books = {}
    for w in W:
        P = J(f'texts/{w["id"]}.json')['p']
        skip = boilerplate(P)
        T = toc(P, set(skip))
        json.dump({'toc': T, 'skip': skip}, open(SITE / f'data/books/{w["id"]}.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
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
                          'toc': len(T), 'pubs': pubs.get(w['id'], [])}
    json.dump(books, open(SITE / 'data/books.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    c = collections.Counter(b['ocr'] for b in books.values())
    print(f'книг: {len(books)}; с оглавлением: {sum(1 for b in books.values() if b["toc"])}; служебных абзацев скрыто: '
          f'{sum(len(J(f"data/books/{k}.json")["skip"]) for k in books)}; качество: {dict(c)}; с PDF: {sum(1 for b in books.values() if any(s.get("pdf") for s in b["src"]))}')


if __name__ == '__main__':
    main()
