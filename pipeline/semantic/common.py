"""Общие функции смыслового слоя: загрузка окон, абзацев, векторов и метаданных книг."""
import gzip, json, pathlib, re

import numpy as np

SITE = pathlib.Path(__file__).resolve().parents[2]
WORK = SITE / 'pipeline/semantic/work'
OUT = SITE / 'data/semantic'
CONF = SITE / 'pipeline/semantic/config.json'


def conf():
    return json.load(open(CONF, encoding='utf-8'))


def units():
    """(номер абзаца gi для каждого окна, тексты окон)."""
    G, T = [], []
    with gzip.open(WORK / 'units.jsonl.gz', 'rt', encoding='utf-8') as f:
        for line in f:
            u, gi, t = json.loads(line)
            G.append(gi); T.append(t)
    return np.array(G, dtype=np.int64), T


def paras():
    return json.load(open(WORK / 'paras.json', encoding='utf-8'))


def works():
    W = json.load(open(SITE / 'data/works.json', encoding='utf-8'))
    W.sort(key=lambda w: (w['year'], w['id']))
    return W


def search_meta():
    return json.load(open(SITE / 'data/search/meta.json', encoding='utf-8'))


def norm_rows(X):
    X = np.asarray(X, dtype=np.float32)
    n = np.linalg.norm(X, axis=1, keepdims=True)
    n[n == 0] = 1
    return X / n


def load(name):
    return np.load(WORK / f'{name}.npy')


def save(name, X):
    np.save(WORK / f'{name}.npy', X)


def center_by(X, labels):
    """Вычитание среднего вектора каждой группы (языка) и нормировка: ослабляет «языковой» сигнал в многоязычных векторах."""
    X = np.array(X, dtype=np.float32, copy=True)
    labels = np.asarray(labels)
    for l in np.unique(labels):
        m = labels == l
        X[m] -= X[m].mean(axis=0)
    return norm_rows(X)


def dump(path, obj):
    path = pathlib.Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(obj, f, ensure_ascii=False, separators=(',', ':'))


def book_ranges(P):
    """Отрезки [начало, конец) в массиве абзацев для каждой книги (абзацы книги идут подряд)."""
    R, w0, s = {}, None, 0
    for i, w in enumerate(P['w']):
        if w != w0:
            if w0 is not None:
                R[w0] = (s, i)
            w0, s = w, i
    if w0 is not None:
        R[w0] = (s, len(P['w']))
    return R


WORDLIKE = re.compile(r"^[(\[«\"“'‘]*[^\W\d_]{2,}(?:[-'’][^\W\d_]+)*[.,;:!?)\]»\"”'’]*$")
JUNK_SHARE = 0.6
PAGENUM = re.compile(r"^\d{1,4}(?:[-–]\d{1,4})?[,;.:)]?$")
PAGENUM_SHARE = 0.15


def junk_mask(P, G, T):
    """Служебные и испорченные абзацы: меньше JUNK_SHARE «слов» (буквенных токенов от 2 знаков) — таблицы, мусор
    распознавания; больше PAGENUM_SHARE номеров страниц («388;», «26-57,») — указатели, библиография, списки опечаток.
    Они не входят в соседей, карту мотивов, кандидаты в заимствования и индекс поиска."""
    import collections
    tok = collections.Counter(); good = collections.Counter(); pn = collections.Counter()
    for g, t in zip(G, T):
        for x in t.split():
            tok[int(g)] += 1
            if WORDLIKE.match(x):
                good[int(g)] += 1
            elif PAGENUM.match(x):
                pn[int(g)] += 1
    return np.array([good[g] / max(1, tok[g]) < JUNK_SHARE or pn[g] / max(1, tok[g]) > PAGENUM_SHARE for g in P['gi']])


def subset(P, mask):
    return {k: [v for v, m in zip(L, mask) if m] for k, L in P.items()}


def match_labels(kws, L, need=3):
    """Названия мотивов по ключевым словам: каждой группе — запись motif_labels.json с наибольшим числом общих слов
    среди 10 первых (не меньше need); одна запись — не больше чем одной группе."""
    pairs = sorted(((len(set(k[:10]) & set(lb.get('kw', [])[:10])), c, key) for c, k in enumerate(kws) for key, lb in L.items()), reverse=True)
    out, used = [None] * len(kws), set()
    for ov, c, key in pairs:
        if ov < need or out[c] is not None or key in used:
            continue
        out[c] = L[key]; used.add(key)
    return out


def query_sentences():
    """Фразы на русском и английском для среднего вектора запроса этого языка (поиск с вычитанием языкового среднего):
    русские предложения из документации репозитория (*.md) и английские строки перевода сайта (assets/i18n-en.js)."""
    import glob
    ru = set()
    for f in sorted(glob.glob(str(SITE / '**/*.md'), recursive=True)):
        if '/semantic/eval/' in f:
            continue
        t = open(f, encoding='utf-8', errors='ignore').read()
        t = re.sub(r'`[^`]*`|\[[^\]]*\]\([^)]*\)|https?://\S+', '', t)
        for x in re.split(r'(?<=[.!?])\s+|\n+', t):
            x = x.strip(' -*#|>')
            if 40 <= len(x) <= 300 and len(re.findall('[а-яёА-ЯЁ]', x)) > 0.6 * len(re.findall(r'[^\W\d_]', x)):
                ru.add(x)
    js = open(SITE / 'assets/i18n-en.js', encoding='utf-8').read()
    D = json.loads(js[js.index('{'):js.rindex('}') + 1])
    en = {v for v in D.values() if isinstance(v, str) and 40 <= len(v) <= 300 and not re.search('[а-яё]', v)}
    return {'ru': sorted(ru), 'en': sorted(en)}
