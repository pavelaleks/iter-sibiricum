"""Проверка смыслового поиска на проверочных запросах (pipeline/semantic/eval/queries.json).

Сравниваются режимы (по 20 лучших абзацев на запрос):
  lex     — точный поиск: слова и начала слов из поля lex, ранжирование BM25 (так ищет человек, знающий написания);
  site    — смысловой поиск сайта: облегчённая e5 в браузере (вектор запроса из browser_model.py) + индекс IVF;
  e5      — та же e5 (исходная, PyTorch) по всем окнам без IVF — эталон для полноты IVF;
  bge     — bge-m3 по всем окнам (сильнее, но в браузере неприменима).
Запросы на русском (поле ru) — основной сценарий; английские (en) — для сравнения.

Автоматические показатели (без экспертной оценки):
  — полнота IVF: доля абзацев из 20 лучших e5 без IVF, найденных индексом при nprobe = 8 / 16 / 32;
  — языки найденных абзацев (межъязыковой поиск должен находить не только английские тексты);
  — пересечение режимов.
Готовые подборки для сайта — data/semantic/topics.json: по каждому запросу 40 лучших абзацев bge-m3.
Для экспертной оценки — data/review/semantic_eval.json: по каждому запросу объединение первых 10 абзацев трёх режимов
(lex, site, bge) в случайном порядке, без указания режима. Оценки (0 — не о том, 1 — отчасти, 2 — о том) ставятся
в рабочем месте → «Поиск по смыслу» (admin.html#sem); там же считаются P@10 и nDCG@10.
"""
import collections, json, math, random, re, unicodedata

import numpy as np

from common import SITE, WORK, load, paras, units
from search_ix import center_query, search as ivf_search

TOK = re.compile(r"[^\W\d_]+(?:['’][^\W\d_]+)*", re.U)
FOLD = str.maketrans({'ß': 'ss', 'æ': 'ae', 'œ': 'oe', 'ø': 'o', 'ł': 'l', 'đ': 'd', 'ı': 'i', '’': "'"})


def norm(s):
    s = s.lower().translate(FOLD)
    return ''.join(c for c in unicodedata.normalize('NFD', s) if unicodedata.category(c) != 'Mn')


class BM25:
    def __init__(self, docs, k1=1.2, b=0.75):
        self.tf = [collections.Counter(d) for d in docs]
        self.len = np.array([len(d) for d in docs], dtype=np.float32)
        self.avg = self.len.mean()
        self.df = collections.Counter(t for c in self.tf for t in c)
        self.N, self.k1, self.b = len(docs), k1, b
        self.vocab = sorted(self.df)
        self.post = collections.defaultdict(list)
        for i, c in enumerate(self.tf):
            for t in c:
                self.post[t].append(i)

    def expand(self, term):
        if term.endswith('*'):
            p = term[:-1]
            import bisect
            i = bisect.bisect_left(self.vocab, p)
            out = []
            while i < len(self.vocab) and self.vocab[i].startswith(p):
                out.append(self.vocab[i]); i += 1
            return out
        return [term] if term in self.df else []

    def search(self, q, k=20):
        sc = collections.defaultdict(float)
        for raw in q.split():
            for t in self.expand(norm(raw.replace('-', ' ').split()[0]) + ('*' if raw.endswith('*') else '')):
                idf = math.log(1 + (self.N - self.df[t] + .5) / (self.df[t] + .5))
                for i in self.post[t]:
                    f = self.tf[i][t]
                    sc[i] += idf * f * (self.k1 + 1) / (f + self.k1 * (1 - self.b + self.b * self.len[i] / self.avg))
        return sorted(sc.items(), key=lambda x: -x[1])[:k]


def para_top(Uv, G, q, k=20):
    s = Uv @ q
    best = {}
    for i in np.argsort(-s)[:k * 6]:
        g = int(G[i])
        if g not in best:
            best[g] = float(s[i])
    return sorted(best.items(), key=lambda x: -x[1])[:k]


