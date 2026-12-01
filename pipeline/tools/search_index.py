"""Полнотекстовый индекс корпуса для конкорданса (#concordance, режим «слово или фраза»).

Статические файлы, которые браузер загружает по мере надобности, без сервера и без запросов с диапазоном байтов:

data/search/meta.json      — порядок книг, смещения абзацев, номера абзацев (pid) по книгам отрезками, признак «о Сибири»,
                             карта шардов словаря, параметры нормализации.
data/search/ix/<key>.json  — шард словаря: {словоформа: постинги}. Ключ — первые две буквы нормализованной формы
                             (для крупных шардов — три). Постинги — номера абзацев в сквозной нумерации,
                             разности соседних номеров в виде переменной длины (varint), закодированные base64.
data/search/t/<книга>-<k>.json — блоки по 100 абзацев: [[pid, о Сибири 0/1, текст], …] для показа контекста.

Нормализация (такая же в assets/concordance.js): нижний регистр, снятие диакритики (NFD, без знаков Mn),
ß → ss, æ → ae, œ → oe, ø → o, ł → l; слово — последовательность букв, допускается апостроф внутри
(«l'homme» — одно слово). Слова из одной буквы не индексируются. Стемминга нет: исторические тексты
с ошибками распознавания дают при нём больше ложных совпадений, чем пользы; формы ищутся по префиксу (слово*).

Служебный текст оцифровщиков (data/books/<id>.json → skip) и служебные строки (aux: оглавления, указатели, колонтитулы) в индекс не входят;
продолжения абзацев, разорванных границей страницы (join), присоединяются к головной части.
Запуск из корня сайта после reader_data.py: python3 pipeline/tools/search_index.py
"""
import base64, collections, json, pathlib, re, shutil, unicodedata

SITE = pathlib.Path(__file__).resolve().parents[2]
OUT = SITE / 'data/search'
BLOCK = 100
SPLIT_BYTES = 250_000      # шард больше этого делится по третьей букве
TOK = re.compile(r"[^\W\d_]+(?:['’][^\W\d_]+)*", re.U)
FOLD = str.maketrans({'ß': 'ss', 'æ': 'ae', 'œ': 'oe', 'ø': 'o', 'ł': 'l', 'đ': 'd', 'ı': 'i', '’': "'"})


def norm(s):
    s = s.lower().translate(FOLD)
    return ''.join(c for c in unicodedata.normalize('NFD', s) if unicodedata.category(c) != 'Mn')


def varint(nums):
    out, prev = bytearray(), -1
    for n in nums:
        d = n - prev - 1   # строго возрастающие номера: разность минус 1 (часто 0)
        prev = n
        while True:
            b = d & 0x7F
            d >>= 7
            if d:
                out.append(b | 0x80)
            else:
                out.append(b)
                break
    return base64.b64encode(bytes(out)).decode('ascii')


def main():
    works = json.load(open(SITE / 'data/works.json', encoding='utf-8'))
    works.sort(key=lambda w: (w['year'], w['id']))
    if OUT.exists():
        shutil.rmtree(OUT)
    (OUT / 'ix').mkdir(parents=True)
    (OUT / 't').mkdir()
    post = collections.defaultdict(list)
    books, sib_bits, gi = [], [], 0
    for w in works:
        skip, join = set(), {}
        f = SITE / f'data/books/{w["id"]}.json'
        if f.exists():
            BK = json.load(open(f, encoding='utf-8'))
            skip = set(BK.get('skip', [])) | set(BK.get('aux', []))     # служебные строки: оглавления, указатели, колонтитулы
            join = BK.get('join', {})
        P0 = [list(p) for p in json.load(open(SITE / f'texts/{w["id"]}.json', encoding='utf-8'))['p'] if p[0] not in skip]
        # абзац, разорванный границей страницы, индексируется целиком под номером головной части
        P, byid = [], {}
        for p in P0:
            h = join.get(p[0])
            if h and h in byid:
                H = byid[h]
                H[4] = H[4].rstrip()[:-1] + p[4].lstrip() if H[4].rstrip().endswith('-') and not H[4].rstrip().endswith('--') else H[4].rstrip() + ' ' + p[4].lstrip()
                H[3] = H[3] or p[3]
                continue
            byid[p[0]] = p
            P.append(p)
        # номера абзацев в книге почти всегда идут подряд: хранятся отрезками [первый, длина]
        runs = []
        for p in P:
            n = int(p[0])
            if runs and runs[-1][0] + runs[-1][1] == n:
                runs[-1][1] += 1
            else:
                runs.append([n, 1])
        books.append({'id': w['id'], 'o': gi, 'n': len(P), 'r': runs})
        for k in range(0, len(P), BLOCK):
            blk = [[p[0], 1 if p[3] else 0, p[4]] for p in P[k:k + BLOCK]]
            json.dump(blk, open(OUT / 't' / f'{w["id"]}-{k // BLOCK}.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
        for p in P:
            for t in {norm(x) for x in TOK.findall(p[4])}:
                if len(t) >= 2:
                    post[t].append(gi)
            sib_bits.append(1 if p[3] else 0)
            gi += 1
    # шарды: по двум первым буквам, крупные — по трём
    groups = collections.defaultdict(dict)
    for t, L in post.items():
        groups[t[:2]][t] = varint(L)
    shards = {}
    for k2, D in groups.items():
        size = sum(len(t) + len(v) + 6 for t, v in D.items())
        if size > SPLIT_BYTES:
            sub = collections.defaultdict(dict)
            for t, v in D.items():
                sub[t[:3]][t] = v
            for k3, D3 in sub.items():
                shards[k3] = D3
            shards[k2] = {t: v for t, v in D.items() if len(t) == 2}   # двухбуквенные слова остаются в шарде из двух букв
        else:
            shards[k2] = D
    keys = {}
    for i, (k, D) in enumerate(sorted(shards.items())):
        if not D:
            continue
        name = f's{i}'          # имена файлов без букв словаря: не зависят от файловой системы и регистра
        keys[k] = name
        json.dump(dict(sorted(D.items())), open(OUT / 'ix' / f'{name}.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))   # порядок — по алфавиту: одинаковые данные дают одинаковые файлы
    bits = bytearray((len(sib_bits) + 7) // 8)
    for i, b in enumerate(sib_bits):
        if b:
            bits[i >> 3] |= 1 << (i & 7)
    meta = {'v': 1, 'block': BLOCK, 'n': gi, 'books': books, 'sib': base64.b64encode(bytes(bits)).decode('ascii'), 'shards': keys,
            'split': sorted({k[:2] for k in keys if len(k) == 3}), 'vocab': len(post), 'postings': sum(len(v) for v in post.values())}
    json.dump(meta, open(OUT / 'meta.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    sizes = sorted(((OUT / 'ix' / f'{n}.json').stat().st_size, k) for k, n in keys.items())
    ix = sum(s for s, _ in sizes)
    tt = sum(f.stat().st_size for f in (OUT / 't').iterdir())
    print(f'абзацев {gi}; словоформ {len(post)}; постингов {meta["postings"]}; шардов {len(keys)} '
          f'(всего {ix / 1e6:.1f} МБ, крупнейший {sizes[-1][1]} {sizes[-1][0] / 1e3:.0f} КБ); блоков текста {len(list((OUT / "t").iterdir()))} ({tt / 1e6:.1f} МБ); meta {(OUT / "meta.json").stat().st_size / 1e3:.0f} КБ')


if __name__ == '__main__':
    main()
