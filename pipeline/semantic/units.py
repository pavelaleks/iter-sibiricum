"""Единицы для векторных представлений (эмбеддингов) корпуса.

Абзацы берутся в той же сквозной нумерации, что и полнотекстовый индекс конкорданса (pipeline/tools/search_index.py →
data/search/meta.json): книги по году и id, без служебного текста (skip) и служебных строк (aux), продолжения
(join) присоединены к головной части. Поэтому номер абзаца gi общий для конкорданса и для смыслового поиска, и сайт
находит книгу, номер абзаца и текст по уже загруженному meta.json и блокам data/search/t/.

Векторизуются только обычные абзацы текста (тип t) не короче MIN_WORDS слов. Длинный абзац делится на окна
не длиннее MAX_WORDS слов по границам предложений; вектор абзаца — среднее векторов его окон.

Выход (каталог pipeline/semantic/work/, вне git):
  units.jsonl.gz  — [u, gi, текст окна] по строке на окно;
  paras.json      — {"gi": [...], "w": [...], "pid": [...], "lang": [...], "sib": [...], "words": [...], "n_units": [...]}
                    для векторизованных абзацев (в порядке gi);
  manifest.json   — число окон и абзацев, контрольная сумма текстов (для кэша векторов в CI).

Запуск из корня сайта: python3 pipeline/semantic/units.py
"""
import gzip, hashlib, json, pathlib, re, sys

SITE = pathlib.Path(__file__).resolve().parents[2]
WORK = SITE / 'pipeline/semantic/work'
MIN_WORDS = 20
MAX_WORDS = 200

SENT = re.compile(r'(?<=[.!?;:»"”)])\s+(?=[«"“(\[]?[A-ZÀ-ÖØ-ÞĀ-Ž0-9])')
HYPH = re.compile(r'(\w)[-¬­]\s+([a-zà-öø-ÿ])')     # перенос, оставшийся после распознавания: «won- derful»
SPACE = re.compile(r'\s+')


def clean(t):
    t = HYPH.sub(r'\1\2', t)
    return SPACE.sub(' ', t).strip()


def windows(text):
    """Окна не длиннее MAX_WORDS слов, по границам предложений; слишком длинное предложение режется по словам."""
    words = text.split()
    if len(words) <= MAX_WORDS:
        return [text]
    sents = []
    for s in SENT.split(text):
        w = s.split()
        while len(w) > MAX_WORDS:
            sents.append(w[:MAX_WORDS]); w = w[MAX_WORDS:]
        if w:
            sents.append(w)
    # число окон — минимальное, окна примерно равной длины
    k = -(-len(words) // MAX_WORDS)
    target = len(words) / k
    out, cur = [], []
    for w in sents:
        if cur and (len(cur) + len(w) > MAX_WORDS or (len(cur) >= target and len(out) < k - 1)):
            out.append(cur); cur = []
        cur = cur + w
    if cur:
        if out and len(cur) < MIN_WORDS and len(out[-1]) + len(cur) <= MAX_WORDS + MIN_WORDS:
            out[-1] = out[-1] + cur
        else:
            out.append(cur)
    return [' '.join(x) for x in out]


def paragraphs():
    """Абзацы в порядке и нумерации data/search/meta.json: (gi, книга, абзац как в texts/ после склейки)."""
    works = json.load(open(SITE / 'data/works.json', encoding='utf-8'))
    works.sort(key=lambda w: (w['year'], w['id']))
    gi = 0
    for w in works:
        skip, join = set(), {}
        f = SITE / f'data/books/{w["id"]}.json'
        if f.exists():
            BK = json.load(open(f, encoding='utf-8'))
            skip = set(BK.get('skip', [])) | set(BK.get('aux', []))
            join = BK.get('join', {})
        P0 = [list(p) for p in json.load(open(SITE / f'texts/{w["id"]}.json', encoding='utf-8'))['p'] if p[0] not in skip]
        P, byid = [], {}
        for p in P0:   # та же склейка, что в search_index.py
            h = join.get(p[0])
            if h and h in byid:
                H = byid[h]
                H[4] = H[4].rstrip()[:-1] + p[4].lstrip() if H[4].rstrip().endswith('-') and not H[4].rstrip().endswith('--') else H[4].rstrip() + ' ' + p[4].lstrip()
                H[3] = H[3] or p[3]
                continue
            byid[p[0]] = p
            P.append(p)
        for p in P:
            yield gi, w, p
            gi += 1


def main():
    WORK.mkdir(parents=True, exist_ok=True)
    meta = json.load(open(SITE / 'data/search/meta.json', encoding='utf-8'))
    paras = {k: [] for k in ('gi', 'w', 'pid', 'lang', 'sib', 'words', 'n_units')}
    h = hashlib.sha256()
    n_all, u = 0, 0
    with gzip.open(WORK / 'units.jsonl.gz', 'wt', encoding='utf-8', compresslevel=6) as out:
        for gi, w, p in paragraphs():
            n_all += 1
            if p[1] != 't':
                continue
            t = clean(p[4])
            nw = len(t.split())
            if nw < MIN_WORDS:
                continue
            W = windows(t)
            for x in W:
                out.write(json.dumps([u, gi, x], ensure_ascii=False) + '\n')
                h.update(x.encode('utf-8')); h.update(b'\0')
                u += 1
            for k, v in (('gi', gi), ('w', w['id']), ('pid', p[0]), ('lang', w['lang']), ('sib', 1 if p[3] else 0), ('words', nw), ('n_units', len(W))):
                paras[k].append(v)
    if n_all != meta['n']:
        sys.exit(f'Число абзацев {n_all} не совпадает с data/search/meta.json ({meta["n"]}): пересоберите индекс конкорданса.')
    json.dump(paras, open(WORK / 'paras.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    man = {'units': u, 'paras': len(paras['gi']), 'all_paras': n_all, 'min_words': MIN_WORDS, 'max_words': MAX_WORDS, 'sha256': h.hexdigest()}
    json.dump(man, open(WORK / 'manifest.json', 'w'), indent=1)
    print(f'абзацев всего {n_all}; векторизуется {len(paras["gi"])} ({sum(paras["words"]) / 1e6:.2f} млн слов); окон {u}')


if __name__ == '__main__':
    main()
