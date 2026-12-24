"""Повторное распознавание книги М. де Уйфальви-Бурдон (ujfalvybourdon1880) по сканам BnF.

Распознанный текст Internet Archive для этой книги плох (постоянно путаются t и l), поэтому страницы распознаны заново:
  1) ocr — каждая страница в двух масштабах, Tesseract 5, модель fra (best_int; npm @tesseract.js-data/fra);
  2) build — лучший вариант страницы, колонтитулы, подписи к гравюрам, склейка абзацев, словарная правка
     (t/l, надстрочные знаки): слово меняется, только если его нет в словаре, а исправленное есть.
Результат: pipeline/data/ocr/ujfalvybourdon1880.txt.gz, его берёт analysis/01_clean.py вместо файла IA.
Запуск в папке с jp2.zip, td/ (модель) и frw/ (npm an-array-of-french-words): python3 ocr_ujfalvybourdon.py ocr | build
"""
import sys
import zipfile,io,subprocess,os,sys
from PIL import Image; from multiprocessing import Pool
Image.MAX_IMAGE_PIXELS=None; os.environ['OMP_THREAD_LIMIT']='1'
N=sorted(x for x in zipfile.ZipFile('jp2.zip').namelist() if x.endswith('.jp2'))
def f(i):
    if os.path.exists(f'txt/{i:04d}_50.txt'): return
    im=Image.open(io.BytesIO(zipfile.ZipFile('jp2.zip').read(N[i]))); im.draft if 0 else None; im=im.convert('L'); w=im.width
    for s,W in ((35,1500),(50,2130)):
        r=im.resize((W,int(im.height*W/w)),Image.LANCZOS); b=io.BytesIO(); r.save(b,'PNG',dpi=(300,300))
        t=subprocess.run(['tesseract','-','-','--tessdata-dir','td','-l','fra_4.0.0_best_int','--psm','3'],input=b.getvalue(),capture_output=True).stdout.decode(); open(f'txt/{i:04d}_{s}.txt','w').write(t)
if len(sys.argv)>1 and sys.argv[1]=='ocr':
    Pool(2).map(f,range(len(N)),chunksize=1); sys.exit()
import re,glob,collections,json,csv,gzip
T='/home/claude/iter-sibiricum/texts/'
fr=[r['work_id'] for r in csv.DictReader(open('/home/claude/iter-sibiricum/pipeline/data/corpus_plan.csv')) if r['text_lang']=='fr']
C=collections.Counter(); D=collections.defaultdict(set)
for w in fr:
    try: P=json.load(open(T+w+'.json'))['p']
    except FileNotFoundError: continue
    for p in P:
        for x in re.findall(r"[^\W\d_]+",p[4]): C[x.lower()]+=1; D[x.lower()].add(w)
LEX={x for x,n in C.items() if n>=8 and len(D[x])>=3}
FRW=set(json.load(open(glob.glob('frw/package/*.json')[0] if 'package.json' not in glob.glob('frw/package/*.json')[0] else [x for x in glob.glob('frw/package/*.json') if 'package.json' not in x][0])))
CONF=[('l','t'),('t','l'),('è','ê'),('ê','è'),('ë','ê'),('ä','â'),('ä','î'),('ù','û'),('û','ù'),('ü','û'),('é','è'),('è','é'),('ö','ô'),('i','î'),('a','â'),('u','n'),('n','u'),('c','e'),('e','c'),('e','é')]
MANUAL={'celte':'cette','cicerone':None,'tions':None,'el':'et','eul':'eut','cel':'cet','fil':'fit','sonl':'sont','onl':'ont','esl':'est','loul':'tout','nolre':'notre','celle':None,'ful':'fut','toul':'tout','fail':None,'lrès':'très'}
log=collections.Counter()
BADF={x for x in C if x not in FRW and any(x[:i]+b+x[i+1:] in FRW and C[x[:i]+b+x[i+1:]]>8*C[x] for i in range(len(x)) for a,b in CONF if x[i]==a)}
def fix(m):
    w=m.group(0); l=w.lower()
    if len(l)<2 or (l in MANUAL and MANUAL[l] is None): return w
    if l in MANUAL: r=MANUAL[l]
    elif l in FRW or (C[l]>=8 and len(D[l])>=3 and l not in BADF): return w
    elif len(l)<4: return w
    else:
        cand=collections.Counter()
        def gen(s,d):
            for a,b in CONF:
                for k in [i for i in range(len(s)) if s[i]==a]:
                    n=s[:k]+b+s[k+1:]
                    if n in LEX or n in FRW: cand[n]=max(cand[n],(C[n]+1)/(20 if d else 1))
                    if d==0 and (a,b) in(('l','t'),('t','l')): gen(n,1)
        gen(l,0)
        if not cand: return w
        r,n=cand.most_common(1)[0]
        if n<=C[l] or (w[0].isupper() and (n<60 or not any(a!=b and {a,b}=={'l','t'} for a,b in zip(l,r)))): return w
    log[(l,r)]+=1; return r.upper() if w.isupper() else r.capitalize() if w[0].isupper() else r
