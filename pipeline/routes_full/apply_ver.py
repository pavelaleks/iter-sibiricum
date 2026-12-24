"""Вносит правки второй сверки прямо в данные сайта (координаты незатронутых точек не пересчитываются).
python3 apply_ver.py <папка с out/ и ver/> <файл координат.json> <часть> …
Файл координат: {"книга|название": [широта, долгота, id GeoNames или null] | null}. Без него печатает, где нужны координаты."""
import csv,json,re,sys,pathlib,collections,math,pickle
HERE=pathlib.Path(__file__).resolve().parent; ROOT=HERE.parents[1]; sys.path.insert(0,str(HERE)); from dates import norm as nd
SRC=pathlib.Path(sys.argv[1]); GEO=json.loads(pathlib.Path(sys.argv[2]).read_text()) if pathlib.Path(sys.argv[2]).exists() else {}; PARTS=sys.argv[3:]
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
    t['place']=pid; t['new_place']=pid.startswith('new:')
try: IDX=pickle.load(open('/home/claude/pilot/geo/idx.pkl','rb')); sys.path.insert(0,'/home/claude/pilot/geo'); from geo import stem
except Exception: IDX=None
def near(S,i):
    return [(S[j]['lat'],S[j]['lon']) for j in list(range(i-1,-1,-1))[:6]+list(range(i+1,min(len(S),i+7))) if S[j].get('lat') is not None][:12]
def geo(t,S,i,en,modern,why):
    k=f"{w}|{t['name']}"; k2=k+'|'+t['pid']
    if k2 in GEO or k in GEO:
        c=GEO.get(k2,GEO.get(k)); setpos(t,tuple(c[:2]) if c else None,None if not c else 'geonames' if c[2] else 'estimate_manual',f'geonames:{c[2]}' if c and c[2] else None,en); return
    N=near(S,i); q=[a for a in KN.get(nrm(t['name']),[]) if N and min(km(a[:2],n) for n in N)<400]
    if why=='add' and not q:   # имя на сайте только в одном месте
        q=KN.get(nrm(t['name']),[]); q=q if q and all(km(q[0][:2],a[:2])<30 for a in q) else []
    if q and why=='add':
        q.sort(key=lambda a:(a[5]!=w,min([km(a[:2],n) for n in N] or [0]))); a=q[0]; setpos(t,a[:2],a[2],a[3],en); t['place']=a[4]; t['new_place']=a[4].startswith('new:'); far=min([km(a[:2],n) for n in N] or [0]); print('   коорд. с сайта:','!! ДАЛЕКО %d км'%far if far>600 else '',k,a[:2],a[2]); return
    if why=='add': setpos(t,None,None,None,en)
    c=[]
    if IDX and N:
        for x in {stem(y) for y in (t['name'],modern or '',en or '') if y}:
            for j in IDX[1].get(x,())[:3000]:
                g=IDX[0][j]; d=min(km((g[2],g[3]),n) for n in N)
                if d<300: c.append((round(d),g[0],g[1],g[4],round(g[2],3),round(g[3],3)))
    print('   НУЖНЫ КООРД.' if why=='add' else '   ПРОВЕРИТЬ КООРД.',json.dumps(k2,ensure_ascii=False),'сейчас',t.get('lat'),t.get('lon'),t.get('coord_source'),'| соседи',N[:2],'| кандидаты',sorted(set(c))[:5],'|',(t.get('note') or '')[:110])
