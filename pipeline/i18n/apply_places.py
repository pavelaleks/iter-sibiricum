"""Вносит английские названия мест (places_en.tsv) и новые подписи интерфейса (ui_en.tsv) в assets/i18n-en.js.
Словарь после ноября 2026 правится напрямую и полнее, чем выдача build.py, поэтому build.py здесь не запускается.
Запуск: python3 pipeline/i18n/apply_places.py [--check]   (--check: только проверить, код 1 при расхождении)"""
import json, pathlib, sys
ROOT = pathlib.Path(__file__).resolve().parents[2]
F = ROOT / 'assets/i18n-en.js'
src = F.read_text(encoding='utf-8')
a, b = src.index('{'), src.rindex('}') + 1
D = json.loads(src[a:b])
N = {}
lines = [l for f in ('places_en.tsv', 'ui_en.tsv') for l in (ROOT / 'pipeline/i18n' / f).read_text(encoding='utf-8').splitlines()]
for line in lines:
    if '\t' not in line: continue   # пустые строки и примечания
    k, v = line.split('\t')
    if N.get(k, v) != v: sys.exit(f'две записи для «{k}»')
    N[k] = v
diff = {k: (D.get(k), v) for k, v in N.items() if D.get(k) != v}
if '--check' in sys.argv:
    print('расхождений:', len(diff)); sys.exit(1 if diff else 0)
D.update(N)
F.write_text(src[:a] + json.dumps(D, ensure_ascii=False, separators=(',', ':')) + src[b:], encoding='utf-8')
print(f'записей: {len(N)}, изменено: {len(diff)}')
