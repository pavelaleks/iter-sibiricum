import json,re,sys,glob,collections,math,unicodedata
G='/home/claude/pilot/geo/'
def nz(s):
    s=unicodedata.normalize('NFKD',(s or '').lower().replace('ё','е').replace('й','и')); s=''.join(c for c in s if not unicodedata.combining(c))
    return re.sub(r'[^a-zа-я0-9]+',' ',s).strip()
GEN={'р','река','оз','озеро','о','остров','мыс','гора','перевал','станция','ст','деревня','село','город','завод','рудник','бухта','залив','устье','форт','крепость','станок','слобода','редут','форпост','юрты','river','lake','cape','island','mount','bay','station','village','mouth','of','the','fort','pass','mine','works','стан'}
END=re.compile(r'(ское|ская|скии|ского|скои|ское|ово|ова|ева|ево|ино|ина|ка|ки|ое|ая|ии|ыи|ые|о|а|ы|и|е)$')
def core(s):
    t=[x for x in nz(re.sub(r'\(.*?\)|\?','',s)).split() if x not in GEN]; return ' '.join(t)
def stem(s): 
    k=core(s).replace(' ',''); 
    for _ in range(2):
        n=END.sub('',k)
        if len(n)>=4: k=n
    return k
def load():
    I=collections.defaultdict(list); rows=[]
    for f in glob.glob(G+'??.txt'):
        for l in open(f,encoding='utf-8'):
            c=l.rstrip('\n').split('\t')
            if c[6] not in 'PHTSL': continue
            r=(c[0],c[1],float(c[4]),float(c[5]),c[6],int(c[14] or 0),f[-6:-4]); i=len(rows); rows.append(r)
            for n in {c[1],c[2],*c[3].split(',')}:
                if re.search('[а-яa-z]',n.lower()): 
                    k=stem(n)
                    if len(k)>=3: I[k].append(i)
    return rows,I
def km(a,b):
    r=math.pi/180;x=math.sin((b[0]-a[0])*r/2)**2+math.cos(a[0]*r)*math.cos(b[0]*r)*math.sin((b[1]-a[1])*r/2)**2;return 12742*math.asin(min(1,math.sqrt(x)))
