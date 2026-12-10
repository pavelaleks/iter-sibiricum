"""«Похожие фрагменты у других авторов»: для каждого абзаца — k ближайших абзацев из других книг (bge-m3).

Близость — косинус векторов абзацев. Порядок соседей задают векторы с вычтенным средним по языку текста
(config.nn.center_lang): без этого у многоязычной модели в соседях заметно больше абзацев на том же языке,
а нужно сопоставление описаний по смыслу через границы языков. В файл записывается обычный косинус (он
понятнее читателю и сравним между абзацами).

Выход: data/semantic/nn/<книга>.json — {"v": 1, "p": {"00123": [gi, близость·1000, gi, …], …}};
gi — сквозной номер абзаца, как в data/search/meta.json (по нему сайт находит книгу, номер и текст абзаца).
"""
import json, shutil

import numpy as np

from common import OUT, book_ranges, center_by, conf, dump, load, paras


def main():
    C = conf()['nn']
    P = paras()
    X = load(f'para_{C["model"]}').astype(np.float32)
    Xr = X
    Xc = center_by(X, P['lang']) if C['center_lang'] else X
    R = book_ranges(P)
    book_of = np.empty(len(P['w']), dtype=np.int32)
    names = list(R)
    for b, (s, e) in enumerate(R.values()):
        book_of[s:e] = b
    gi = np.array(P['gi'])
    junk = np.load(OUT.parent.parent / 'pipeline/semantic/work/junk.npy')
    k = C['k']
    nb_idx = np.zeros((len(gi), k), dtype=np.int32)
    nb_raw = np.zeros((len(gi), k), dtype=np.float32)
    B = 512
    for s in range(0, len(gi), B):
        e = min(s + B, len(gi))
        S = Xc[s:e] @ Xc.T
        for i in range(s, e):           # абзацы той же книги исключаются
            a, z = R[names[book_of[i]]]
            S[i - s, a:z] = -9
        S[:, junk] = -9                 # и указатели, таблицы, мусор распознавания
        I = np.argpartition(-S, k, axis=1)[:, :k]
        o = np.argsort(-np.take_along_axis(S, I, 1), axis=1)
        I = np.take_along_axis(I, o, 1)
        nb_idx[s:e] = I
        nb_raw[s:e] = np.einsum('id,ikd->ik', Xr[s:e], Xr[I])
    np.save(OUT.parent.parent / 'pipeline/semantic/work/nn_idx.npy', nb_idx)
    np.save(OUT.parent.parent / 'pipeline/semantic/work/nn_raw.npy', nb_raw)
    d = OUT / 'nn'
    if d.exists():
        shutil.rmtree(d)
    tot = 0
    for w, (a, z) in R.items():
        D = {}
        for i in range(a, z):
            L = []
            if junk[i]:
                D[P['pid'][i]] = L
                continue
            for j, c in zip(nb_idx[i], nb_raw[i]):
                if c >= C['min_score']:
                    L += [int(gi[j]), int(round(float(c) * 1000))]
            D[P['pid'][i]] = L
        dump(d / f'{w}.json', {'v': 1, 'p': D})
        tot += (d / f'{w}.json').stat().st_size
    # доля межъязыковых соседей и соседей того же автора (для отчёта)
    lang = np.array(P['lang'])
    x_lang = float((lang[nb_idx] != lang[:, None])[~junk].mean())
    top1 = float(np.median(nb_raw[:, 0]))
    rep = {'paragraphs': len(gi), 'k': k, 'center_lang': C['center_lang'], 'share_cross_lingual': round(x_lang, 3), 'median_top1': round(top1, 3), 'size_mb': round(tot / 1e6, 2)}
    json.dump(rep, open(OUT.parent.parent / 'pipeline/semantic/work/nn_report.json', 'w'))
    print('соседи:', rep)


if __name__ == '__main__':
    main()
