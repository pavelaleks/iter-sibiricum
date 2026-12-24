# пересобирает правки второй сверки с чистого состояния: apply_all.sh 1 2 …
cd /home/claude/iter-sibiricum; git checkout -q -- data pipeline/data pipeline/i18n
python3 pipeline/routes_full/fix_coords.py > /tmp/fc.txt || exit 1
python3 - <<'E'
import json
p='pipeline/data/places.csv'; s=open(p,newline='').read(); s=s.replace('village,51.3,106.88,manual (approximate; verify)','village,51.1,106.68333,geonames:2016066'); open(p,'w',newline='').write(s)
p='data/places.json'; raw=open(p).read(); L=json.loads(raw)
for x in L:
    if x['id']=='selenginsk': x['lat'],x['lon'],x['coord']=51.1,106.68333,'geonames:2016066'
open(p,'w').write(json.dumps(L,ensure_ascii=False,separators=(',',':')))
p='data/review/journeys_review.json'; D=json.load(open(p))
for v in D.values():
    for t in v['stops']:
        if t['place']=='selenginsk': t['lat'],t['lon']=51.1,106.68333
        if 'Селенгинск (новый' in t['name']: t['lat'],t['lon']=51.09258,106.6297
json.dump(D,open(p,'w'),ensure_ascii=False,separators=(',',':'))
E
for i in $*; do python3 pipeline/routes_full/apply_ver.py /home/claude/pilot /home/claude/pilot/v2/geo$i.json $(cat /home/claude/pilot/v2/list$i) > /tmp/a$i.txt || exit 1; tail -1 /tmp/a$i.txt; done
