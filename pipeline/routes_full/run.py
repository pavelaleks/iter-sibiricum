import sys,json,pickle,glob,re,collections; sys.path.insert(0,'.'); import geo
from geo import km,stem,core
rows,I=pickle.load(open('idx.pkl','rb')); S='/home/claude/iter-sibiricum/'
# известные координаты сайта
KN=collections.defaultdict(list)
d=json.load(open(S+'data/review/journeys_review.json'))
for w,v in d.items():
    for s in v['stops']:
        if s['lat'] is not None: KN[stem(s['name'])].append((s['lat'],s['lon'],'site',s['name'],w,s.get('coord_source') or ''))
for p in json.load(open(S+'data/places.json')): KN[stem(p['name'])].append((p['lat'],p['lon'],'site',p['name'],'',p['coord']))
US={'niedieck1909','meakin1901','gsimpson1847','hooper1853','kittlitz1858','tilley1861','lansdell1883','tytgat1901','scarfoglio1909'}
FAR={'BR','ZA','UY','AR','PF','ID','PH','GU','FM','SH','IQ','TH','TW','LK','CL','CV','ES','PT'}; FARB={'asselin1911','cipolla1919','pistor1905','ronaldshay1904','tilley1861','tronson1859','whittingham1856','kittlitz1858','gsimpson1847','hooper1853','tytgat1901','guillemard1889','cotteau1885'}
POP={'P':0,'H':1,'T':1,'S':2,'L':2}
def cands(w,r):
    C={}
    ks=[]
    for x,t in ((r['place_ru'],0),(re.split('[,;(]',r.get('modern') or '')[0],0),(r['place_en'],1)):
        for y in re.split(r'[;/,]| или ',x or ''):
            k=stem(y)
            if len(k)>=3 and (k,t) not in ks: ks.append((k,t))
    for k,t in ks:
        for (la,lo,_,n,w2,cs) in KN.get(k,()): 
            pen=-220 if w2==w else (-60 if not cs.startswith('estim') else 8)
            C[(round(la,3),round(lo,3))]=min(C.get((round(la,3),round(lo,3)),(1e9,)),(pen,'site:'+n+('|'+cs if cs else ''),la,lo))
        for i in I.get(k,())[:4000]:
            g=rows[i]
            if w=='scarfoglio1909' and g[6]=='CA': continue
            if w!='scarfoglio1909' and g[6]=='US' and g[2]<51 and g[5]<100000 and not (w in('gsimpson1847','tilley1861') and g[2]<23 and g[3]<-150): continue
            if w not in US and g[6] in('US','CA'): continue
            if g[6] in FAR and w not in FARB: continue
            if '(historical)' in g[1]: continue
            nm=r['place_ru'].lower(); water=bool(re.match(r'(р\.|река|оз|озеро)',nm)); 
            pen=10+t*15
            if g[4]=='P': pen+= (60 if water else 0) - min(30,(len(str(g[5]))-1)*6 if g[5] else 0)
            if g[4]=='P' and g[5]>=50000 and core(g[1]).replace(' ','') and any(stem(x)==k for x in (r['place_ru'],r['place_en'])) : pen-=110
            elif g[4]=='P': pass
            elif g[4]=='H': pen+= 0 if water else 45
            else: pen+=35
            key=(round(g[2],3),round(g[3],3)); v=(pen,f'geonames:{g[0]}|{g[1]}|{g[4]}',g[2],g[3])
            if key not in C or v<C[key]: C[key]=v
    return sorted(C.values())[:1500]
