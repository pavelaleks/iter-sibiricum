import json,textwrap,sys,math,glob,os
S='/home/claude/iter-sibiricum/texts/'; tot=0;np=0
for w in sys.argv[1:]:
    W=[x for x in json.load(open('/home/claude/iter-sibiricum/data/works.json')) if x['id']==w][0]
    P=[p for p in json.load(open(S+w+'.json'))['p'] if p[1]!='x' and len(p[4])>12]; T=sum(len(p[4]) for p in P); en=W['lang']=='en'; n=max(1,math.ceil(T/(400000 if en else 300000))); lim=60000 if en else 45000
    acc=0;cur=[[] for _ in range(n)]
    for p in P: cur[min(n-1,int(acc/T*n))].append(p); acc+=len(p[4])
    for i,c in enumerate(cur,1):
        bufs=['']
        for p in c:
            t='['+p[0]+'] '+'\n'.join(textwrap.wrap(p[4],1500,break_long_words=False,break_on_hyphens=False))+'\n'
            if len(bufs[-1])+len(t)>lim: bufs.append('')
            bufs[-1]+=t
        for f,b in enumerate(bufs,1): open(f'/home/claude/pilot/in/{w}_{i}_{f}.txt','w').write(b)
        os.makedirs(f'/home/claude/pilot/work/{w}_{i}',exist_ok=True); np+=1; print(w,i,'/',n,len(bufs),'файлов',W['lang'],W['author'],W['j0'],W['j1'],W['title_short'][:50])
    tot+=T
print(tot,np)
