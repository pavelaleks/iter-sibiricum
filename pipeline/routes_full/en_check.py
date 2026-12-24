"""Новые английские названия: апострофы, единая форма, расхождения с прежним словарём."""
import json,re
s=open('assets/i18n-en.js').read(); D=json.loads(s[s.index('{'):s.rindex('}')+1])
p='pipeline/i18n/places_en.tsv'; t=open(p).read()
t='\n'.join(l if l[:1]=='#' else l.replace("'",'’').replace('Yenisey River','Yenisei River').replace('Berezov ','Beryozov ') for l in t.splitlines())+'\n'; open(p,'w').write(t)
L=[l.split('\t') for l in t.splitlines() if l and l[0]!='#']; new=[l for l in L if l[0] not in D]
c=lambda x:re.sub(r'\s*\(.*?\)','',x.lower().replace('ё','е')).strip(); G=r'\b(river|lake|crossing|ferry|mouth|station|post|island|mountains?|valley|the|of|at|by|ice|road|village|pass|volost|works|zavod|return|range|bay)\b'
e=lambda x:re.sub(r'[^a-z ]','',re.sub(G,'',re.sub(r'\s*\(.*?\)|[’\']','',x).lower())).split()
base={}
for k,v in D.items(): base.setdefault(c(k),[]).append((k,v))
print(len(new),[n for n in new if len(n)!=2 or re.search('[а-яА-Я]',n[1])])
for k,v in new:
    o=[(a,b) for a,b in base.get(c(k),[])]
    if o and not any(set(e(v))&set(e(b)) or not e(v) for a,b in o): print(k,'|',v,'||',o[0])
r=json.load(open('data/review/journeys_review.json')); have=dict(L); N={x['name'] for v in r.values() for x in v['stops']}
print('ловушки',[(n,D[n]) for n in N if n in D and n not in have and re.match('[a-z]',D[n]) and ' ' not in D[n]])
