"""Точечные правки координат по сверке с расстояниями автора. (книга, абзац, начало имени) → (lat, lon, geonames, источник) или None (точки нет, пунктир)."""
import json, csv, re, pathlib
ROOT=pathlib.Path(__file__).resolve().parents[2]
F=[('seebohm1882',None,'Туруханск (стар',(65.9,87.61667,1490912,'geonames')),('castren1856',None,'Туруханск (стар',(65.9,87.61667,1490912,'geonames')),('cochrane1829',None,'Бисертская крепость',(56.823,58.29,584142,'geonames')),('rose1837',None,'Бисерская',(56.823,58.29,584142,'geonames')),('erman1833',None,'Бисерть',(56.823,58.29,584142,'geonames')),('dobell1830',None,'Толбачик',(55.72,159.90,None,'estimate_manual')),('cochrane1829',None,'Толбачик',(55.72,159.90,None,'estimate_manual')),('bergman1927',None,'Толбачик',(55.72,159.90,None,'estimate_manual')),('whyte1871',None,'Чадао',(40.39,115.97,None,'estimate_manual')),('michie1864',None,'Чадао',(40.39,115.97,None,'estimate_manual')),('latkinson1863',None,'Каинск',(55.44783,78.31907,1501141,'geonames')),('felinska1854',None,'Кондинск',(62.45833,66.03417,1496250,'geonames_ctx')),('finsch1879',None,'Кондинский монастырь',(62.45833,66.03417,1496250,'geonames_ctx')),('atkinson1858',None,'Исток Ангары',(51.87,104.82,None,'estimate_manual')),
('hawes1903',None,'Ингода',None),('hawes1903',None,'Селенга',None),('meakin1901',None,'Шилка',None),('hawes1903','02292','Санкт-Петербург',(59.9386,30.3141,498817,'geonames')),('ledebour1829','00633','Зыряновск',(49.73626,84.25416,1516438,'geonames')),
('castren1856','01873','Кондуй',(50.55807,117.47227,2021828,'geonames')),('holman1825','02242','Бирюса',(55.994,97.8942,1510045,'geonames')),('meakin1901','00204','Каинск',(55.45,78.32,1501460,'geonames')),
('dewindt1896',None,'Горный Зерентуй',(51.21721,119.52497,2023915,'geonames')),('simpson1898',None,'Горный Зерентуй',(51.21721,119.52497,2023915,'geonames')),
('ledebour1829','00173','Локтевка',None),('ledebour1829','00198','Убинск',None),('ledebour1829','00291','Чесноковка',None),('ledebour1829','00531','Коргонские',None),
('ledebour1829','00317','Быструха (Уб',(50.4,83.81667,1524927,'geonames_ctx')),('ledebour1829','00546','Быструха',(50.33054,83.58636,1524929,'geonames_ctx')),
('ledebour1829','00614','Хребет Листвяга',(49.57302,85.76341,1521313,'geonames_ctx')),
('ledebour1829','00480','Крестовая гора',(50.29559,83.74274,12199992,'geonames_ctx')),('ledebour1829','00482','Крестовая гора',(50.29559,83.74274,12199992,'geonames_ctx')),('ledebour1829','00552','Крестовая гора',(50.29559,83.74274,12199992,'geonames_ctx')),
('ledebour1829',None,'Фыкалка',(49.35643,85.5836,1524263,'geonames')),('radloff1893',None,'Фыкалка',(49.35643,85.5836,1524263,'geonames'))]
R=ROOT/'data/review/journeys_review.json'; D=json.loads(R.read_text()); ch={}
for w,pid,n,c in F:
    k=0
    for s in D[w]['stops']:
        if s['name'].startswith(n) and pid in (None,s['pid']):
            k+=1; s['lat'],s['lon']=(c[0],c[1]) if c else (None,None)
            for x in('coord_source','ref'): s.pop(x,None)
            if c: s['coord_source']=c[3]; s['ref']=f'geonames:{c[2]}' if c[2] else ''
            ch[s['place']]=c
    print(w,n,k)
for v in D.values():   # записи с низкой уверенностью на сайте не показываем
    v['stops']=[s for s in v['stops'] if s.get('sure')!='low']
R.write_text(json.dumps(D,ensure_ascii=False,separators=(',',':')))
live={s['place'] for v in D.values() for s in v['stops'] if s.get('lat') is not None}
P=ROOT/'pipeline/data/places_new.csv'; rows=list(csv.DictReader(open(P,encoding='utf-8'))); H=list(rows[0]); print(H); out=[]
for r in rows:
    i=r['place_id']
    if i in ch:
        if i not in live: print('убрано',i); continue
        c=ch[i]
        if c: r['lat'],r['lon']=c[0],c[1]; r[H[5]]=c[3]; r[H[6]]=f'geonames:{c[2]}' if c[2] else ''
    out.append(r)
with open(P,'w',encoding='utf-8',newline='') as f: c=csv.DictWriter(f,H,lineterminator='\n'); c.writeheader(); c.writerows(out)
