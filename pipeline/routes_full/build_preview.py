import json,collections,html
S='/home/claude/iter-sibiricum/'; OLD=json.load(open(S+'data/review/journeys_review.json')); W={w['id']:w for w in json.load(open(S+'data/works.json'))}
DROP={'ledebour1829':['Белая','Перевал через Урал','Гробовская','Большой Коксун','Чечулиха'],'cochrane1829':['Осокина','Липовское','Валдайские горы','Бурятская деревня в 60','Табалах','Байкал','Лаптево','Красноярка'],'hill1854':['Байкал'],'niedieck1909':['архипелаг'],'seebohm1882':['граница Европы']}
FIX={'Лондон':(51.5085,-0.1257),'Нью-Йорк':(40.7143,-74.006),'Вашингтон':(38.8951,-77.0364),'Сиэтл':(47.6062,-122.3321),'Ванкувер':(49.2497,-123.1193),'Сан-Франциско':(37.7749,-122.4194),'залив Креста':(65.8,-178.5)}
HF={'Амгинская станция':(62.05,134.06667)}
out={};st={}
for w in ['cochrane1829','hill1854','ledebour1829','seebohm1882','niedieck1909']:
    R=json.load(open(f'fin/{w}_geo.json'))
    for r in R:
        if r['place_ru'] in FIX: r['lat'],r['lon']=FIX[r['place_ru']]; r['geo']='geonames'
        elif w=='hill1854' and r['place_ru'] in HF: r['lat'],r['lon']=HF[r['place_ru']]; r['geo']='geonames:2027780'
        elif any(r['place_ru'].startswith(x) for x in DROP[w]): r['lat']=r['lon']=None; r['geo']=''
    json.dump(R,open(f'fin/{w}_final.json','w'),ensure_ascii=False,indent=0)
    old=[s for s in OLD[w]['stops']]
    st[w]=dict(old=len(old),new=len(R),pts=sum(r['lat'] is not None for r in R),uniq=len({r['place_ru'] for r in R}),**collections.Counter(r['kind'] for r in R))
    out[w]=dict(label=W[w]['label'],old=[[s['name'],s['lat'],s['lon']] for s in old],new=[[r['place_ru'],r['lat'],r['lon'],{'stay':2,'stop':1,'passed':0}[r['kind']],r['pid'],r['quote'],r['place_text'],r['date'],r['sure'],r.get('where') or '',r.get('note') or ''] for r in R])
    print(w,st[w])
print({k:sum(v.get(k,0) for v in st.values()) for k in ['old','new','pts','stay','stop','passed']})
b=json.load(open(S+'pipeline/data/og_basemap.json'))
def rnd(x): return [rnd(y) for y in x] if isinstance(x,list) else round(x,2) if isinstance(x,float) else x
print(str(b['land'][0])[:120]); print(str(b['rivers'][0])[:120])
json.dump(dict(books=out,stats=st,base=rnd(b)),open('fin/data.json','w'),ensure_ascii=False,separators=(',',':'))
