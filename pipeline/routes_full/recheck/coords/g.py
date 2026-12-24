# g.py name "Имя" [lat lon [км]] — поиск в GeoNames по имени (рус./лат.), ближайшие первыми; g.py near lat lon [км] — что рядом; g.py km lat1 lon1 lat2 lon2; g.py t книга абзац [±n] — текст книги; g.py find книга "слово" — где встречается
import sys,sqlite3,json,glob,re,math
sys.path.insert(0,'/home/claude/pilot/geo'); from geo import stem,km
a=sys.argv[1:]; c=a[0]
d=sqlite3.connect('file:/home/claude/pilot/coord/gn.db?mode=ro',uri=True)
def P(w):
    L=[]
    for f in glob.glob(f'/home/claude/iter-sibiricum/data/search/t/{w}-[0-9]*.json'): L+=[(str(x[0]).zfill(5),x[2]) for x in json.load(open(f))]
    return sorted(L)
if c=='name':
    p=(float(a[2]),float(a[3])) if len(a)>3 else None; R=float(a[4]) if len(a)>4 else 600; k=stem(a[1]); r=[]
    for x in d.execute('select id,name,lat,lon,cls,pop,cc from g where i in (select i from n where k=? or (length(?)>4 and k>=? and k<?))',(k,k,k,k+'\uffff')):
        q=km(p,(x[2],x[3])) if p else None
        if p is None or q<=R: r.append((q if p else -x[5],x))
    for q,x in sorted(r)[:25]: print(x[0],x[1],x[2],x[3],'тип',x[4],'нас.',x[5],x[6],f'{q:.0f} км' if p else '')
    if not r: print('нет')
elif c=='near':
    p=(float(a[1]),float(a[2])); R=float(a[3]) if len(a)>3 else 15; dl=R/111; dn=dl/max(.05,math.cos(math.radians(p[0])))
    r=sorted((km(p,(x[2],x[3])),x) for x in d.execute('select id,name,lat,lon,cls,pop,cc from g where lat between ? and ? and lon between ? and ?',(p[0]-dl,p[0]+dl,p[1]-dn,p[1]+dn)))
    for q,x in r[:40]: print(f'{q:.1f} км',x[0],x[1],x[2],x[3],'тип',x[4],'нас.',x[5])
elif c=='km': print(round(km((float(a[1]),float(a[2])),(float(a[3]),float(a[4]))),1),'км')
elif c=='t':
    L=P(a[1]); n=int(a[3]) if len(a)>3 else 1; ids=[x[0] for x in L]
    for q in a[2].split(','):
        i=next((i for i,x in enumerate(ids) if x>=q.zfill(5)),None)
        for x in L[max(0,i-n):i+n+1]: print(f'[{x[0]}] {x[1][:1800]}')
        print('---')
elif c=='find':
    for x in P(a[1]):
        for m in list(re.finditer(re.escape(a[2]),x[1],re.I))[:2]: print(f'[{x[0]}] …{x[1][max(0,m.start()-120):m.end()+120]}…')
