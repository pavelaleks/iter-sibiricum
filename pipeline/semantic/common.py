"""Общие функции смыслового слоя: загрузка окон, абзацев, векторов и метаданных книг."""
import gzip, json, pathlib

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
