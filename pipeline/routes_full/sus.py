import json,sys; from geo import km
for w in sys.argv[1:]:
    R=json.load(open(f'../fin/{w}_geo.json')); K=[r for r in R if r['lat'] is not None]; p=lambda r:(r['lat'],r['lon'])
    print('==',w)
    for a,b,c in zip(K,K[1:],K[2:]):
        ab,bc,ac=km(p(a),p(b)),km(p(b),p(c)),km(p(a),p(c))
        if ab+bc-ac>110 and min(ab,bc)>45 and a['place_ru'][:5]!=c['place_ru'][:5]: print('  ',a['place_ru'][:26],'→',b['place_ru'][:34],'→',c['place_ru'][:26],round(ab),round(bc),round(ac),b['geo'][:40],'|',b['where'][:60])
