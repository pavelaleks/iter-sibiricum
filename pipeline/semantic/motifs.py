"""Карта мотивов корпуса: тематические группы абзацев по векторам bge-m3 и их расположение на плоскости.

1. Векторы абзацев, из которых вычтено среднее по языку текста (иначе группы складываются по языкам, а не по темам),
   сжимаются методом главных компонент (config.motifs.pca) и делятся на k групп методом k-средних.
2. Плоская карта — UMAP по тем же сжатым векторам (близкие по смыслу абзацы оказываются рядом).
3. Ключевые слова группы — c-TF-IDF (слова, частые в группе и редкие в остальных), отдельно для языков.
4. Распределения: по периодам, странам авторов, языкам, книгам, «о Сибири»; для народов (data/evidence/g) —
   на какие мотивы приходятся абзацы о народе, всего и по периодам.

Названия групп даёт человек: pipeline/semantic/motif_labels.json ({номер: {ru, en, kw: [ключевые слова на момент
названия]}}). Если состав группы при пересчёте сильно изменился (мало общих ключевых слов), название
не переносится и группа помечается «требует названия» — см. отчёт.

Выход: data/semantic/motifs.json и data/semantic/map.bin (на абзац: gi uint32, x uint16, y uint16, группа uint8,
книга uint8 — номер в списке motifs.json → books; little-endian, 10 байт).
"""
import collections, json, re

import numpy as np

from common import OUT, SITE, WORK, center_by, conf, dump, load, match_labels, paras, subset, units, works

TOK = re.compile(r"[^\W\d_]{3,}", re.U)
LANGS_KW = ('en', 'fr', 'de')


def ctfidf(docs_by_c, k, min_df=5, top=14):
    """c-TF-IDF (как в BERTopic): tf слова в группе × log(1 + средний размер группы / частота слова во всех группах)."""
    df = collections.Counter()
    tf = [collections.Counter() for _ in range(k)]
    for c, toks in docs_by_c:
        tf[c].update(toks)
        df.update(set(toks))
    keep = {t for t, n in df.items() if n >= min_df}
    tot = collections.Counter()
    for c in range(k):
        for t, n in tf[c].items():
            if t in keep:
                tot[t] += n
    A = sum(tot.values()) / k if k else 1
    out = []
    for c in range(k):
        s = sum(tf[c].values()) or 1
        sc = {t: (n / s) * np.log(1 + A / tot[t]) for t, n in tf[c].items() if t in keep}
        out.append([t for t, _ in sorted(sc.items(), key=lambda x: -x[1])[:top]])
    return out


