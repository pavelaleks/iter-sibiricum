"""Чтение texts/<книга>.json сайта с учётом склейки абзацев (analysis/02_segment.py + segfix.py).

В texts/ абзацы лежат так, как в источнике: у склеенного абзаца головная часть (t/h/n) и продолжения (тип c,
номер головы в p[6]). Для проверок по тексту (предложения сетей, цитаты, ссылки на авторов) нужен абзац целиком:
merged() возвращает копию списка, где у головного абзаца текст склеен с продолжениями; продолжения остаются
отдельными записями со своим текстом (на их номера ссылаются маршруты и выписки).
"""
import json, pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1] / 'analysis'))
from segfix import join_text  # noqa: E402


def merged(P):
    conts = {}
    for p in P:
        if p[1] == 'c' and len(p) > 6:
            conts.setdefault(p[6], []).append(p[4])
    out = []
    for p in P:
        if p[0] in conts:
            q = list(p); q[4] = join_text([p[4]] + conts[p[0]]); out.append(q)
        else:
            out.append(p)
    return out


def load(site, wid, merge=True):
    f = pathlib.Path(site) / 'texts' / f'{wid}.json'
    if not f.exists():
        return []
    P = json.load(open(f, encoding='utf-8'))['p']
    return merged(P) if merge else P
