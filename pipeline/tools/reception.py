"""Отклики в печати на книги корпуса: pipeline/data/reception.csv → data/reception.json.

Строка CSV — один отклик, текст которого доступен в сети: work, press (ru — русское издание, foreign — зарубежное), journal, date (ГГГГ[-ММ[-ДД]]),
volume, issue, where (том, номер, страницы русского издания), reviewer, kind (review — рецензия или заметка, mention — упоминание в другой статье,
reprint — перепечатка, извлечение, пересказ), about (пусто — книга корпуса, journey — поездка или автор, other — другая книга автора),
url — страница скана с откликом. Поля *_en — для английской версии. Отклики, известные только по указателям, сюда не вносятся.
Номер страницы в ссылке (/page/nN) — порядковый номер в читалке Internet Archive; он не всегда совпадает с номером листа скана.

Запуск из корня сайта: python3 pipeline/tools/reception.py
"""
import csv, json, pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parents[2]
WORKS = {w['id'] for w in json.load(open(ROOT / 'data/works.json', encoding='utf-8'))}
KEY = {'journal': 'j', 'journal_en': 'je', 'date': 'd', 'volume': 'v', 'issue': 'n', 'where': 'w', 'where_en': 'we', 'reviewer': 'r', 'reviewer_en': 're', 'kind': 'k', 'about': 'a', 'url': 'u'}
out, bad, seen = {}, [], set()
for i, x in enumerate(csv.DictReader(open(ROOT / 'pipeline/data/reception.csv', encoding='utf-8')), 2):
    k = tuple(x[c] for c in ('work', 'journal', 'date', 'where'))
    if x['work'] not in WORKS: bad.append((i, 'нет такой книги', x['work']))
    if not re.fullmatch(r'1[789]\d\d(-\d\d(-\d\d)?)?', x['date']): bad.append((i, 'дата', x['date']))
    if x['kind'] not in ('review', 'mention', 'reprint') or x['about'] not in ('', 'journey', 'other'): bad.append((i, 'вид', x['kind'], x['about']))
    if not re.fullmatch(r'https://archive\.org/details/\S+/page/n\d+/mode/1up', x['url']): bad.append((i, 'ссылка', x['url']))
    if k in seen: bad.append((i, 'повтор', k))
    seen.add(k)
    out.setdefault(x['work'], []).append({**({'ru': 1} if x['press'] == 'ru' else {}), **{KEY[c]: v for c, v in x.items() if c in KEY and v}})
if bad:
    sys.exit('\n'.join(map(str, bad)))
for v in out.values():
    v.sort(key=lambda r: (r['d'], r['j']))
with open(ROOT / 'data/reception.json', 'w', encoding='utf-8') as f:
    f.write('{\n' + ',\n'.join(f'{json.dumps(w)}: {json.dumps(out[w], ensure_ascii=False, separators=(",", ":"))}' for w in sorted(out)) + '\n}\n')
print('откликов:', sum(map(len, out.values())), 'книг:', len(out))