def main():
    C = conf()['motifs']
    P0 = paras()
    keep = ~np.load(WORK / 'junk.npy')          # без указателей, таблиц и мусора распознавания
    P = subset(P0, keep)
    W = {w['id']: w for w in works()}
    order = [w['id'] for w in works()]
    n = len(P['gi'])
    X = load(f'para_{C["model"]}').astype(np.float32)[keep]
    Xc = center_by(X, P['lang']) if C['center_lang'] else X
    from sklearn.cluster import KMeans
    from sklearn.decomposition import PCA
    Z = PCA(n_components=C['pca'], random_state=C['seed']).fit_transform(Xc)
    Z /= np.linalg.norm(Z, axis=1, keepdims=True)
    words = np.array(P['words'])
    fit = words >= C['min_words']           # центры групп — по абзацам не короче min_words слов, назначение — всем
    km = KMeans(n_clusters=C['k'], n_init=6, random_state=C['seed']).fit(Z[fit])
    lab = km.predict(Z)
    # нумерация групп — по убыванию размера (стабильнее между пересчётами)
    sizes = np.bincount(lab, minlength=C['k'])
    rank = np.argsort(-sizes)
    remap = np.empty_like(rank)
    remap[rank] = np.arange(C['k'])
    lab = remap[lab]
    cent = km.cluster_centers_[rank]
    import umap
    emb = umap.UMAP(n_neighbors=30, min_dist=0.08, metric='cosine', random_state=C['seed'], low_memory=True).fit_transform(Z)
    lo, hi = emb.min(0), emb.max(0)
    q = np.round((emb - lo) / (hi - lo) * 65535).astype(np.uint16)
    # тексты абзацев для ключевых слов и примеров
    G, T = units()
    gi2i = {g: i for i, g in enumerate(P['gi'])}
    text = [''] * n
    for g, t in zip(G, T):
        i = gi2i.get(g)
        if i is not None:
            text[i] = (text[i] + ' ' + t) if text[i] else t
    toks = [[x.lower() for x in TOK.findall(t)] for t in text]
    # служебные слова: 250 слов с наибольшей документной частотой в каждом языке (артикли, предлоги, местоимения…)
    stop = set()
    for l in set(P['lang']):
        df = collections.Counter(w for i in range(n) if P['lang'][i] == l for w in set(toks[i]))
        stop.update(w for w, _ in df.most_common(250))
    toks = [[w for w in T_ if w not in stop] for T_ in toks]
    kw_all = ctfidf([(lab[i], toks[i]) for i in range(n)], C['k'])
    kw_lang = {l: ctfidf([(lab[i], toks[i]) for i in range(n) if P['lang'][i] == l], C['k'], min_df=3, top=8) for l in LANGS_KW}
    # примеры: ближайшие к центру абзацы, по возможности на разных языках
    sim = (Z * cent[lab]).sum(1)
    ex = []
    for c in range(C['k']):
        idx = np.nonzero((lab == c) & (words >= 40))[0]
        idx = idx[np.argsort(-sim[idx])]
        pick, per_lang = [], collections.Counter()
        for i in idx:
            l = P['lang'][i]
            if per_lang[l] >= (3 if l == 'en' else 2) or P['w'][i] in {P['w'][j] for j in pick}:
                continue
            pick.append(int(i)); per_lang[l] += 1
            if len(pick) >= 8:
                break
        ex.append([int(P['gi'][i]) for i in pick])
    # распределения
    def cnt(f):
        D = [collections.Counter() for _ in range(C['k'])]
        for i in range(n):
            D[lab[i]][f(i)] += 1
        return D
    per = cnt(lambda i: W[P['w'][i]]['period'])
    nat = cnt(lambda i: W[P['w'][i]]['nat'])
    lng = cnt(lambda i: P['lang'][i])
    bk = cnt(lambda i: P['w'][i])
    sib = [int(((lab == c) & (np.array(P['sib']) == 1)).sum()) for c in range(C['k'])]
    totals = {'per': collections.Counter(W[w]['period'] for w in P['w']), 'nat': collections.Counter(W[w]['nat'] for w in P['w']),
              'lang': collections.Counter(P['lang']), 'n': n}
    # народы: абзацы с упоминанием (data/evidence/g/<id>.json; номер абзаца — головной части)
    key = {(w, int(p)): i for i, (w, p) in enumerate(zip(P['w'], P['pid']))}
    groups = json.load(open(SITE / 'data/groups.json', encoding='utf-8'))
    peoples = {}
    for g in groups:
        f = SITE / f'data/evidence/g/{g["id"]}.json'
        if not f.exists():
            continue
        rows = json.load(open(f, encoding='utf-8'))['r']
        idx = sorted({key[(r[0], int(r[1]))] for r in rows if (r[0], int(r[1])) in key})
        if len(idx) < 40:
            continue
        byp = collections.defaultdict(lambda: [0] * C['k'])
        tot = [0] * C['k']
        for i in idx:
            tot[lab[i]] += 1
            byp[W[P['w'][i]]['period']][lab[i]] += 1
        peoples[g['id']] = {'n': len(idx), 'c': tot, 'per': dict(byp)}
    # названия групп: по совпадению ключевых слов с теми, что были при названии (номера групп при пересчёте меняются)
    lf = SITE / 'pipeline/semantic/motif_labels.json'
    L = json.load(open(lf, encoding='utf-8')) if lf.exists() else {}
    LB = match_labels([kw_all[c] for c in range(C['k'])], L)
    clusters, need = [], [c for c in range(C['k']) if LB[c] is None]
    for c in range(C['k']):
        lb = LB[c] or {}
        clusters.append({'id': c, 'n': int(sizes[rank[c]]), 'ru': lb.get('ru', ''), 'en': lb.get('en', ''), 'note': lb.get('note', ''), 'note_en': lb.get('note_en', ''),
                         'kw': kw_all[c], 'kwl': {l: kw_lang[l][c] for l in LANGS_KW}, 'ex': ex[c],
                         'per': dict(per[c]), 'nat': dict(nat[c]), 'lang': dict(lng[c]), 'sib': sib[c],
                         'books': dict(bk[c].most_common()), 'xy': [int(v) for v in np.median(q[lab == c], axis=0)]})
    bidx = {w: i for i, w in enumerate(order)}
    rec = np.zeros(n, dtype=[('gi', '<u4'), ('x', '<u2'), ('y', '<u2'), ('c', 'u1'), ('b', 'u1')])
    rec['gi'] = P['gi']; rec['x'] = q[:, 0]; rec['y'] = q[:, 1]; rec['c'] = lab; rec['b'] = [bidx[w] for w in P['w']]
    OUT.mkdir(parents=True, exist_ok=True)
    rec.tofile(OUT / 'map.bin')
    dump(OUT / 'motifs.json', {'v': 1, 'model': 'BAAI/bge-m3', 'k': C['k'], 'n': n, 'books': order, 'clusters': clusters,
                               'totals': {k: dict(v) if isinstance(v, collections.Counter) else v for k, v in totals.items()}, 'peoples': peoples})
    rep = {'k': C['k'], 'sizes': sizes[rank].tolist(), 'need_labels': need, 'peoples': len(peoples),
           'lang_purity_mean': round(float(np.mean([max(c['lang'].values()) / c['n'] for c in clusters])), 3)}
    json.dump(rep, open(WORK / 'motifs_report.json', 'w'))
    print('мотивы:', rep)


if __name__ == '__main__':
    main()
