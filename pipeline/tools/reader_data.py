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
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1] / 'analysis'))
from segfix import boilerplate, joins_aux   # noqa: E402 — общий модуль с analysis/02_segment.py

SITE = pathlib.Path(__file__).resolve().parents[2]
J = lambda p: json.load(open(SITE / p, encoding='utf-8'))
CACHE = SITE / 'pipeline/data/ia_files.json'

# ---------- служебные абзацы ----------
# ---------- оглавление ----------
ROMAN = re.compile(r'^(?=[MDCLXVI])M*(C[MD]|D?C{0,3})(X[CL]|L?X{0,3})(I[XV]|V?I{0,3})$')
CHAP = re.compile(r'^\s*(CHAPTER|CHAP\.?|KAPITEL|CHAPITRE|CAPITOLO|LUKU|KAPITTEL|KAPITEL|ROZDZIA[ŁL]|KAPITOLA|BOOK|PART|BUCH|LIVRE|PARTIE|TEIL|ABSCHNITT)\s+([IVXLCH1lI0-9]{1,6}(?:\s[IVXLC]{1,3})?(?=[\s.,:]|$)|[A-Z]+)[.,:]?\s*(.*)$', re.I)
NUM = re.compile(r'^\s*([IVXLC]{1,7})[.,]\s+(.{3,90})$')


def fix_roman(s):
    s = s.replace(' ', '').upper()
    if ROMAN.match(s) or s.isdigit():
        return s
    # ошибки распознавания: L и строчная l вместо I («IL», «Vili»), H вместо II («HI» = III), 1 вместо I
    s = s.replace('1', 'I')
    for t in (s, s.replace('L', 'I'), s.replace('H', 'II'), s.replace('H', 'II').replace('L', 'I')):
        if ROMAN.match(t):
            return t
    return s


SMALL_EN = set('a an the and but or nor for as at by in of off on per to up via from into with than over'.split())


def nice(t, lang=''):
    # заголовки, набранные прописными, приводятся к обычному написанию; в английских — с прописной в значимых словах
    # (иначе теряются имена собственные: «From hong-kong to siberia»), в остальных языках — с прописной только первая буква
    t = re.sub(r'\s+', ' ', t).strip(' .,;:-—')
    if sum(c.isupper() for c in t) > 0.6 * max(1, sum(c.isalpha() for c in t)):
        t = t.lower()
        if lang == 'en':
            t = ' '.join(w if (i and w in SMALL_EN) else '-'.join(x[:1].upper() + x[1:] for x in w.split('-')) for i, w in enumerate(t.split(' ')))
        t = t[:1].upper() + t[1:]
    return t


def toc(P, skip, lang=''):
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
                short = len(nx) < 60 and len(nx.split()) <= 8 and ' : ' not in nx and not re.search(r'\d{3,}', nx) and nx[:1].isupper()
                if len(nx) < 90 and not CHAP.match(nx) and (P[i + 1][1] == 'h' or caps or short):
                    title = nx
            word = m.group(1).capitalize().rstrip('.')
            out.append({'p': p[0], 'n': f'{word} {num}'.strip(), 't': nice(title, lang)[:90] if title else ''})
            continue
        m = NUM.match(t)
        if m and p[1] == 'h' and ROMAN.match(m.group(1)):
            out.append({'p': p[0], 'n': m.group(1), 't': nice(m.group(2), lang)[:90]})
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
    # страница «Contents» в начале книги: ≥ 3 заголовков глав подряд с промежутком ≤ 6 абзацев в первых 15 % текста.
    # Если те же главы встречаются дальше в тексте, её строки исключаются (иначе ссылки оглавления вели бы на неё, а не на главы)
    lim, n0 = max(60, len(P) * 15 // 100), int(P[0][0]) if P else 0
    early = [j for j, e in enumerate(out) if int(e['p']) - n0 < lim]
    cl = [j for j in early if any(abs(int(out[j]['p']) - int(out[q]['p'])) <= 6 for q in early if q != j)]
    if cl:
        later = {out[q]['n'] for q in range(max(cl) + 1, len(out))}
        dup = [j for j in cl if out[j]['n'] in later]   # те же главы встречаются дальше в тексте — значит, это оглавление
        if len(dup) >= 2:
            out = [e for j, e in enumerate(out) if j not in set(cl)]   # вся страница оглавления, а не только повторы
    res, last = [], 0
    for e in out:
        k = num(e)
        if k is None:
            continue
        if (k == 1 and last != 1) or 0 < k - last <= 3:
            res.append(e); last = k
    # оглавление книги («XLIX. The Prophecy …  313») — заглавия для глав без названия и с потерянной буквицей («Nto the Forests»)
    cont = {}
    for p in P[: max(60, len(P) * 15 // 100)]:
        m = re.match(r'^\s*(?:CHAPTER\s+)?([IVXLC]{1,7})\.\s+(.{3,90}?)[\s.]*\d*\s*$', p[4])
        if m and ROMAN.match(m.group(1)):
            cont[m.group(1)] = nice(m.group(2), lang)
    if len(cont) >= 5:
        norm = lambda x: re.sub(r'[^a-z]', '', x.lower())
        for e in res:
            c = cont.get(e['n'].split()[-1])
            if c and (not e['t'] or (norm(c)[1:].startswith(norm(e['t'])[:12]) and len(norm(c)) > len(norm(e['t'])))):
                e['t'] = c[:90]
    return res if len(res) >= 3 else []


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
    TOCM = json.load(open(SITE / 'pipeline/data/toc_manual.json', encoding='utf-8'))
    EDN = json.load(open(SITE / 'pipeline/data/editor_notes.json', encoding='utf-8'))   # примечания редакторов, сверенные по скану
    books, JN, AUX = {}, {}, {}
    for w in W:
        P = J(f'texts/{w["id"]}.json')['p']
        if any(p[1] in ('c', 'x', 'b') for p in P):
            # сегментация уже уточнена конвейером (analysis/02_segment.py + segfix.py): типы b — служебный текст оцифровщика,
            # c — продолжение абзаца (номер головы — в p[6]), x — служебная строка
            skip = [p[0] for p in P if p[1] == 'b']
            jn = {p[0]: p[6] for p in P if p[1] == 'c'}
            aux = [p[0] for p in P if p[1] == 'x']
            T = toc(P, set(skip), w.get('lang', ''))
        else:
            skip = boilerplate(P)
            T = toc(P, set(skip), w.get('lang', ''))
            jn, aux = joins_aux(P, set(skip))
        if w['id'] in TOCM: T = [{'p': p, 'n': n, 't': t} for p, n, t in TOCM[w['id']]]   # заглавия, выверенные по оглавлению издания
        JN[w['id']], AUX[w['id']] = len(jn), len(aux)
        ed = {'ednote': {e['p']: [e['ru'], e['en']] for e in EDN[w['id']]}} if w['id'] in EDN else {}
        json.dump({'toc': T, 'skip': skip, 'join': jn, 'aux': aux, **ed}, open(SITE / f'data/books/{w["id"]}.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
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
