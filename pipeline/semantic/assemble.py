"""Сборка векторов частей (work/vec/<model>-<i>.npy) в векторы окон и абзацев.

Выход: work/unit_<model>.npy (окна), work/para_<model>.npy (абзацы: среднее окон, нормировано), порядок абзацев —
как в work/paras.json. Проверяет, что части покрывают все окна без пропусков и повторов.
"""
import json, sys

import numpy as np

from common import WORK, junk_mask, norm_rows, paras, save, units


def main():
    G, T = units()
    P = paras()
    n = len(G)
    pos = {gi: i for i, gi in enumerate(P['gi'])}
    idx = np.array([pos[g] for g in G])
    J = junk_mask(P, G, T)
    np.save(WORK / 'junk.npy', J)
    print(f'служебных и испорченных абзацев (указатели, таблицы, мусор распознавания): {int(J.sum())}')
    for key in ('e5', 'bge'):
        parts = sorted(WORK.glob(f'vec/{key}-*.json'), key=lambda f: json.load(open(f))['lo'])
        parts = [f for f in parts if not f.stem.endswith('bench')]
        if not parts:
            print(f'{key}: частей нет, пропускаю'); continue
        V, cov = None, 0
        for f in parts:
            info = json.load(open(f))
            X = np.load(f.with_suffix('.npy')).astype(np.float32)
            if V is None:
                V = np.zeros((n, X.shape[1]), dtype=np.float32)
            if info['lo'] != cov:
                sys.exit(f'{key}: разрыв или повтор окон перед {f.name} ({cov} ≠ {info["lo"]})')
            V[info['lo']:info['hi']] = X
            cov = info['hi']
        if cov != n:
            sys.exit(f'{key}: покрыто {cov} окон из {n}')
        save(f'unit_{key}', V.astype(np.float16))
        S = np.zeros((len(P['gi']), V.shape[1]), dtype=np.float32)
        np.add.at(S, idx, V)
        save(f'para_{key}', norm_rows(S).astype(np.float16))
        bad = int((np.abs(np.linalg.norm(V, axis=1) - 1) > 0.02).sum())
        print(f'{key}: окон {n}, абзацев {len(P["gi"])}, размерность {V.shape[1]}; ненормированных векторов {bad}')


if __name__ == '__main__':
    main()
