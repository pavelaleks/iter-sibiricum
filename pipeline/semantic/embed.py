"""Векторы окон корпуса одной моделью, по частям (для параллельного расчёта в GitHub Actions).

  python3 pipeline/semantic/embed.py --model e5  --shard 0 --of 4
  python3 pipeline/semantic/embed.py --model bge --shard 7 --of 24
  python3 pipeline/semantic/embed.py --model bge --bench 300      # только замер скорости

Модели (MODELS ниже):
  e5  — intfloat/multilingual-e5-small, 384 измерения. Та же модель (в ONNX) считает вектор запроса в браузере,
        поэтому на ней построен смысловой поиск на сайте. Окнам корпуса приписывается префикс «passage: », запросу — «query: ».
  bge — BAAI/bge-m3, 1024 измерения, сильнее в межъязыковом сравнении, но слишком тяжела для браузера. На ней —
        готовые «похожие фрагменты», карта мотивов и поиск пересказанных заимствований (всё считается заранее).

Часть — непрерывный отрезок окон [shard·N/of, (shard+1)·N/of). Выход: pipeline/semantic/work/vec/<model>-<shard>.npy
(float16, векторы нормированы) и <model>-<shard>.json (отрезок, модель, время).
"""
import argparse, gzip, json, os, pathlib, time

import numpy as np

SITE = pathlib.Path(__file__).resolve().parents[2]
WORK = SITE / 'pipeline/semantic/work'
MODELS = {
    'e5': {'name': 'intfloat/multilingual-e5-small', 'prefix': 'passage: ', 'dim': 384, 'batch': 64},
    'bge': {'name': 'BAAI/bge-m3', 'prefix': '', 'dim': 1024, 'batch': 16},
}
MAX_TOKENS = 512


def load_units():
    U = []
    with gzip.open(WORK / 'units.jsonl.gz', 'rt', encoding='utf-8') as f:
        for line in f:
            U.append(json.loads(line)[2])
    return U


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--model', choices=MODELS, required=True)
    ap.add_argument('--shard', type=int, default=0)
    ap.add_argument('--of', type=int, default=1)
    ap.add_argument('--bench', type=int, default=0)
    a = ap.parse_args()
    import torch
    from sentence_transformers import SentenceTransformer
    torch.set_num_threads(os.cpu_count() or 2)
    M = MODELS[a.model]
    U = load_units()
    n = len(U)
    lo, hi = (0, a.bench) if a.bench else (a.shard * n // a.of, (a.shard + 1) * n // a.of)
    T = [M['prefix'] + t for t in U[lo:hi]]
    t0 = time.time()
    model = SentenceTransformer(M['name'], device='cpu')
    model.max_seq_length = MAX_TOKENS
    t1 = time.time()
    # окна сортируются по длине: в пакете меньше заполнения, расчёт быстрее
    order = sorted(range(len(T)), key=lambda i: len(T[i]))
    V = np.zeros((len(T), M['dim']), dtype=np.float32)
    B = M['batch'] * 8
    with torch.inference_mode():
        for k in range(0, len(order), B):
            idx = order[k:k + B]
            V[idx] = model.encode([T[i] for i in idx], batch_size=M['batch'], normalize_embeddings=True, convert_to_numpy=True, show_progress_bar=False)
            if (k // B) % 10 == 0:
                el = time.time() - t1
                print(f'{a.model} {a.shard}/{a.of}: {k + len(idx)}/{len(T)} за {el:.0f} с ({(k + len(idx)) / max(el, 1e-6):.1f} окон/с)', flush=True)
    t2 = time.time()
    info = {'model': M['name'], 'key': a.model, 'lo': lo, 'hi': hi, 'n': len(T), 'load_s': round(t1 - t0, 1), 'encode_s': round(t2 - t1, 1),
            'per_s': round(len(T) / max(t2 - t1, 1e-6), 2), 'threads': torch.get_num_threads(), 'cpu': os.cpu_count()}
    print(json.dumps(info, ensure_ascii=False))
    out = WORK / 'vec'
    out.mkdir(parents=True, exist_ok=True)
    tag = f'{a.model}-bench' if a.bench else f'{a.model}-{a.shard}'
    np.save(out / f'{tag}.npy', V.astype(np.float16))
    json.dump(info, open(out / f'{tag}.json', 'w'), ensure_ascii=False)


if __name__ == '__main__':
    main()
