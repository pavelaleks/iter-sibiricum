import json,math,textwrap
S='/home/claude/iter-sibiricum/texts/'; parts={'niedieck1909':1,'seebohm1882':2,'cochrane1829':3,'hill1854':4,'ledebour1829':3}
for w,n in parts.items():
    P=[p for p in json.load(open(S+w+'.json'))['p'] if p[1]!='x' and len(p[4])>12]; tot=sum(len(p[4]) for p in P); lim=42000 if w=='ledebour1829' else 60000
    acc=0; cur=[[] for _ in range(n)]
    for p in P: cur[min(n-1,int(acc/tot*n))].append(p); acc+=len(p[4])
    for i,c in enumerate(cur,1):
        f=1; buf='';fs=[]
        def fl():
            global f,buf
            open(f'in/{w}_{i}_{f}.txt','w').write(buf); fs.append(f); 
        for p in c:
            t='['+p[0]+'] '+'\n'.join(textwrap.wrap(p[4],1500,break_long_words=False,break_on_hyphens=False))+'\n'
            if len(buf)+len(t)>lim: fl(); f+=1; buf=''
            buf+=t
        fl(); print(w,i,len(fs),'files',c[0][0],c[-1][0],sum(len(p[4]) for p in c))