def score(t):
    W=[x.lower() for x in re.findall(r"[^\W\d_]{2,}",t)]; return sum(x in LEX for x in W)-1.5*sum(x not in LEX for x in W)
N=sorted({f[:4] for f in map(lambda p:p.split('/')[-1],glob.glob('txt/*_50.txt'))}); pages=[]
for n in N:
    a,b=(open(f'txt/{n}_{s}.txt').read() for s in (35,50)); t=max((a,b),key=score); L=t.replace('\x0c','').split('\n')
    while L and not L[0].strip(): L.pop(0)
    # колонтитул: заглавные буквы и номер страницы
    if L and len(L[0])<75 and (re.search(r'^\W*\d{1,3}\W+\S|\S\W+\d{1,3}\W*$',L[0]) or re.search(r'CHAPITRE [A-ZÈÉ-]+EME|CHAPITRE [A-ZÈÉ-]+ÈME|CHAPITRE PREMIER\.',L[0])) and sum(c.isupper() for c in L[0])>sum(c.islower() for c in L[0]): L=L[1:]
    pages.append((n,re.sub(r'[ \t]+',' ','\n'.join(L)).strip()))
out=[]
for n,t in pages:
    B=[]
    for b in re.split(r'\n\s*\n',t):
        s=b.strip(); let=[c for c in s if c.isalpha()]
        if not s: continue
        W=re.findall(r"[^\W\d_]{2,}",s); good=sum(x.lower() in LEX for x in W)
        if len(W)<8 and good<max(1,len(W)*.5) and not re.search(r'CHAPITRE',s) and not(let and sum(c.isupper() for c in let)>.8*len(let) and len(let)>8): log['мусор']+=1; continue   # буквы, «увиденные» в гравюрах
        if let and sum(c.isupper() for c in let)>.8*len(let) and not re.search('CHAPITRE',s) and len(s)<200 and (len(let)>8): s='[Illustration: '+re.sub(r'\s+',' ',s)+']'
        B.append(s)
    # заглавие главы: «CHAPITRE II» + строка прописными
    k=next((i for i,x in enumerate(B) if re.fullmatch(r'\W*CHAPITRE\s+(PREMIER|[IVXL]+)\W*',x)),None)
    if k is not None and k+1<len(B) and B[k+1].startswith('[Illustration:') : B[k]=re.sub(r'\W+$','',B[k]); B[k+1]=B[k+1][len('[Illustration: '):-1]
    out.append('\n\n'.join(B))
txt='\n\n'.join(out); txt=re.sub(r'(?m)^\W*(CHAPITRE\s+(?:PREMIER|[IVXLN]+))\W*\n+',r'\n\1\n\n',txt)
txt=re.sub(r'([^\W\d_])[-¬]\s*\n\s*([a-zà-ÿœ])',r'\1\2',txt); txt=re.sub(r'‘','',txt); txt=re.sub(r"(\w)’(?=[\s.,;:])",r'\1',txt)
FN='de du des d que qu qui où dont ci là à en au aux par pour sur est était fut avait a serait ne n se s même mêmes sera étaient sont avec sans plus lui leur y dans entre et ou'.split()
def celle(m):
    if m.group(2).lower() in FN: return m.group(0)
    log[('celle','cette')]+=1; return ('Cette' if m.group(1)[0]=='C' else 'cette')+m.group(0)[len(m.group(1)):]
