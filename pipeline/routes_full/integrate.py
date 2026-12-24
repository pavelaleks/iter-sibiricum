"""Переносит записи сплошного чтения (<книга>_final.json) в данные сайта.
python3 pipeline/routes_full/integrate.py <папка с *_final.json> <книга> …
Меняет data/review/journeys_review.json, pipeline/data/places_new.csv, pipeline/i18n/places_en.tsv."""
import csv, json, math, pathlib, re, sys, unicodedata, datetime
sys.path.insert(0, str(pathlib.Path(__file__).parent)); from dates import norm as norm_date
ROOT = pathlib.Path(__file__).resolve().parents[2]; SRC = pathlib.Path(sys.argv[1]); BOOKS = sys.argv[2:]
R = ROOT / 'data/review/journeys_review.json'; D = json.loads(R.read_text(encoding='utf-8'))
PL = json.loads((ROOT / 'data/places.json').read_text(encoding='utf-8'))
src = (ROOT / 'assets/i18n-en.js').read_text(encoding='utf-8'); EN = json.loads(src[src.index('{'):src.rindex('}') + 1])
def km(a, b):
    r = math.pi / 180; x = math.sin((b[0]-a[0])*r/2)**2 + math.cos(a[0]*r)*math.cos(b[0]*r)*math.sin((b[1]-a[1])*r/2)**2; return 12742*math.asin(min(1, math.sqrt(x)))
nrm = lambda s: re.sub(r'\s+', ' ', re.sub(r'\(.*?\)', '', s.lower().replace('ё', 'е'))).strip()
slug = lambda s: re.sub(r'[^a-z0-9]+', '_', unicodedata.normalize('NFKD', s.lower()).encode('ascii', 'ignore').decode()).strip('_')[:40] or 'place'
P = ROOT / 'pipeline/data/places_new.csv'; rows = list(csv.DictReader(open(P, encoding='utf-8'))); H = list(rows[0]); byid = {r['place_id']: r for r in rows}
old = {}   # координаты, проверенные раньше
for w, v in D.items():
    for s in v['stops']:
        if s.get('lat') is not None: old.setdefault(nrm(s['name']), []).append((s['lat'], s['lon'], s.get('coord_source'), s.get('ref'), s['place'], s['name']))
tsv = ROOT / 'pipeline/i18n/places_en.tsv'; have = {l.split('\t')[0] for l in tsv.read_text(encoding='utf-8').splitlines()}; add = []
for w in BOOKS:
    L = json.loads((SRC / f'{w}_final.json').read_text(encoding='utf-8')); out = []
    for r in L:
        name = re.sub(r'\s*\((транслитерация|\?)\)', '', r['place_ru']).strip(); name = name[0].upper() + name[1:] if re.match(r'[а-я]{3,}', name) and not re.match(r'(река|оз|озеро|мыс|остров|гора|устье|бухта|залив|ручей|речка|перевал|переправа|деревня|станция|лагерь|пролив|острова|тундра)\b', name) else name
        pos = (r['lat'], r['lon']) if r['lat'] is not None else None; pid = None; cs = ref = None
        if pos:
            for p in PL:
                if nrm(p['name']) == nrm(name) and km(pos, (p['lat'], p['lon'])) < 25: pid = p['id']; break
            for a in old.get(nrm(name), []):
                if km(pos, a[:2]) < 5: cs, ref = a[2], a[3]; pid = pid or a[4]; pos = a[:2]; break
            if cs is None and not pid:
                if r['geo'].startswith('geonames'):
                    g = re.match(r'geonames:(\d+)', r['geo']); cs = 'geonames' if r.get('exact') or r['geo'] == 'geonames' else 'geonames_ctx'; ref = f'geonames:{g.group(1)}' if g else None
                else: cs = 'estimate'
        if not pid:
            base = 'new:' + slug(r['place_en']); pid = base; k = 2
            while pid in byid and pos and byid[pid]['lat'] and km(pos, (float(byid[pid]['lat']), float(byid[pid]['lon']))) > 5: pid = f'{base}_{k}'; k += 1
        if pid.startswith('new:') and pid not in byid and pos:
            byid[pid] = dict(zip(H, [pid, name, w, pos[0], pos[1], cs or 'estimate', ref or '', '', ''])); rows.append(byid[pid])
        s = dict(place=pid, name=name, lat=pos[0] if pos else None, lon=pos[1] if pos else None, pid=r['pid'], quote=r['quote'], journey=r['journey'], decision='visited', ok=True, issues=[],
                 note='; '.join(x for x in (r.get('where'), r.get('note')) if x), kind=r['kind'], date=norm_date(r.get('date')), sure=r['sure'], form=r['place_text'], form_pid=r['name_pid'], new_place=pid.startswith('new:'))
        if cs: s['coord_source'] = cs
        if ref: s['ref'] = ref
        out.append(s)
        if name not in EN and name not in have: have.add(name); add.append(f"{name}\t{re.sub(r' *[(](transliteration|[?])[)]', '', r['place_en'])}")
    v = D[w]; v['stops'] = out; v['method'] = 'full_reading_v1'; v['date'] = datetime.date.today().isoformat(); v['reviewer'] = 'сплошное чтение и независимая сверка (автоматизированные)'
    v.setdefault('history', []).append(dict(status=v['status'], by='full_reading_v1', date=v['date'])); print(w, len(out), sum(s['lat'] is not None for s in out))
R.write_text(json.dumps(D, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
with open(P, 'w', encoding='utf-8', newline='') as f: c = csv.DictWriter(f, H, lineterminator='\n'); c.writeheader(); c.writerows(rows)
with open(tsv, 'a', encoding='utf-8') as f: f.write('\n'.join(add) + ('\n' if add else ''))
print('новых английских названий', len(add))
