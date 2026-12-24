"""Сверка авторских расстояний («12 вёрст от X», «3-я станция, 32 версты от Y») с координатами. python3 geo/dist.py <книги>"""
import json,re,sys,math
def hav(a,b):
    p=math.pi/180; x=math.sin((b[0]-a[0])*p/2)**2+math.cos(a[0]*p)*math.cos(b[0]*p)*math.sin((b[1]-a[1])*p/2)**2; return 12742*math.asin(x**.5)
U={'верс':1.067,'вёрс':1.067,'мил':1.609,'км':1.0,'кило':1.0}
st=lambda s:re.sub(r'[^а-яё]','',s.lower().replace('ё','е'))[:5]
def run(w):
    F=json.load(open(f'/home/claude/pilot/fin/{w}_final.json')); F=F if isinstance(F,list) else F['stops']; out=[]
    U['мил']=7.42 if w.startswith(('castren','ledebour')) else 1.609
    for i,r in enumerate(F):
        if r.get('lat') is None: continue
        t=(r.get('where') or '')+' ; '+(r.get('note') or '')
        for m in re.finditer(r'(\d+(?:,\d+)?)(?:\(\?\))?\s*(?:англ\.\s*|нем\.\s*|географич\w*\s*)?(верс|вёрс|мил|км|кило)\w*\.?\s*((?:[а-яё-]+\s+){0,5}?)(?:от|за|до)\s+([А-ЯЁ][а-яё-]+(?:-[А-ЯЁ][а-яё-]+)?)',t):
            d=float(m[1].replace(',','.'))*U[m[2]]; q=st(m[4]); best=None
            for j in sorted(range(max(0,i-12),min(len(F),i+13)),key=lambda j:abs(j-i)):
                if j!=i and F[j].get('lat') is not None and any(st(x)==q for x in re.findall(r'[А-ЯЁ][а-яё-]+',F[j]['place_ru'])): best=j; break
            if best is None: continue
            g=hav((r['lat'],r['lon']),(F[best]['lat'],F[best]['lon']))
            if g>d*1.25+4 or (d>15 and g<d*.35): out.append((i,r['place_ru'],r['pid'],round(d),round(g),F[best]['place_ru'],r.get('geo','')[:45],m[0][:60]))
    return out
if __name__=='__main__':
    for w in sys.argv[1:]:
        o=run(w); print('==',w,len(o)); [print(*x,sep=' | ') for x in o]