def main():
    from sentence_transformers import SentenceTransformer
    Q = json.load(open(SITE / 'pipeline/semantic/eval/queries.json', encoding='utf-8'))
    P = paras()
    G, T = units()
    gi2i = {g: i for i, g in enumerate(P['gi'])}
    text = collections.defaultdict(str)
    for g, t in zip(G, T):
        text[g] += (' ' if text[g] else '') + t
    lang = {g: P['lang'][i] for g, i in gi2i.items()}
    bm = BM25([[norm(x) for x in TOK.findall(text[g])] for g in P['gi']])
    U5 = load('unit_e5').astype(np.float32)
    Ub = load('unit_bge').astype(np.float32)
    e5 = SentenceTransformer('intfloat/multilingual-e5-small', device='cpu')
    bge = SentenceTransformer('BAAI/bge-m3', device='cpu')
    qb = np.load(WORK / 'query_vec_browser.npy')          # [ru × n, en × n] — облегчённая модель браузера
    n = len(Q)
    meta = json.load(open(SITE / 'data/semantic/ix/meta.json'))
    res = {}
    rec = {8: [], 16: [], 24: [], 32: [], 48: []}
    for qi, q in enumerate(Q):
        r = {'lex': [(P['gi'][i], s) for i, s in bm.search(q['lex'])]}
        for L, off in (('ru', 0), ('en', n)):
            v5 = e5.encode(['query: ' + q[L]], normalize_embeddings=True)[0]
            vb = bge.encode([q[L]], normalize_embeddings=True)[0]
            r[f'e5_{L}'] = para_top(U5, G, v5)
            r[f'bge_{L}'] = para_top(Ub, G, vb)
            qc = center_query(qb[qi + off], L, meta)
            r[f'site_{L}'] = ivf_search(qc, meta['nprobe'])
            if L == 'ru':
                ref = {g for g, _ in ivf_search(qc, meta['nlist'])}          # все группы — точный поиск по индексу
                for npb in rec:
                    got = {g for g, _ in ivf_search(qc, npb)}
                    rec[npb].append(len(ref & got) / len(ref))
        res[q['id']] = {k: [[int(g), round(float(s), 4)] for g, s in v] for k, v in r.items()}
    json.dump(res, open(WORK / 'eval_results.json', 'w'))
    # готовые подборки: 40 лучших абзацев bge-m3 по каждому проверочному запросу (без служебных абзацев)
    junk = {g for g, j in zip(P['gi'], np.load(WORK / 'junk.npy')) if j}
    topics = []
    for q in Q:
        vb = bge.encode([q['ru']], normalize_embeddings=True)[0]
        top = [(g, s) for g, s in para_top(Ub, G, vb, k=80) if g not in junk][:40]
        topics.append({'id': q['id'], 'ru': q['ru'], 'en': q['en'], 'lex': ' OR '.join(q['lex'].split()), 'g': [int(g) for g, _ in top], 's': [int(round(s * 1000)) for _, s in top]})
    with open(SITE / 'data/semantic/topics.json', 'w', encoding='utf-8') as f:
        json.dump({'v': 1, 'model': 'BAAI/bge-m3', 'topics': topics}, f, ensure_ascii=False, separators=(',', ':'))
    # показатели
    def langs(key):
        c = collections.Counter(lang[g] for q in res.values() for g, _ in q[key][:20])
        t = sum(c.values()) or 1
        return {l: round(v / t, 3) for l, v in c.most_common()}
    def overlap(a, b, k=10):
        return round(float(np.mean([len({g for g, _ in q[a][:k]} & {g for g, _ in q[b][:k]}) / k for q in res.values()])), 3)
    corpus_lang = collections.Counter(P['lang'])
    tot = sum(corpus_lang.values())
    rep = {'queries': n, 'ivf_recall@20': {k: round(float(np.mean(v)), 3) for k, v in rec.items()}, 'nprobe_default': meta['nprobe'],
           'langs': {k: langs(k) for k in ('lex', 'site_ru', 'e5_ru', 'bge_ru', 'site_en', 'e5_en', 'bge_en')},
           'corpus_langs': {l: round(v / tot, 3) for l, v in corpus_lang.most_common()},
           'overlap@10': {'site_ru~bge_ru': overlap('site_ru', 'bge_ru'), 'e5_ru~bge_ru': overlap('e5_ru', 'bge_ru'), 'site_ru~lex': overlap('site_ru', 'lex'), 'bge_ru~lex': overlap('bge_ru', 'lex'),
                          'site_ru~site_en': overlap('site_ru', 'site_en'), 'bge_ru~bge_en': overlap('bge_ru', 'bge_en')}}
    json.dump(rep, open(WORK / 'eval_report.json', 'w'), indent=1)
    # пул для слепой экспертной оценки
    rnd = random.Random(20261210)
    pool = []
    for q in Q:
        items = []
        for k in ('lex', 'site_ru', 'bge_ru'):
            for g, _ in res[q['id']][k][:10]:
                if g not in items:
                    items.append(g)
        rnd.shuffle(items)
        pool.append({'id': q['id'], 'ru': q['ru'], 'en': q['en'], 'items': items,
                     'runs': {k: [g for g, _ in res[q['id']][k][:10]] for k in ('lex', 'site_ru', 'bge_ru')}})
    out = SITE / 'data/review/semantic_eval.json'
    json.dump({'v': 1, 'scale': {'0': 'не о том', '1': 'отчасти', '2': 'о том'}, 'queries': pool}, open(out, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print('проверка:', json.dumps(rep, ensure_ascii=False))


if __name__ == '__main__':
    main()
