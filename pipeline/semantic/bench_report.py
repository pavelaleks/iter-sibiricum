"""Отчёт о замере скорости моделей (RUN.stage = "bench"): pipeline/semantic/BENCH.md."""
import json, pathlib
W = pathlib.Path(__file__).resolve().parent
man = json.load(open(W / 'work/manifest.json'))
R = json.load(open(W / 'RUN'))
L = ['# Замер скорости векторизации', '', f'Окон в корпусе: {man["units"]}; абзацев: {man["paras"]}.', '',
     '| модель | окон в замере | загрузка, с | окон/с | полный расчёт на одном раннере, ч | частей | ч на часть |', '|---|---|---|---|---|---|---|']
for k in ('e5', 'bge'):
    f = W / f'work/vec/{k}-bench.json'
    if not f.exists():
        L.append(f'| {k} | — | — | — | — | — | — |'); continue
    i = json.load(open(f))
    # в замере первые окна корпуса; средняя длина окна по корпусу близка к ней
    tot = man['units'] / i['per_s'] / 3600
    s = R[f'{k}_shards']
    L.append(f'| {i["model"]} | {i["n"]} | {i["load_s"]} | {i["per_s"]} | {tot:.1f} | {s} | {tot / s:.2f} |')
(W / 'BENCH.md').write_text('\n'.join(L) + '\n', encoding='utf-8')
print('\n'.join(L))
