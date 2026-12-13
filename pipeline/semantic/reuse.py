"""Кандидаты в заимствования, которые не находит сравнение 8-грамм: пересказ, перевод, сокращённая цитата.

Сравнение 8-грамм (data/reuse.json) находит только дословные совпадения и только в англоязычных текстах.
Здесь пары абзацев из разных книг отбираются по близости векторов bge-m3 (обычный косинус, без вычитания
среднего по языку: нужна близость текста, а не темы). Порог калибруется по уже известным парам data/reuse.json:
берётся квантиль config.reuse.quantile_of_known их близости, но не ниже config.reuse.floor.

Выход: data/semantic/reuse_candidates.json — список пар, более поздняя книга (b) ← более ранняя (s):
  {b, s, bp, sp, c (косинус·1000), xl (разные языки), sa (тот же автор), ov (доля общих 5-грамм), wb, ws (слов)}
Пары — кандидаты для экспертной проверки (рабочее место → «Заимствования»), на сайте без проверки не показываются.
"""
import json, re

import numpy as np

from common import OUT, WORK, book_ranges, conf, dump, load, paras, units, works

TOK = re.compile(r'[^\W\d_]+', re.U)


def grams(t, n=5):
    w = [x.lower() for x in TOK.findall(t)]
    return {' '.join(w[i:i + n]) for i in range(len(w) - n + 1)}


def main():
    C = conf()['reuse']
    P = paras()
    X = load(f'para_{C["model"]}').astype(np.float32)
    W = {w['id']: w for w in works()}
    R = book_ranges(P)
    names = list(R)
    book_of = np.empty(len(P['w']), dtype=np.int32)
    for b, (s, e) in enumerate(R.values()):
        book_of[s:e] = b
    words = np.array(P['words'])
    key = {f'{w}_p{p}': i for i, (w, p) in enumerate(zip(P['w'], P['pid']))}
    # калибровка по известным парам (дословные совпадения 8-грамм)
    known = json.load(open(OUT.parent / 'reuse.json', encoding='utf-8'))
    kc, kset = [], set()
    for r in known:
        i, j = key.get(r['bp']), key.get(r['sp'])
        if i is None or j is None:
            continue
        kset.add((min(i, j), max(i, j)))
        kc.append(float(X[i] @ X[j]))
    kc = np.array(kc)
    thr = max(C['floor'], float(np.quantile(kc, C['quantile_of_known']))) if len(kc) else C['floor']
    ok = (words >= C['min_words']) & ~np.load(WORK / 'junk.npy')
    lang = np.array(P['lang'])
    thr_x = C['floor_xl']
    cand = {}
    B = 512
    for s in range(0, len(X), B):
        e = min(s + B, len(X))
        S = X[s:e] @ X.T
        for i in range(s, e):
            a, z = R[names[book_of[i]]]
            S[i - s, a:z] = -9
        S[:, ~ok] = -9
        S[~ok[s:e]] = -9
        I = np.argpartition(-S, 5, axis=1)[:, :5]          # не больше 5 кандидатов на абзац
        # межъязыковые пары по обычному косинусу проигрывают парам на одном языке, поэтому для них — отдельный отбор
        Sx = S.copy()
        for l in set(lang[s:e]):
            rows = np.nonzero(lang[s:e] == l)[0]
            Sx[np.ix_(rows, np.nonzero(lang == l)[0])] = -9
        Ix = np.argpartition(-Sx, 3, axis=1)[:, :3]
        for r in range(e - s):
            i = s + r
            for j, c, t in [(j, S[r, j], thr) for j in I[r]] + [(j, Sx[r, j], thr_x) for j in Ix[r]]:
                if c >= t:
                    p = (min(i, int(j)), max(i, int(j)))
                    if p not in kset:
                        cand[p] = float(c)
    G, T = units()
    text = {}
    want = {x for p in cand for x in p}
    gi2i = {g: i for i, g in enumerate(P['gi'])}
    for g, t in zip(G, T):
        i = gi2i[g]
        if i in want:
            text[i] = text.get(i, '') + ' ' + t
    out = []
    for (i, j), c in cand.items():
        wi, wj = W[P['w'][i]], W[P['w'][j]]
        # источник — более ранняя книга (по году издания, затем по году поездки)
        if (wi['year'], wi.get('j0') or 0) < (wj['year'], wj.get('j0') or 0):
            i, j, wi, wj = j, i, wj, wi
        gi_, gj = grams(text[i]), grams(text[j])
        ov = len(gi_ & gj) / max(1, min(len(gi_), len(gj)))
        out.append({'b': wi['id'], 's': wj['id'], 'bp': P['pid'][i], 'sp': P['pid'][j], 'c': int(round(c * 1000)),
                    'xl': P['lang'][i] != P['lang'][j], 'sa': wi['author'] == wj['author'], 'ov': round(ov, 3),
                    'wb': int(words[i]), 'ws': int(words[j])})
    out.sort(key=lambda r: -r['c'])
    # межъязыковые пары разных авторов — отдельная квота (их близость ниже, чем у пар на одном языке)
    xl = [r for r in out if r['xl'] and not r['sa'] and r['c'] >= thr_x * 1000][:C['max_xl']]   # такие пары могли пройти и по общему порогу
    rest = [r for r in out if not (r['xl'] and not r['sa']) and r['c'] >= thr * 1000][:C['max_pairs']]
    out = sorted(xl + rest, key=lambda r: -r['c'])
    dump(OUT / 'reuse_candidates.json', out)
    rep = {'known_pairs': len(kc), 'known_cos_q10': round(float(np.quantile(kc, .1)), 3) if len(kc) else None,
           'known_cos_median': round(float(np.median(kc)), 3) if len(kc) else None, 'threshold': round(thr, 3), 'threshold_cross_lingual': thr_x,
           'candidates': len(cand), 'kept': len(out), 'cross_lingual': sum(r['xl'] for r in out), 'cross_lingual_other_author': len(xl),
           'same_author': sum(r['sa'] for r in out), 'verbatim_like': sum(r['ov'] >= 0.2 for r in out)}
    json.dump(rep, open(WORK / 'reuse_report.json', 'w'))
    print('заимствования:', rep)


if __name__ == '__main__':
    main()