RIV=re.compile(r'(^|[ ,(])(р\.|река|переправ|перевоз|брод)|^(Бия|Иркут|Селенга|Катунь|Бухтарма|Чулым|Ингода|Исеть|Тавда|Белая|Чусовая|Пышма|Северная Сосьва|Чепца|Онон|Аргунь|Шилка|Коргон|Чарыш|Обь|Иртыш|Кама|Волга|Лена|Енисей|Ангара|Томь|Кан|Алдан|Амга|Анга|Омь|Кута|Тобол|Тура|Чарыш|Талица|Уба|Ока)(,| \(|$)',re.I)
AREA=re.compile(r'(^|[ ,(])(долина|аул|кочевья|юрта|чум|стойбище|перевал|степь|степи|море|хребет|пролив|губа|лиман|пустыня|архипелаг|острова|истоки|водораздел|полуостров|протока|граница|берег)([ ,)]|$)|Уральск(ие|ий) (горы|хребет|перевал)|через Урал|^Урал$|^Ямал|^(озеро )?Байкал( \((?!стан)|$)|Онежское озеро|Курляндия|Жмудь|Каттегат|Темз|лагерь|^земля ',re.I)
def solve(w,R,ban):
    CC=[[] if any(r['place_ru'].startswith(b) for b in ban) or AREA.search(r['place_ru']) or (RIV.search(r['place_ru']) and not re.match('усть',r['place_ru'].lower())) else cands(w,r) for r in R]; SK={'high':230,'medium':190,'low':150}
    # DP: выбрать кандидата или пропуск; цена = расстояние между соседними выбранными *a + штраф
    import numpy as np
    prev=[(0,None,None,None)]  # (cost,lat,lon,back)
    states=[(0.0,None,-1,None)]; hist=[]
    # состояние: последний выбранный кандидат
    live=[dict(c=0.0,p=None,back=None,pick=None)]
    for i,(r,C) in enumerate(zip(R,CC)):
        new=[]
        # пропуск
        for s in live: new.append(dict(c=s['c']+SK.get(r['sure'],200),p=s['p'],back=s,pick=None))
        if C:
            LP=[s for s in live]; P=np.array([[s['p'][0],s['p'][1]] if s['p'] else [np.nan,np.nan] for s in LP]); cost=np.array([s['c'] for s in LP])
            la=np.radians(P[:,0]);lo=np.radians(P[:,1])
            for c in C:
                a=np.radians(c[2]);b=np.radians(c[3]); x=np.sin((la-a)/2)**2+np.cos(la)*np.cos(a)*np.sin((lo-b)/2)**2; D=np.nan_to_num(12742*np.arcsin(np.sqrt(np.clip(x,0,1))),nan=0)
                T=cost+np.minimum(D,150)+np.maximum(D-150,0)*.12+c[0]; j=int(T.argmin()); new.append(dict(c=float(T[j]),p=(c[2],c[3]),back=LP[j],pick=c))
        new.sort(key=lambda s:s['c']); seen=set(); live=[]
        for s in new:
            if s['p'] in seen: continue
            seen.add(s['p']); live.append(s)
            if len(live)>=250: break
    s=min(live,key=lambda s:s['c']); out=[]
    while s['back'] is not None: out.append(s['pick']); s=s['back']
    return out[::-1],CC
EXTRA=json.load(open('extra_ban.json')) if __import__('os').path.exists('extra_ban.json') else {}
if __name__=='__main__':
    for w in sys.argv[1:]:
        R=[json.loads(l) for l in open(f'../fin/{w}.jsonl')]
        BAN={'hill1854':['Невьянск (','Наплавной мост'],'ledebour1829':[],'cochrane1829':['Гульбен'],'niedieck1909':['Медвежье','Онгар','Клерк'],'seebohm1882':['Ермак','Васильев']}
        pk,CC=solve(w,R,BAN.get(w,[])+EXTRA.get(w,[])); last=None; n=0
        for r,p,C in zip(R,pk,CC):
            r['lat'],r['lon'],r['geo']=(round(p[2],5),round(p[3],5),p[1]) if p else (None,None,'')
            r['ncand']=len(C); r['exact']=False
            if p and p[1].startswith('geonames:'):
                names={core(x) for x in (r['place_ru'],re.split('[,;(]',r.get('modern') or '')[0],r['place_en']) if x}
                i=int(p[1].split(':')[1].split('|')[0]); near=[c for c in C if c[1].startswith('geonames') and '|P' in c[1] and km((c[2],c[3]),(p[2],p[3]))<150 and c[1]!=p[1]]
                r['exact']=(core(p[1].split('|')[1]) in names or any(stem(x)==stem(p[1].split('|')[1]) for x in (r['place_en'],))) and '|P' in p[1] and not near
        json.dump(R,open(f'../fin/{w}_geo.json','w'),ensure_ascii=False,indent=0)
        print(w,len(R),'с координатами',sum(r['lat'] is not None for r in R),'без',sum(r['lat'] is None for r in R))
