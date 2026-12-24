"""Вносит правки независимой проверки координат: python3 apply_coords.py <папка с p*.jsonl> [книга|n …пропустить].
Строка правки: {"book","n" — номер записи в маршруте до правки,"pid","name","lat","lon","gn","conf","why"}. conf=ask на сайт не идёт."""
import csv,json,re,sys,pathlib,collections,math,hashlib
HERE=pathlib.Path(__file__).resolve().parent; ROOT=HERE.parents[1]; sys.path.insert(0,str(HERE))
SRC=pathlib.Path(sys.argv[1]); SKIP=set(sys.argv[2:])
R=ROOT/'data/review/journeys_review.json'; D=json.loads(R.read_text())
P=ROOT/'pipeline/data/places_new.csv'; rows=list(csv.DictReader(open(P,encoding='utf-8'))); H=list(rows[0]); byid={r['place_id']:r for r in rows}
PL=json.loads((ROOT/'data/places.json').read_text()); tsv=ROOT/'pipeline/i18n/places_en.tsv'
have={l.split('\t')[0] for l in tsv.read_text().splitlines()}; s=(ROOT/'assets/i18n-en.js').read_text(); EN=json.loads(s[s.index('{'):s.rindex('}')+1]); newen=[]
import unicodedata
slug=lambda s: re.sub(r'[^a-z0-9]+','_',unicodedata.normalize('NFKD',s.lower()).encode('ascii','ignore').decode()).strip('_')[:40] or 'place'
nrm=lambda s: re.sub(r'\s+',' ',re.sub(r'\(.*?\)','',s.lower().replace('ё','е'))).strip()
def km(a,b):
    r=math.pi/180; x=math.sin((b[0]-a[0])*r/2)**2+math.cos(a[0]*r)*math.cos(b[0]*r)*math.sin((b[1]-a[1])*r/2)**2; return 12742*math.asin(min(1,math.sqrt(x)))
def nice(n):
    n=re.sub(r'\s*\((транслитерация|\?)\)','',n).strip()
    return n[0].upper()+n[1:] if re.match(r'[а-я]{3,}',n) and not re.match(r'(река|оз|озеро|мыс|остров|гора|устье|бухта|залив|ручей|речка|перевал|переправа|деревня|станция|лагерь|пролив|острова|тундра)\b',n) else n
KN=collections.defaultdict(list)
for w,v in D.items():
    for t in v['stops']:
        if t.get('lat') is not None: KN[nrm(t['name'])].append((t['lat'],t['lon'],t.get('coord_source'),t.get('ref'),t['place'],w))
def setpos(t,pos,cs,ref,en):
    for k in('coord_source','ref'): t.pop(k,None)
    t['lat'],t['lon']=pos if pos else (None,None)
    if cs: t['coord_source']=cs
    if ref: t['ref']=ref
    pid=None
    if pos:
        for p in PL:
            if nrm(p['name'])==nrm(t['name']) and km(pos,(p['lat'],p['lon']))<2: pid=p['id']; break
    if not pid:
        base='new:'+slug(en); pid=base; k=2
        while pid in byid and pos and byid[pid]['lat'] and km(pos,(float(byid[pid]['lat']),float(byid[pid]['lon'])))>2: pid=f'{base}_{k}'; k+=1
        if pid not in byid and pos:
            byid[pid]=dict(zip(H,[pid,t['name'],w,pos[0],pos[1],cs or 'estimate',ref or '','',''])); rows.append(byid[pid])
    if pos and pid in byid and not byid[pid]['lat']: byid[pid]['lat'],byid[pid]['lon']=pos
    t['place']=pid; t['new_place']=pid.startswith('new:')
was={t['place'] for v in D.values() for t in v['stops'] if t.get('lat') is not None}
BASE={w:list(v['stops']) for w,v in D.items()}; tot=collections.Counter(); seen={}
for f in sorted(SRC.glob('p*.jsonl')):
    for l in open(f):
        if not l.strip(): continue
        o=json.loads(l); w=o['book']; k=f"{w}|{o['n']}"; S=BASE[w]
        t=S[o['n']] if o['n']<len(S) else None
        if not t or t['pid']!=o['pid'] or nrm(t['name'])!=nrm(o['name']):
            c=[x for x in S if x['pid']==o['pid'] and nrm(x['name'])==nrm(o['name'])]
            if len(c)!=1: print('НЕ НАЙДЕНО',f.name,l[:160]); tot['не найдено']+=1; continue
            t=c[0]
        if o.get('conf')=='ask': tot['спорных']+=1; continue
        if k in SKIP: tot['пропущено']+=1; continue
        if id(t) in seen and seen[id(t)]!=o['lat']: print("ДВАЖДЫ",k,o["name"]) if f.name<"p9" else None
        seen[id(t)]=o['lat']; old=(t['lat'],t['lon']) if t.get('lat') is not None else None; new=(o['lat'],o['lon']) if o.get('lat') is not None else None
        if not old and not new: continue
        tot['снято' if not new else 'добавлено' if not old else 'исправлено']+=1
        g=o.get('gn'); setpos(t,new,None if not new else 'geonames' if g else 'estimate_manual',f'geonames:{g}' if new and g else None,EN.get(t['name'],t['name']))
live={t['place'] for v in D.values() for t in v['stops'] if t.get('lat') is not None}
rows=[r for r in rows if r['place_id'] in live or r['place_id'] not in was]
R.write_text(json.dumps(D,ensure_ascii=False,separators=(',',':')))
with open(P,'w',encoding='utf-8',newline='') as f: c=csv.DictWriter(f,H,lineterminator='\n'); c.writeheader(); c.writerows(rows)
print(dict(tot))