txt=re.sub(r"\b([Cc]elle)\s+([^\W\d_]+)",celle,txt)
# абзацы: пустая строка внутри предложения — след разбивки страницы на блоки
B=[b for b in re.split(r'\n\s*\n',txt) if b.strip()]; O=[]; held=[]
for b in B:
    if re.fullmatch(r'\[Illustration: [^(]*\W\d{1,3}\W*\]',b): continue   # колонтитул
    if b.startswith('[Illustration'):
        if O and re.fullmatch(r'CHAPITRE (PREMIER|[IVXL]+)',O[-1]) and not held: O.append(b[15:-1]); continue
        held.append(b); continue
    j=O[-1] if O else ''
    if re.match(r'\W*(?:[\dIVXT]{1,3}\s+)?CHAPITRE\b',b) and not re.fullmatch(r'\W*CHAPITRE\s+(PREMIER|[IVXLN]+)\W*',b): continue
    head=re.fullmatch(r'\W*CHAPITRE\s+(PREMIER|[IVXLN]+)\W*',b) or re.fullmatch(r'\W*CHAPITRE\s+(PREMIER|[IVXLN]+)\W*',j) or (len(O)>1 and re.fullmatch(r'\W*CHAPITRE\s+(PREMIER|[IVXLN]+)\W*',O[-2]))
    ish=re.fullmatch(r'\W*CHAPITRE\s+(PREMIER|[IVXLN]+)\W*',b)
    if ish: O+=held; held=[]; O.append(re.sub(r'\W+$','',b.strip()).replace('IN','II').replace('CHAPITRE II ','CHAPITRE II ')); continue
    if j and not head and (not re.search(r'[.!?…»:]["”)]?\s*$',j) or (b.lstrip()[:1].islower())): O[-1]=j+'\n'+b.lstrip()
    else: O+=held; held=[]; O.append(b)
txt='\n\n'.join(O+held)
txt=re.sub(r"[^\W\d_]+",fix,txt)
DED="""DE PARIS A SAMARKAND, LE FERGHANAH, LE KOULDJA ET LA SIBÉRIE OCCIDENTALE. IMPRESSIONS DE VOYAGE D'UNE PARISIENNE

A Son Excellence Monsieur le général de Kauffmann, gouverneur général du Turkestan.

Excellence,

Permettez-moi de vous dédier un récit de voyage écrit au jour le jour, sous l'influence des impressions du moment. Vous avez été si aimable pour mon mari et pour moi, que j'ai voulu acquitter une dette de reconnaissance en plaçant votre nom en tête de mon livre.

Je viens demander votre indulgence pour les imperfections de mon œuvre, mais la contrée que vous administrez est si intéressante que je voudrais donner aux Françaises, que l'on dit ennemies des voyages, l'envie de visiter l'Asie centrale et ses merveilles. Mes compatriotes seront sûres d'y être bien accueillies.

Que mon désir de voir imiter mon exemple me serve d'excuse !

Marie de Ujfalvy-Bourdon. Paris, le 4 Novembre 1878.

"""   # посвящение сверено со сканом; вводные страницы Gallica и карта перед главой I сняты
txt=DED+txt[txt.index('CHAPITRE PREMIER\n'):]
txt=txt.replace('[Illustration: TABLE DES GRAVURES]','TABLE DES MATIÈRES',1)
k=txt.index('CHAPITRE XII\n',txt.index('CHAPITRE XII\n')+20); txt=txt[:k]+'CHAPITRE XII BIS\n'+txt[k+len('CHAPITRE XII\n'):]
if __name__=='__main__':
    open('/home/claude/bourdon/book.txt','w').write(txt); print(len(N),'страниц',len(txt.split()),'слов','правок',sum(v for k,v in log.items() if k!='мусор'),'мусорных блоков',log['мусор'])
    print([(k,v) for k,v in log.most_common(90)])
