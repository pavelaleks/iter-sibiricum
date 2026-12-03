"""Обучаемый фильтр релевантности (наивный Байес, без внешних библиотек и без LLM).

Обучающие данные — pipeline/literature/labels.jsonl: работы, просмотренные вручную
(y=1 — по теме раздела, y=0 — нет). DOI из exclude.txt тоже считаются отрицательными.
Признаки: основы слов (первые 7 букв) и пары соседних основ из названия и начала аннотации,
слова названия учитываются дважды. Проверка с исключением по одному на 270 работах (03.12.2026):
правила + фильтр при пороге 0,5 — точность 0,78, полнота 0,78 (одни правила — точность 0,61).
"""
import json
import math
import re
from pathlib import Path

HERE = Path(__file__).parent
LABELS = HERE / "labels.jsonl"


def features(title, abstract):
    t = (title or "").lower().replace("ё", "е")
    a = (abstract or "")[:1200].lower().replace("ё", "е")

    def w(s):
        ws = [x[:7] for x in re.findall(r"[^\W\d_]{3,}", s)]
        return ws + [p + "_" + q for p, q in zip(ws, ws[1:])]
    wt = w(t)
    return set(["T:" + x for x in wt] + wt + w(a))


class NB:
    def __init__(self):
        self.c = [{}, {}]
        self.docs = [0, 0]

    def fit(self, rows):
        for x, y in rows:
            self.docs[y] += 1
            for f in x:
                self.c[y][f] = self.c[y].get(f, 0) + 1
        self.vocab = set(self.c[0]) | set(self.c[1])
        return self

    def prob(self, x):
        if not all(self.docs):
            return 1.0
        s = [math.log(self.docs[k] / sum(self.docs)) for k in (0, 1)]
        for f in x:
            if f in self.vocab:
                for k in (0, 1):
                    s[k] += math.log((self.c[k].get(f, 0) + 1) / (self.docs[k] + 2))
        m = max(s)
        e = [math.exp(v - m) for v in s]
        return e[1] / sum(e)


def load(extra_negative=()):
    rows, seen = [], set()
    if LABELS.exists():
        for ln in LABELS.read_text("utf-8").splitlines():
            if ln.strip():
                r = json.loads(ln)
                y = 0 if r["doi"] in extra_negative else r["y"]
                rows.append((features(r["title"], r.get("abs", "")), y))
                seen.add(r["doi"])
    return NB().fit(rows), seen
