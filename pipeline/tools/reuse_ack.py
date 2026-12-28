"""Общие отрывки: указание источника ищется не только в самом абзаце, но и рядом с ним.

Правило 05_analyze.py проверяло фамилию автора-источника только в абзаце позднейшей книги. Но автор часто
называет источник в предыдущем абзаце («your countryman Dr. Lansdell… I therefore reproduce it»), в сноске
или в начале цитаты, разорванной границей страницы. Тогда совпадение ошибочно попадало в «без указания источника».

Скрипт пересматривает data/reuse.json: для отрывков без указания автора берёт абзац позднейшей книги целиком
(с продолжениями после разрыва страницы, см. textsio.merged), четыре предыдущих (не считая подписей и колонтитулов) и два следующих абзаца
и ищет там фамилию автора-источника (с заглавной буквы, целым словом). Найдено — вид меняется на
«цитата с указанием автора», в записи остаётся пометка ack="рядом" и номер абзаца, где названа фамилия.
Повторный запуск ничего не меняет. Запускать до network_data.py.
"""
import json, pathlib, re, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from textsio import load  # noqa: E402

SITE = pathlib.Path(__file__).resolve().parents[2]
BEFORE, AFTER, SHORT = 4, 2, 20
ACK = 'цитата с указанием автора'


def surname(author):
    a = re.sub(r'\s*\(.*?\)', '', author).split('&')[0].split(' and ')[0].strip()
    return a.split()[-1]


def main():
    f = SITE / 'data/reuse.json'
    R = json.load(open(f, encoding='utf-8'))
    W = {w['id']: w for w in json.load(open(SITE / 'data/works.json', encoding='utf-8'))}
    cache, changed = {}, []
    for r in R:
        if r.get('kind') == ACK or r['b'] not in W or r['s'] not in W:
            continue
        sn = surname(W[r['s']]['author'])
        if sn == surname(W[r['b']]['author']) or len(sn) < 3:
            continue
        if r['b'] not in cache:
            P = load(SITE, r['b'])
            head = {}
            for p in load(SITE, r['b'], merge=False):
                if p[1] == 'c' and len(p) > 6:
                    head[p[0]] = p[6]
            cache[r['b']] = (P, {p[0]: i for i, p in enumerate(P)}, head)
        P, idx, head = cache[r['b']]
        n = r['bp'].split('_p')[-1]
        n = head.get(n, n)
        if n not in idx:
            continue
        i = idx[n]
        rx = re.compile(r'(?<![\w-])' + re.escape(sn) + r'(?![\w-])')
        # подписи к вклейкам и колонтитулы (короче SHORT слов) просматриваются, но в счёт абзацев не идут
        near, left, j = [], BEFORE, i - 1
        while j >= 0 and left:
            near.append(j)
            left -= P[j][1] not in ('c', 'x') and len(P[j][4].split()) >= SHORT
            j -= 1
        for j in near[::-1] + list(range(i, min(len(P), i + AFTER + 1))):
            if P[j][1] == 'c':
                continue
            if rx.search(P[j][4]):
                r['kind'], r['ack'], r['ack_p'] = ACK, 'рядом', P[j][0]
                changed.append((r['b'], r['s'], r['bp'], P[j][0], sn))
                break
    json.dump(R, open(f, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    for c in changed:
        print('  ', *c)
    print(f'reuse_ack: {len(changed)} отрывков переведены в «{ACK}» (фамилия источника рядом с отрывком)')


if __name__ == '__main__':
    main()
