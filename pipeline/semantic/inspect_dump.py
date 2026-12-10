"""Обзор результатов для чтения человеком: pipeline/semantic/eval/inspect.md (соседи, мотивы, заимствования, поиск)."""
import collections, json

import numpy as np

from common import OUT, SITE, WORK, paras, units, works


def main():
    P = paras()
    W = {w['id']: w for w in works()}
    G, T = units()
    text = collections.defaultdict(str)
    for g, t in zip(G, T):
        text[int(g)] += (' ' if text[int(g)] else '') + t
    gi2i = {g: i for i, g in enumerate(P['gi'])}
    def lab(g):
        i = gi2i[g]
        return f'{W[P["w"][i]]["label"]} [{P["lang"][i]}] ¶{P["pid"][i]}'
    def snip(g, n=260):
        t = text[g]
        return (t[:n] + '…') if len(t) > n else t
    L = ['# Обзор смыслового слоя (для проверки)', '']
    # поиск
    if (WORK / 'eval_results.json').exists():
        R = json.load(open(WORK / 'eval_results.json'))
        Q = {q['id']: q for q in json.load(open(SITE / 'pipeline/semantic/eval/queries.json', encoding='utf-8'))}
        L += ['## Поиск: первые 5 абзацев', '']
        for qid, r in R.items():
            L += [f'### {Q[qid]["ru"]}', '']
            for key in ('site_ru', 'e5_ru', 'bge_ru', 'lex'):
                L.append(f'**{key}**')
                for g, s in r[key][:5]:
                    L.append(f'- {s:.3f} {lab(g)}: {snip(g, 200)}')
                L.append('')
    # мотивы
    M = json.load(open(OUT / 'motifs.json', encoding='utf-8'))
    L += ['## Мотивы', '']
    for c in M['clusters']:
        L += [f'### {c["id"]}. {c["ru"] or "(без названия)"} — {c["n"]} абз.; о Сибири {c["sib"]}', '',
              'Ключевые: ' + ', '.join(c['kw']), '', 'По языкам: ' + '; '.join(f'{l}: {", ".join(v)}' for l, v in c['kwl'].items()), '',
              'Языки: ' + ', '.join(f'{k} {v}' for k, v in sorted(c['lang'].items(), key=lambda x: -x[1])), '',
              'Периоды: ' + ', '.join(f'{k} {v}' for k, v in sorted(c['per'].items())), '']
        for g in c['ex'][:5]:
            L.append(f'- {lab(g)}: {snip(g, 220)}')
        L.append('')
    # соседи: примеры для случайных абзацев о Сибири
    idx = np.load(WORK / 'nn_idx.npy'); raw = np.load(WORK / 'nn_raw.npy'); junk = np.load(WORK / 'junk.npy')
    rnd = np.random.default_rng(3)
    cand = [i for i in range(len(P['gi'])) if P['sib'][i] and P['words'][i] >= 60 and not junk[i]]
    L += ['## Соседи (12 случайных абзацев о Сибири)', '']
    for i in rnd.choice(cand, 12, replace=False):
        g = P['gi'][i]
        L += [f'### {lab(g)}', '', snip(g, 400), '']
        for j, c in zip(idx[i][:5], raw[i][:5]):
            L.append(f'- {c:.3f} {lab(P["gi"][j])}: {snip(P["gi"][j], 220)}')
        L.append('')
    # заимствования
    RC = json.load(open(OUT / 'reuse_candidates.json', encoding='utf-8'))
    key = {(w, p): g for g, w, p in zip(P['gi'], P['w'], P['pid'])}
    L += ['## Кандидаты в заимствования: межъязыковые (первые 25)', '']
    for r in [r for r in RC if r['xl']][:25] + [None] + [r for r in RC if not r['xl'] and r['ov'] < 0.2][:25]:
        if r is None:
            L += ['', '## Кандидаты на одном языке, без дословных совпадений (первые 25)', '']; continue
        L += [f'- **{r["c"] / 1000:.3f}** {lab(key[(r["b"], r["bp"])])} ← {lab(key[(r["s"], r["sp"])])} (5-граммы {r["ov"]})',
              f'  - B: {snip(key[(r["b"], r["bp"])], 300)}', f'  - S: {snip(key[(r["s"], r["sp"])], 300)}']
    (SITE / 'pipeline/semantic/eval/inspect.md').write_text('\n'.join(L) + '\n', encoding='utf-8')
    print('обзор записан')


if __name__ == '__main__':
    main()
