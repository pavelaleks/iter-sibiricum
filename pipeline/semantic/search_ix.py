"""Индекс смыслового поиска для браузера (multilingual-e5-small, окна абзацев).

Браузер считает вектор запроса той же моделью (data/semantic/model/) и сравнивает его с векторами окон корпуса.
Чтобы не загружать все ~110 тыс. векторов (≈ 40 МБ), индекс разбит на nlist групп методом k-средних
(инвертированный файл, IVF): по запросу загружаются только nprobe групп, ближайших к нему, и в них считается
точная близость. Векторы окон хранятся в int8 с множителем на вектор.

Файлы:
  data/semantic/ix/centroids.bin — float32 [nlist × 384], центры групп (нормированы);
  data/semantic/ix/l<k>.bin      — группа k: uint32 n; uint32 gi[n]; float32 scale[n]; int8 code[n × 384]
                                   (вектор окна ≈ code × scale; gi — абзац, которому принадлежит окно);
  data/semantic/ix/meta.json     — модель, размерность, nlist, nprobe по умолчанию, число окон, размеры групп.
"""
import json, shutil

import numpy as np

from common import OUT, WORK, conf, load, paras, query_sentences, units

DIM = 384


def quant(V):
    s = np.abs(V).max(axis=1) / 127.0
    s[s == 0] = 1
    return np.round(V / s[:, None]).astype(np.int8), s.astype(np.float32)


def query_means():
    """Средние векторы запросов на русском и английском (та же модель, префикс «query: »)."""
    from sentence_transformers import SentenceTransformer
    m = SentenceTransformer('intfloat/multilingual-e5-small', device='cpu')
    S = query_sentences()
    return {l: m.encode(['query: ' + x for x in S[l]], normalize_embeddings=True, batch_size=64).mean(0) for l in ('ru', 'en')}, {l: len(v) for l, v in S.items()}


def main():
    C = conf()['search']
    G, _ = units()
    V = load(f'unit_{C["model"]}').astype(np.float32)
    P = paras()
    bad = {g for g, j in zip(P['gi'], np.load(WORK / 'junk.npy')) if j}
    keep = np.array([int(g) not in bad for g in G])
    G, V = G[keep], V[keep]
    # вычитание среднего по языку: без него e5 почти не находит абзацы на другом языке, чем запрос
    mu, nq = {}, {}
    if C.get('center_lang'):
        lang_of = dict(zip(P['gi'], P['lang']))
        L = np.array([lang_of[int(g)] for g in G])
        for l in sorted(set(L)):
            mu[l] = V[L == l].mean(0)
            V[L == l] -= mu[l]
        V /= np.linalg.norm(V, axis=1, keepdims=True)
        qm, nq = query_means()
        mu = {'p_' + l: v for l, v in mu.items()}
        mu.update({'q_' + l: v for l, v in qm.items()})
    from sklearn.cluster import KMeans
    km = KMeans(n_clusters=C['nlist'], n_init=2, random_state=C['seed'], max_iter=60).fit(V)
    cent = km.cluster_centers_.astype(np.float32)
    cent /= np.linalg.norm(cent, axis=1, keepdims=True)
    lab = km.labels_
    d = OUT / 'ix'
    if d.exists():
        shutil.rmtree(d)
    d.mkdir(parents=True)
    cent.tofile(d / 'centroids.bin')
    sizes = []
    for k in range(C['nlist']):
        idx = np.nonzero(lab == k)[0]
        code, sc = quant(V[idx])
        with open(d / f'l{k}.bin', 'wb') as f:
            f.write(np.array([len(idx)], dtype='<u4').tobytes())
            f.write(G[idx].astype('<u4').tobytes())
            f.write(sc.astype('<f4').tobytes())
            f.write(code.tobytes())
        sizes.append(int(len(idx)))
    meta = {'v': 2, 'model': 'intfloat/multilingual-e5-small', 'dim': DIM, 'nlist': C['nlist'], 'nprobe': C['nprobe'], 'n': int(len(G)), 'sizes': sizes,
            'query_prefix': 'query: ', 'pooling': 'mean', 'normalize': True, 'center': bool(mu),
            'mu': {k: [round(float(x), 6) for x in v] for k, v in mu.items()}, 'mu_n': nq}
    json.dump(meta, open(d / 'meta.json', 'w'), separators=(',', ':'))
    np.save(WORK / 'ivf_labels.npy', lab)
    tot = sum(f.stat().st_size for f in d.iterdir())
    print(f'индекс поиска: окон {len(G)}, групп {C["nlist"]} (от {min(sizes)} до {max(sizes)} окон), всего {tot / 1e6:.1f} МБ')


def qlang(q):
    """Язык запроса — так же, как в браузере (assets/semantic.js): кириллица → ru, иначе en."""
    import re
    return 'ru' if re.search('[а-яёА-ЯЁ]', q) else 'en'


def center_query(qv, lang, meta):
    if not meta.get('center'):
        return qv
    v = qv - np.array(meta['mu']['q_' + lang], dtype=np.float32)
    return v / np.linalg.norm(v)


def search(qv, nprobe, k=20, filt=None):
    """Поиск по файлам индекса так же, как в браузере (для проверки в evaluate.py): лучшие абзацы (gi, близость).
    qv — уже центрированный вектор запроса (center_query)."""
    d = OUT / 'ix'
    meta = json.load(open(d / 'meta.json'))
    cent = np.fromfile(d / 'centroids.bin', dtype='<f4').reshape(meta['nlist'], DIM)
    best = {}
    for c in np.argsort(-(cent @ qv))[:nprobe]:
        b = (d / f'l{c}.bin').read_bytes()
        n = int(np.frombuffer(b, '<u4', 1)[0])
        gi = np.frombuffer(b, '<u4', n, 4)
        sc = np.frombuffer(b, '<f4', n, 4 + 4 * n)
        code = np.frombuffer(b, np.int8, n * DIM, 4 + 8 * n).reshape(n, DIM)
        s = (code.astype(np.float32) @ qv) * sc
        for g, v in zip(gi.tolist(), s.tolist()):
            if (filt is None or filt(g)) and v > best.get(g, -9):
                best[g] = v
    return sorted(best.items(), key=lambda x: -x[1])[:k]


if __name__ == '__main__':
    main()
