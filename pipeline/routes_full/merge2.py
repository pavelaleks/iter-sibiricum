"""Склейка частей: python3 merge2.py <книги…>. Правки сверки (ver/), стыки частей, ручной порядок (EDIT)."""
import json,os,sys,glob,collections,re
nm=lambda r:re.sub(r'\s*\(.*?\)','',r['place_ru'].lower().replace('ё','е')).strip()
def part(p):
    L=[json.loads(l) for l in open(f'out/{p}.jsonl') if l.strip()]; O=[]
    if os.path.exists(f'ver/{p}.jsonl'): O=[json.loads(l) for l in open(f'ver/{p}.jsonl') if l.strip()]
    D=dict(enumerate(L,1)); order=list(D); C=collections.Counter(o['op'] for o in O)
    for o in O:
        if o['op']=='fix': D[o['n']].update(o['set']); D[o['n']]['fixed']=o.get('why','')
    for o in O:
        if o['op']=='move': order.remove(o['n']); order.insert(order.index(o['after'])+1 if o['after'] else 0,o['n'])
    A=collections.defaultdict(list)
    for o in O:
        if o['op']=='add': o['rec']['added']=o.get('why',''); A[o['after']].append(o['rec'])
    rej={o['n'] for o in O if o['op']=='reject'}; res=list(A[0])
    for k in order:
        if k not in rej: D[k]['src']=f'{p}#{k}'; res.append(D[k])
        res+=A[k]
    return res,C
def ujf(P):
    a,b=P; s=lambda r:int(r.get('src','#0').split('#')[1]); g=lambda L,x,y:cut(L,x,y)
    def cut(L,x,y):   # записи от номера x до y вместе с добавленными после них
        o=[];on=x==1
        for r in L:
            if 'src' in r: on=x<=s(r)<=y
            if on:o.append(r)
        return o
    a37=[r for r in cut(a,38,38)]; return cut(a,1,30)+cut(b,1,13)+cut(a,31,36)+cut(b,14,17)+a37+cut(b,18,999)
def cas(P):
    P[2]=[r for r in P[2] if not re.search(r'#[1-8]$',r.get('src',''))]; return sum(P,[])
def vay(P):
    P[1]=[r for r in P[1] if not re.search(r'#1[1-6]$',r.get('src',''))]; return sum(P,[])   # общий обзор плаваний без дат и порядка
n_=lambda r:int(r['src'].split('#')[1]) if 'src' in r else -1
def rose(P):
    mv=[r for r in P[1] if n_(r) in (57,59)]; P[1]=[r for r in P[1] if n_(r) not in (57,58,59)]; o=[]
    for r in P[2]:
        o.append(r)
        if n_(r)==55: o+=mv
    P[2]=o; return sum(P,[])
def jj(*M):   # перенумерация поездок по частям
    def f(P):
        for L,m in zip(P,M):
            for r in L: r['journey']=m.get(r['journey'],r['journey'])
        R=sum(P,[]); return sorted(R,key=lambda r:r['journey'])
    return f
def key(r):
    m=re.findall(r'\d{4}-\d\d-\d\d',r['date'] or ''); return m[0] if m else None
def rad(P):   # дневник части 1 — основа поездок 1860 и 1861; из частей 2–4 добавляются только датированные места, которых в ней нет
    R=list(P[0]); drop=[]
    for r in P[1]+P[2]+P[3]:
        J=[x for x in R if x['journey']==r['journey']]
        if any(nm(x)==nm(r) for x in J): continue
        if J:
            k=key(r)
            if not k: drop.append(r['place_ru']); continue
            i=max([-1]+[i for i,x in enumerate(R) if x['journey']==r['journey'] and key(x) and key(x)<=k])
            R.insert(i+1,r)
        else: R.append(r)
    print('  радлов: без даты, не перенесены',drop); 
    for r in R: r['journey']=1 if r['journey']==11 else r['journey']+1   # поездка 1859 года первая
    return sorted(R,key=lambda r:r['journey'])
def nie(P):
    P[0]=[r for r in P[0] if n_(r)==2]; a=[r for r in P[1] if n_(r)==1]; b=[r for r in P[1] if n_(r)>1]; return a+P[0]+b
def lan(P):
    P[2]=[r for r in P[2] if not (54<=n_(r)<=57)]; tam=[r for r in part('lansdell1883_3')[0] if n_(r)==57]; P[2]=[r for r in P[2] if n_(r)!=58]
    o=[]
    for r in P[3]:
        o.append(r)
        if r['place_ru'].startswith('Софийск') and tam: o+=tam; tam=[]
    P[3]=o; return sum(P,[])
def mul(P):
    for r in P[1]: r['journey']=2
    return sum(P,[])
def atk(P):
    for r in P[0]:
        if 59<=n_(r)<=87:   # Южный Урал: по тексту скорее лето 1853 года, отдельная поездка
            r['journey']=6; r['date']='' if (r['date'] or '').startswith('1847') else r['date']
    return jj({},{},{1:3,2:4,3:5})(P)
def sim(P):   # две части — тематические главы об одной поездке
    a={n_(r):r for r in P[0]}; b={n_(r):r for r in P[1]}
    o=[a[i] for i in range(1,12)]+[b[2]]+[a[i] for i in range(12,23)]+[b[4]]+[a[i] for i in range(25,30)]+[b[i] for i in range(5,13)]+[a[32],a[33],a[34],b[13],b[14],a[35],b[15]]+[a[i] for i in (37,38,39)]+[b[16],a[40],a[41],b[17]]+[a[i] for i in range(43,51)]
    return o
