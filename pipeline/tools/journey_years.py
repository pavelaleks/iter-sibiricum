"""Годы поездки по датам в тексте (сплошное чтение маршрутов, решение руководителя 24.12.2026).
Правит data/works.json, data/net/groups.json, pipeline/data/works_meta.csv и записывает основание в catalogue_corrections.csv.
Считается путешествие, описанное в книге, вместе с дорогой туда и обратно; более ранние отдельные поездки вне Сибири не считаются."""
import json,csv,re,pathlib
R=pathlib.Path(__file__).resolve().parents[2]
F={'kotzebue1802':(1800,1801,'обратный путь: отъезд из Петербурга 29.04.1801 ст. ст., абз. 01597'),
'dobell1830':(1812,1828,'возвращался через Сибирь в 1818 и 1826–1828 гг., абз. 01180, 01421, 01807; Китай 1798 г. не считается'),
'ledebour1829':(1826,1827,'возвращение в Дерпт в феврале 1827 г., абз. 00811'),
'piotrowski1863':(1843,1846,'выехал из Парижа 09.01.1843, абз. 00098'),
'hooper1853':(1848,1851,'зимовки в Канаде и возвращение в Англию в 1851 г., абз. 01140, 01388, 01525'),
'atkinson1858':(1847,1853,'Урал и Барнаул в 1847 г., Златоуст в 1853 г., абз. 00650, 01437'),
'radloff1893':(1859,1870,'первая поездка летом 1859 г., абз. 00053'),
'muller1882':(1873,1875,'поездка по Лене в мае 1873 г., выезд экспедиции в декабре 1873 г., абз. 00093'),
'marsden1892':(1890,1892,'выезд из Лондона и Петербург в 1890 г., Москва в ноябре 1890 г., абз. 00023, 00133'),
'legras1899':(1896,1897,'первая поездка в Западную Сибирь в 1896 г., абз. 00038'),
'tytgat1901':(1900,1901,'возвращение через Ванкувер и Нью-Йорк в 1901 г., абз. 01456–01473'),
'norman1902':(1899,1901,'Сибирь и Средняя Азия осенью 1899 г., год выведен, абз. 00287, 00581; Финляндия 1901 г., абз. 00435'),
'ronaldshay1904':(1902,1903,'Константинополь в декабре 1902 г., абз. 00233–00241'),
'perryayscough1914':(1911,1913,'Оттер-Барри выехал из Пекина 19.05.1911, абз. 00389'),
'wlad1918':(1914,1916,'в плену с 1914 г., возвращение в мае 1916 г.; абз. 00147, 00340'),
'hprice1919':(1915,1918,'Владивосток в 1918 г., абз. 00565'),
'lasies1920':(1918,1920,'возвращение во Францию в 1920 г., абз. 00128, 00147'),
'maynard1859':(1852,1852,'единственная точная дата плавания: 27.10.1852, абз. 00395'),
'pistor1905':(1901,1902,'полное заглавие «…aus den Jahren 1901 und 1902»; отъезд 19.06.1901, абз. 00136'),
'asselin1911':(1906,1907,'год выведен: китайский Новый год 13 февраля приходится на 1907 г., абз. 00302')}
if __name__=='__main__':
    P=R/'data/works.json'; W=json.loads(P.read_text()); G=R/'data/net/groups.json'; N=json.loads(G.read_text()); C=[]
    per=lambda y:1 if y<=1855 else 2 if y<=1880 else 3 if y<=1904 else 4 if y<=1917 else 5
    for w in W:
        if w['id'] in F:
            a,b,e=F[w['id']]; o=(int(w['j0']),int(w['j1']))
            assert per(a)==int(w['period'][1]),w['id']
            if o==(a,b): continue
            w['j0'],w['j1']=float(a),float(b); C.append([w['id'],'journey',f'{o[0]}–{o[1]}' if o[0]!=o[1] else str(o[0]),f'{a}–{b}' if a!=b else str(a),'applied',e])
            if w['id'] in N['works']: N['works'][w['id']]['j0']=float(a)
    P.write_text(json.dumps(W,ensure_ascii=False,separators=(',',':'))); G.write_text(json.dumps(N,ensure_ascii=False,separators=(',',':')))
    M=R/'pipeline/data/works_meta.csv'; L=M.read_text().splitlines(True); H=L[0].strip().split(','); i,j=H.index('journey_start'),H.index('journey_end')
    rows=list(csv.reader(L))
    for r in rows:
        if r[0] in F: r[i],r[j]=str(F[r[0]][0]),str(F[r[0]][1])
    with open(M,'w',newline='') as f: csv.writer(f,lineterminator='\r\n').writerows(rows)
    if C:
        with open(R/'pipeline/data/catalogue_corrections.csv','a',newline='') as f: csv.writer(f,lineterminator='\n').writerows(C)
    print('изменено книг:',len(C))
