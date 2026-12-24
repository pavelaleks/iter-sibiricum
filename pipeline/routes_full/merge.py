import json,glob,collections
B={'niedieck1909':1,'seebohm1882':2,'cochrane1829':3,'hill1854':4,'ledebour1829':3}; tot=collections.Counter()
for w,n in B.items():
    allr=[]
    for i in range(1,n+1):
        L=[json.loads(l) for l in open(f'out/{w}_{i}.jsonl') if l.strip()]; items=[(k,r) for k,r in enumerate(L,1)]
        O=[json.loads(l) for l in open(f'ver/{w}_{i}.jsonl') if l.strip()]
        for o in O: tot[o['op']]+=1; tot[w+' '+o['op']]+=1
        D=dict(items); order=[k for k,_ in items]
        for o in O:
            if o['op']=='fix': D[o['n']].update(o['set']); D[o['n']]['fixed']=o.get('why','')
        for o in O:
            if o['op']=='move': order.remove(o['n']); order.insert(order.index(o['after'])+1 if o['after'] else 0,o['n'])
        adds=collections.defaultdict(list)
        for o in O:
            if o['op']=='add': r=o['rec']; r['added']=o.get('why',''); adds[o['after']].append(r)
        rej={o['n'] for o in O if o['op']=='reject'}
        res=list(adds[0])
        for k in order:
            if k not in rej: D[k]['src']=f'{i}#{k}'; res.append(D[k])
            res+=adds[k]
        allr+=[{**r,'part':i} for r in res]
    open(f'fin/{w}.jsonl','w').write('\n'.join(json.dumps(r,ensure_ascii=False) for r in allr)+'\n'); print(w,len(allr),collections.Counter(r['kind'] for r in allr),collections.Counter(r['sure'] for r in allr))
print({k:v for k,v in tot.items() if ' ' not in k})
