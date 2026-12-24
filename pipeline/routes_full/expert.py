import json,re
from openpyxl import Workbook
from openpyxl.styles import Alignment,Font,PatternFill
from openpyxl.worksheet.datavalidation import DataValidation
r=json.load(open('data/review/journeys_review.json'))['ledebour1829']['stops']
P={p[0]:p[4] for p in json.load(open('texts/ledebour1829.json'))['p']}
kw=re.compile(r'не опозн|неясн|предполож|сомн|\?|вероятн|возможн|испорч|транслит|требует|противореч|видимо|искаж|чтение|не отожд|не установл|не проверен',re.I)
camp=re.compile(r'^(лагерь|перевал|хребет у|прежний|безым|солонч|межевой|седловина|правый берег|казённый|чудские)',re.I)
skip=re.compile(r'^(река )?(Ялуторовск|Иртыш|Алей|Уба|Ульба|Катунь|Обь|Барнаулка|Волга|Большая Уба|переправа через Бухтарму|Риддерск|Калманка|Курья|Саушка|Киргизская степь|ручей у)',re.I)
rows=[];seen=set()
for i,s in enumerate(r):
    if i<18: continue
    k=re.sub(r'\s*\(.*|,.*','',s['name']).lower()
    d=kw.search(s['note']+' '+s['name']); 
    if s['lat'] is not None and not d: continue
    if skip.match(s['name']) or k in seen or re.search('прямо не описан',s['note']): continue
    if re.fullmatch(r'\D{0,40}возвращение.*',s['note'][:40]): continue
    seen.add(k)
    c='3. Безымянное место: лагерь, перевал' if camp.match(s['name']) else ('1. Название не опознано или под сомнением' if d else '2. Место понятно, нет точки на карте')
    s['note']=re.sub(r'\((\d{5})\)',lambda m:'(абз. '+str(int(m[1]))+')',s['note'].replace('В OCR','В распознанном тексте'))
    w,_,q=s['note'].partition('; ')
    on=f"{s['lat']:.4f}, {s['lon']:.4f} (≈)" if s['lat'] is not None else 'точки нет'
    t=re.sub(r'\s+',' ',P[s['pid']]); f=re.sub(r'\s+',' ',s['quote']).strip(); j=t.find(f); ctx=f if len(f)>90 or j<0 else t[max(0,j-60):j+len(f)+90].strip()
    rows.append([c,s['name'],w,q[:1].upper()+q[1:],on,s['form'],ctx,s['date'],f"https://iter-sibiricum.ru/#book-ledebour1829-p{s['pid']}",None,None,None])
rows.sort(key=lambda x:x[0])
wb=Workbook(); ws=wb.active; ws.title='Алтай у Ледебура'
H=['Что нужно','Место (как на сайте)','Где это, по словам Ледебура','Что неясно','Сейчас на карте','Как в книге (со сбоями распознавания)','Немецкий текст рядом','Дата','Абзац на сайте','Верное место (заполняет краевед)','Координаты или ориентир (заполняет краевед)','Насколько уверены']
ws.append(H); [ws.append(x) for x in rows]
W=[22,28,36,40,20,22,46,18,18,34,34,20]
for c,w in zip('ABCDEFGHIJKL',W): ws.column_dimensions[c].width=w
for row in ws.iter_rows(min_row=1):
    for c in row: c.alignment=Alignment(wrap_text=True,vertical='top')
for c in ws[1]: c.fill=PatternFill('solid',fgColor='F3F3F3')
n=len(rows)+1
for row in ws.iter_rows(min_row=1,max_row=n,min_col=10,max_col=12):
    for c in row: c.fill=PatternFill('solid',fgColor='FFF6DD')
for i in range(2,n+1):
    c=ws.cell(i,9); c.hyperlink=c.value; c.value='абз. '+str(int(c.hyperlink.target[-5:])); c.font=Font(color='1155CC',underline='single')
dv=DataValidation(type='list',formula1='"Уверен,Вероятно,Не знаю"',allow_blank=True); ws.add_data_validation(dv); dv.add(f'L2:L{n}'); ws.freeze_panes='C2'
wb.save('/home/claude/pilot/altai.xlsx')
import collections; print(len(rows),collections.Counter(x[0] for x in rows)); [print(x[0][:2],x[1],'|',x[3][:70]) for x in rows]
