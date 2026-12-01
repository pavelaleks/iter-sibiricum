"""Свидетельства конкорданса (data/evidence/g|p/<id>.json) с учётом разметки абзацев из reader_data.py.

Абзац, разорванный границей страницы, — один абзац: строки с номером продолжения (data/books/<id>.json → join)
переносятся на номер головной части, повторы сливаются (народы/места в том же абзаце объединяются, «о Сибири» —
если хоть одна часть о Сибири). Служебные строки (aux: оглавления, предметные указатели, колонтитулы) удаляются.
Повторный запуск ничего не меняет. ВНИМАНИЕ: перенос необратим — если правила склейки в reader_data.py
изменились, сначала пересоздайте исходные строки (analysis/10d_evidence.py или `git checkout <коммит до склейки> -- data/evidence`). Запуск из корня сайта после reader_data.py: python3 pipeline/tools/evidence_joins.py
"""
import json, pathlib

SITE = pathlib.Path(__file__).resolve().parents[2]


def main():
    BK = {}
    for f in (SITE / 'data/books').glob('*.json'):
        d = json.load(open(f, encoding='utf-8'))
        BK[f.stem] = ({int(k): int(v) for k, v in d.get('join', {}).items()}, {int(x) for x in d.get('aux', [])})
    moved = dropped = merged = 0
    for f in sorted((SITE / 'data/evidence').glob('*/*.json')):
        d = json.load(open(f, encoding='utf-8'))
        out, seen = [], {}
        for r in d['r']:
            w, pid = r[0], int(r[1])
            join, aux = BK.get(w, ({}, set()))
            if pid in join:
                pid = join[pid]; r = [w, pid] + list(r[2:]); moved += 1
            if pid in aux:
                dropped += 1
                continue
            k = (w, pid)
            if k in seen:
                R = seen[k]; merged += 1
                R[2] = 1 if (R[2] or r[2]) else 0
                R[5] = sorted(set(R[5]) | set(r[5]))
                continue
            r = list(r); seen[k] = r; out.append(r)
        d['r'] = out
        json.dump(d, open(f, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print(f'свидетельства: перенесено на головной абзац {moved}, слито повторов {merged}, служебных строк удалено {dropped}')


if __name__ == '__main__':
    main()
