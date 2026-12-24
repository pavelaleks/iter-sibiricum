import json,sys,matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
b=json.load(open('/home/claude/iter-sibiricum/pipeline/data/og_basemap.json')); W=sys.argv[2:]
fig,ax=plt.subplots((len(W)+1)//2,2,figsize=(26,7.5*((len(W)+1)//2)))
def rings(x):
    if isinstance(x,dict): x=x['c']
    if isinstance(x[0][0],(int,float)): yield x
    else:
        for y in x: yield from rings(y)
for a,w in zip(ax.flat,W):
    R=[r for r in json.load(open(f'fin/{w}_final.json'))]; K=[r for r in R if r['lat'] is not None]
    for g in b['land']:
        for q in rings(g): a.fill([p[0] for p in q],[p[1] for p in q],color='#eee',ec='#aaa',lw=.4)
    X=sorted(r['lon'] for r in K);Y=sorted(r['lat'] for r in K)
    a.plot([r['lon'] for r in K],[r['lat'] for r in K],'-',c='#a60',lw=.8)
    for r in K: a.plot(r['lon'],r['lat'],'o',c={'stay':'k','stop':'#c40','passed':'#59c'}[r['kind']],ms=3)
    seen=set()
    for i,r in enumerate(K):
        k=(round(r['lon']/((X[-1]-X[0])/26)),round(r['lat']/((Y[-1]-Y[0]+2)/26)))
        if k not in seen: seen.add(k); a.text(r['lon'],r['lat'],r['place_ru'][:16],fontsize=7)
    a.set_xlim(X[0]-2,X[-1]+2);a.set_ylim(Y[0]-1.5,Y[-1]+1.5);a.set_title(w,fontsize=13)
plt.tight_layout(); plt.savefig(sys.argv[1],dpi=75)
