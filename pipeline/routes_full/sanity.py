"""python3 sanity.py site|fin <книги…>: крупный город с тем же именем, а точка далеко; одно имя – разные точки"""
import json,re,sys,collections,pickle; sys.path.insert(0,'/home/claude/pilot/geo'); from geo import km,stem
rows,I=pickle.load(open('/home/claude/pilot/geo/idx.pkl','rb')); J=json.load(open('/home/claude/iter-sibiricum/data/review/journeys_review.json'))
if sys.argv[1]=='site': D={w:[(s['name'],s['pid'],s['lat'],s['lon']) for s in v['stops'] if s['lat']] for w,v in J.items()}
else: D={w:[(s['place_ru'],s['pid'],s['lat'],s['lon']) for s in json.load(open(f'/home/claude/pilot/fin/{w}_final.json')) if s['lat']] for w in sys.argv[2:]}
SITE=collections.defaultdict(list)
for w,v in J.items():
    for s in v['stops']:
        if s['lat']: SITE[re.sub(r'\s*\(.*','',s['name'])].append((s['lat'],s['lon']))
seen=set()
for w,L in D.items():
    for n,pid,la,lo in L:
        b=re.sub(r'\s*\(.*','',n); g=[rows[i] for i in I.get(stem(b),()) if rows[i][4]=='P' and rows[i][5]>=100000]
        if g and min(km((la,lo),(r[2],r[3])) for r in g)>30 and (n,la) not in seen: seen.add((n,la)); print('ГОРОД',w,pid,n,round(la,2),round(lo,2),'|',max(g,key=lambda r:r[5])[1:4])
        S=SITE.get(b,()); 
        if S and min(km((la,lo),x) for x in S)>40 and (b,la) not in seen: seen.add((b,la)); print('ТЁЗКА',w,pid,n,round(la,2),round(lo,2),'| на сайте',[(round(x[0],2),round(x[1],2)) for x in sorted(set(S))[:3]])