was={t['place'] for v in D.values() for t in v['stops'] if t.get('lat') is not None}   # места, стоявшие на карте до правки
SKIP=set(GEO.get('!skip',[])); JN=GEO.get('!journey',{})
tot=collections.Counter()
for p in PARTS:
    w=p.rsplit('_',1)[0]; S=D[w]['stops']; L=[json.loads(l) for l in open(SRC/f'out/{p}.jsonl') if l.strip()]; O=[json.loads(l) for l in open(SRC/f'ver/{p}.jsonl') if l.strip()]
    tot['записей']+=len(L)
    M={}; used=set()
    for n,r in enumerate(L,1):
        c=[t for t in S if id(t) not in used and t['pid']==r['pid'] and t['quote']==r['quote'] and nrm(t['name'])==nrm(nice(r['place_ru']))] or [t for t in S if id(t) not in used and t['pid']==r['pid'] and t['quote']==r['quote']]
        if c: M[n]=c[0]; used.add(id(c[0]))
    JM={L[n-1]['journey']:t['journey'] for n,t in M.items()}
    # запись была ненадёжной (low) и не публиковалась, а проверяющий её подтвердил — вносим как новую
    for o in list(O):
        if o['op']=='fix' and o['n'] not in M and o['set'].get('sure') in('medium','high') and L[o['n']-1].get('sure')=='low':
            O.append({'op':'add','after':next((x['after'] for x in O if x['op']=='move' and x['n']==o['n']),o['n']-1),'rec':{**L[o['n']-1],**o['set']}})
            O=[x for x in O if x.get('n')!=o['n']]; print(p,'подтверждено, вносится:',o['set'].get('place_ru') or L[o['n']-1]['place_ru'])
    def upd(t,s,r):
        old=dict(t); r.update(s)
        for a,b in(('kind','kind'),('pid','pid'),('quote','quote'),('sure','sure')):
            if a in s: t[b]=s[a]
        if 'place_text' in s: t['form']=s['place_text']
        if 'name_pid' in s: t['form_pid']=s['name_pid']
        if 'date' in s: t['date']=nd(s['date'])
        if 'note' in s or 'where' in s: t['note']='; '.join(x for x in(r.get('where'),r.get('note')) if x)
        if 'place_ru' in s: t['name']=nice(s['place_ru'])
        if 'place_ru' in s or 'place_en' in s: newen.append((t['name'],r['place_en'],'place_en' in s))
        return any(k in s for k in('place_ru','modern','where')) or f"{w}|{t['name']}" in GEO or f"{w}|{t['name']}|{t['pid']}" in GEO
    chk=[]
    for o in O:
        if o['op']!='add' and o['n'] not in M:
            if o['op']!='reject': tot['нет на сайте']+=1; print(p,o['op'],o['n'],L[o['n']-1]['place_ru'],'— записи нет на сайте')
            continue
        if o['op']=='fix':
            tot['fix']+=1; t=M[o['n']]
            if upd(t,o['set'],L[o['n']-1]): chk.append((t,L[o['n']-1],'fix'))
    for o in O:
        if o['op']=='move' and o['n'] in M:
            a=o['after']
            while a and a not in M: a-=1
            t=M[o['n']]; S[:]=[x for x in S if x is not t]; i=next((i for i,x in enumerate(S) if a and x is M[a]),None)
            if i is None: print(p,'move: нет опоры',o); i=next((i for i,x in enumerate(S) if any(x is y for y in M.values())),0)-1
            S.insert(i+1,t); t['journey']=M[a]['journey'] if a else t['journey']; tot['move']+=1
    last={}
    for o in O:
        if o['op']!='add': continue
        r=o['rec']
        if r.get('sure')=='low': tot['add low']+=1; continue
        if f"{w}|{nice(r['place_ru'])}|{r['pid']}" in SKIP: tot['пропущено вручную']+=1; continue
        a=o['after']; b=a
        while a and a not in M: a-=1
        anc=last.get(b) or (M[a] if a else None); i=next((i for i,x in enumerate(S) if x is anc),None)
        if i is None: i=next((i for i,x in enumerate(S) if any(x is y for y in M.values())),0)-1
        jn=JM.get(r['journey']); 
        if jn is None or (anc and jn!=anc['journey']): print(p,'!! поездка: добавлено',r['place_ru'],r['date'],'journey',r['journey'],'→',jn,'опора',anc and (anc['name'],anc['date'],anc['journey']))
        t=dict(place='',name=nice(r['place_ru']),lat=None,lon=None,pid=r['pid'],quote=r['quote'],journey=jn if jn is not None else 900+r['journey'],decision='visited',ok=True,issues=[],note='; '.join(x for x in(r.get('where'),r.get('note')) if x),kind=r['kind'],date=nd(r.get('date')),sure=r['sure'],form=r['place_text'],form_pid=r['name_pid'],new_place=True)
        S.insert(i+1,t); last[b]=t; tot['add']+=1; newen.append((t['name'],r['place_en'],False)); chk.append((t,r,'add'))
    for t,r,y in chk:
        i=next((i for i,x in enumerate(S) if x is t),None)
        if i is not None: geo(t,S,i,r['place_en'],r.get('modern'),y)
    for o in O:
        if o['op']=='reject' and o['n'] in M:
            t=M[o['n']]; n0=len(S); S[:]=[x for x in S if x is not t]; tot['reject']+=1
    n0=len(S); S[:]=[t for t in S if t.get('sure')!='low']; tot['снято low']+=n0-len(S)
    m=JN.get(w,{})
    for t in S: t['journey']=m.get(str(t['journey']),t['journey'])
    # поездки идут подряд
    if [t['journey'] for t in S]!=sorted(t['journey'] for t in S): S.sort(key=lambda t:t['journey'])
    if any(a['pid']==b['pid'] and nrm(a['name'])==nrm(b['name']) and a['quote']==b['quote'] for a,b in zip(S,S[1:])): print(p,'дубль подряд',[a['name'] for a,b in zip(S,S[1:]) if a['pid']==b['pid'] and nrm(a['name'])==nrm(b['name']) and a['quote']==b['quote']])
    D[w].setdefault('verified_parts',[]).append(p)
for w in {p.rsplit('_',1)[0] for p in PARTS}: D[w]['verified_parts']=sorted(set(D[w]['verified_parts']))
live={t['place'] for v in D.values() for t in v['stops'] if t.get('lat') is not None}
rows=[r for r in rows if r['place_id'] in live or r['place_id'] not in was]
R.write_text(json.dumps(D,ensure_ascii=False,separators=(',',':')))
with open(P,'w',encoding='utf-8',newline='') as f: c=csv.DictWriter(f,H,lineterminator='\n'); c.writeheader(); c.writerows(rows)
T=tsv.read_text().splitlines()
for n,e,force in newen:
    e=re.sub(r' *[(](transliteration|[?])[)]','',e)
    if n in EN and not force or n in EN and EN[n]==e: continue
    if n not in have: have.add(n); T.append(f'{n}\t{e}'); print('   EN+',n,'=',e)
    elif force and any(l.split('\t')[0]==n for l in T): T=[f'{n}\t{e}' if l.split('\t')[0]==n else l for l in T]; print('   EN исправлено',n,'=',e)
    elif force: print('   EN уже есть:',n,'=',EN.get(n),'; предложено',e)
tsv.write_text('\n'.join(T)+'\n'); print(dict(tot))
