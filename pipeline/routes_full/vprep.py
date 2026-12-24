import json,os,sys
J=json.load(open('/home/claude/iter-sibiricum/data/review/journeys_review.json'))
for p in sys.argv[1:]:
    w=p.rsplit('_',1)[0]; L=[l.strip() for l in open(f'out/{p}.jsonl') if l.strip()]; open(f'ver/{p}_list.txt','w').write('\n'.join(f'#{i} {l}' for i,l in enumerate(L,1)))
    open(f'ver/{p}_old.txt','w').write('\n'.join(f"{s['name']} | абз. {s['pid']} | {s.get('quote','')[:60]}" for s in J[w]['stops'])); os.makedirs(f'work/v_{p}',exist_ok=True); print(p,len(L))