def bou(P):   # вылазка из Екатеринбурга рассказана задним числом
    x=[r for r in P[1] if n_(r)<=4]; P[1]=[r for r in P[1] if n_(r)>4]; o=[]
    for r in P[0]:
        o.append(r)
        if n_(r)==9: o+=x
    return o+P[1]+P[2]
def rng_(L,*ab):   # записи с номерами из промежутков (a,b) вместе с добавленными после них
    o=[]
    for a,b in ab:
        on=False
        for r in L:
            if 'src' in r: on=a<=n_(r)<=b
            if on: o.append(r)
    return o
def ler(P):
    a,b,c=P; return a+rng_(c,(1,15))+rng_(b,(3,12))+rng_(c,(16,99))
def col(P):
    a,b=P; return rng_(a,(1,9))+rng_(b,(2,2))+rng_(a,(11,11))+rng_(b,(3,5))+rng_(a,(14,18))+rng_(b,(9,14))+rng_(a,(19,19))+rng_(b,(16,20))+rng_(a,(20,20))
def rei(P): return rng_(P[0],(1,24))+rng_(P[1],(13,99))
def ger(P):
    a,b=P; return rng_(a,(1,8))+rng_(b,(1,4))+rng_(a,(9,9))+rng_(b,(5,5))+rng_(a,(10,11))+rng_(b,(6,6))+rng_(a,(12,12))+rng_(b,(8,99))+rng_(a,(15,15))
def ros(P):   # часть 1 тематическая: подробный путь от Новониколаевска в части 2
    a,b=P; return rng_(a,(1,15),(18,18))+rng_(b,(1,24))+rng_(a,(23,23))+rng_(b,(25,93))+rng_(a,(16,17))+rng_(b,(94,99))
def har(P):   # Сеул 1908 года — отдельная ранняя поездка; часть 2 по времени раньше части 1
    a,b,c=P
    for r in a+b+c: r['journey']=2
    s=rng_(c,(1,1)); s[0]['journey']=1; return s+rng_(c,(2,2))+b+a
def dre(P):
    a,b=P; R=rng_(a,(1,27))+rng_(b,(1,9))+rng_(a,(31,33))+rng_(b,(10,99)); R=[r for r in R if r['journey']!=2]
    for r in R: r['journey']={1:1,3:2,4:3}[r['journey']]
    return R
def per(P):
    a,b=P; return rng_(a,(1,19))+rng_(b,(1,28))+rng_(a,(21,21))+rng_(b,(29,999))
def car(P):
    P[1]=[r for r in P[1] if n_(r)!=1]; return sum(P,[])
def oss(P):   # Цаган-Лук рассказан задним числом: дорога на юг, к Тибету
    a,b=P; return rng_(a,(1,34))+rng_(b,(1,1))+rng_(a,(35,999))+rng_(b,(2,999))
def lan2(P):   # Броды названы в главе о евреях Бухары: место на обратном пути, между Одессой и Лондоном
    br=[r for r in P[3] if r['place_ru'].startswith('Броды')]; P[3]=[r for r in P[3] if r not in br]; L=P[5]
    i=next(i for i,r in enumerate(L) if r['place_ru'].startswith('Лондон')); P[5]=L[:i]+br+L[i:]; return sum(P,[])
EDIT=dict(lansdell1885=lan2,ossendowski1922=oss,grondijs1922=jj({},{1:2,2:3},{},{}),bergman1927=jj({},{1:2}),harrison1910=har,drei1925=dre,perryayscough1914=per,carruthers1914=car,leroybeaulieu1900=ler,colquhoun1900=col,reid1899=rei,gerrare1903=ger,rosenberg1904=ros,norman1902=jj({},{}),bordeaux1904=jj({},{}),legras1899=jj({},{}),simpson1898=sim,boulangier1891=bou,gowing1889=jj({1:2,2:1},{1:2}),radloff1893=rad,niemojowski1883=nie,lansdell1883=lan,muller1882=mul,rose1837=rose,atkinson1858=atk,atkinson1860=jj({},{1:1},{1:4,2:5,3:6}),ujfalvy1879=ujf,castren1856=cas,vaydevaya1906=vay)
def seam(R):
    out=[]
    for r in R:
        if out and nm(out[-1])==nm(r) and out[-1]['journey']==r['journey'] and out[-1].get('src','').split('#')[0]!=r.get('src','').split('#')[0]:
            q=out[-1]; a=[x for x in (q['date'],r['date']) if x]
            if q['kind']!='stay' and r['kind']=='stay': r={**r,'date':r['date'] or q['date']}; out[-1]=r; q=r
            if len(a)==2 and '≈' not in a[0]+a[1]:
                D=sorted(set(re.findall(r'\d{4}(?:-\d\d){0,2}',' '.join(a)))); D=[x for x in D if not any(y!=x and y.startswith(x) for y in D)] or D
                q['date']=(D[0] if len(D)==1 else D[0]+' – '+D[-1])+(' (ст. ст.)' if 'ст. ст.' in a[0]+a[1] else '')
            q['note']=(q.get('note') or '')+' [стык частей]'; continue
        out.append(r)
    return out
if __name__=='__main__':
    for w in sys.argv[1:]:
        ps=sorted((os.path.basename(f)[:-6] for f in glob.glob(f'out/{w}_[0-9]*.jsonl')),key=lambda p:int(p.rsplit('_',1)[1])); X=[part(p) for p in ps]
        R=EDIT.get(w,lambda P:sum(P,[]))([x[0] for x in X]); n=len(R); R=seam(R); C=sum((x[1] for x in X),collections.Counter())
        open(f'fin/{w}.jsonl','w').write('\n'.join(json.dumps(r,ensure_ascii=False) for r in R)+'\n'); print(w,'записей',len(R),'стыков',n-len(R),dict(collections.Counter(r['kind'] for r in R)),dict(C))
