"""Упоминания мест по абзацам каждой книги для чтения текста вместе с картой.
site/data/geo/<work>.json: {"m": [[номер абзаца, place_id, начало, конец], ...]} — смещения в тексте абзаца из texts/<work>.json."""
import json, pathlib
import pandas as pd
ROOT = pathlib.Path(__file__).resolve().parents[1]
SITE = (ROOT.parent if (ROOT.parent / 'index.html').exists() else ROOT.parent / 'site'); OUT = SITE / 'data' / 'geo'; OUT.mkdir(parents=True, exist_ok=True)
PM = pd.read_csv(ROOT / 'data/place_mentions.csv')
# v0.6: упоминание в склеенном абзаце относится к той части (головной или продолжению), где оно стоит в источнике —
# смещения внутри части, как текст лежит в texts/ (части склеенного абзаца — поле parts в corpus/paragraphs.jsonl)
PARTS = {}
for l in open(ROOT / 'corpus/paragraphs.jsonl', encoding='utf-8'):
    x = json.loads(l)
    if x.get('parts'): PARTS[x['pid']] = x['parts']
def where(pid, a, b):
    pts = PARTS.get(pid)
    if not pts: return int(pid.split('_p')[1]), a, b
    for k, (n0, s0, s1) in enumerate(pts):
        if s0 <= a < s1 or k == len(pts) - 1: return int(n0), a - s0, min(b, s1) - s0
n = 0
for w, d in PM.groupby('work_id'):
    m = sorted([*where(r.pid, int(r.start), int(r.start) + len(r.form))[:1], r.place_id, *where(r.pid, int(r.start), int(r.start) + len(r.form))[1:]] for r in d.itertuples())
    json.dump({'m': m}, open(OUT / f'{w}.json', 'w'), ensure_ascii=False, separators=(',', ':')); n += 1
print(n, 'книг')
