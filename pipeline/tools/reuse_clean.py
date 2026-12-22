"""Общие отрывки: убрать совпадения, которые не принадлежат авторам книг.

Сравнение 8-грамм (05_analyze.py) находит и одинаковый служебный текст экземпляров: пометки библиотек
и оцифровщиков («There are no known copyright restrictions…», «The original of this book is in the Cornell
University Library», правила пользования библиотекой, условия Google Books) и каталоги издателя в конце книги
(Peel 1894, Reid 1899 и Haviland 1915 вышли у Эдварда Арнолда с общей рекламой). Это не заимствования.

Пара удаляется из data/reuse.json, если
  1) в общем тексте двух абзацев или в самих абзацах есть формула библиотеки или оцифровщика (NOTICE), либо
  2) оба абзаца стоят в издательском каталоге: в абзаце и CTX соседних с каждой стороны не меньше ADS_MIN
     помет формата, переплёта, цены или подписки (8vo, cloth, 3s. 6d.), и абзац лежит в последней трети книги.
Удалённые пары с причиной — в pipeline/validation/reuse_excluded.csv. Повторный запуск ничего не меняет.
Запускать до reuse_ack.py и network_data.py.
"""
import csv, json, pathlib, re, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from textsio import load  # noqa: E402

SITE = pathlib.Path(__file__).resolve().parents[2]
LOG = SITE / 'pipeline/validation/reuse_excluded.csv'
CTX, ADS_MIN = 10, 3
NOTICE = re.compile(
    r'no known copyright restrictions|original of t\w+ book is in|books? must be returned|to renew this book'
    r'|given out for a limited time|gift books,? when the giver|cases of books marked or mutilated'
    r"|discover the world.s books|google book search|digitized by|internet archive", re.I)
AD = re.compile(r'\b(?:8|4|12|16)(?:vo|mo|to)\b|\bcloth\b|\b\d{1,2}s\.(?: ?\d{1,2}d\.)?|\bCrown\b|half[- ]morocco|\bgilt\b|\bSubscription\b|.S LIST OF\b', re.I)


def main():
    f = SITE / 'data/reuse.json'
    R = json.load(open(f, encoding='utf-8'))
    cache = {}

    def book(w):
        if w not in cache:
            P = load(SITE, w)
            cache[w] = (P, {p[0]: i for i, p in enumerate(P)})
        return cache[w]

    def info(w, pid):
        P, idx = book(w)
        i = idx.get(pid.split('_p')[-1])
        if i is None:
            return '', False
        near = ' '.join(p[4] for p in P[max(0, i - CTX):i + CTX + 1])
        return P[i][4], i > len(P) * 2 / 3 and len(AD.findall(near)) >= ADS_MIN

    keep, out = [], []
    for r in R:
        (tb, ab), (ts, as_) = info(r['b'], r['bp']), info(r['s'], r['sp'])
        why = 'пометка библиотеки или оцифровщика' if NOTICE.search(tb) and NOTICE.search(ts) else \
              'каталог издателя' if ab and as_ else ''
        if why:
            out.append((r['b'], r['s'], r['bp'], r['sp'], r['kind'], r['n'], why, r['bt'][:100]))
        else:
            keep.append(r)
    if out:
        old = list(csv.reader(open(LOG, encoding='utf-8')))[1:] if LOG.exists() else []
        rows = {(x[2], x[3]): x for x in old + [list(map(str, o)) for o in out]}
        with open(LOG, 'w', encoding='utf-8', newline='') as h:
            c = csv.writer(h, lineterminator='\n')
            c.writerow(['later', 'earlier', 'pid_later', 'pid_earlier', 'kind', 'shared_8grams', 'reason', 'text'])
            c.writerows(rows[k] for k in sorted(rows))
        json.dump(keep, open(f, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print(f'общие отрывки: удалено {len(out)}, осталось {len(keep)}')


if __name__ == '__main__':
    main()
