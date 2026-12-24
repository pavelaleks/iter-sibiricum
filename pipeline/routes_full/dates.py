"""Единый вид дат остановок: [≈]ГГГГ[-ММ[-ДД]][ – …][ (ст. ст.)]. Слова («вечер», «выезд») убираются; что не разобрано, остаётся пустым."""
import re
M={'январ':1,'феврал':2,'март':3,'апрел':4,'ма[йяе]':5,'июн':6,'июл':7,'август':8,'сентябр':9,'октябр':10,'ноябр':11,'декабр':12}
MR='|'.join(M); mon=lambda s: next(v for k,v in M.items() if re.match(k,s))
def norm(d):
    s=(d or '').strip()
    if not s: return ''
    s=re.split(r';',s)[0]
    TOD=r'(?:(?:около|ок\.|до|после|в|с|под|на)\s*)?(?:\d{1,2}\s*(?:[–-]\s*\d{1,2}\s*)?(?:часов|часа|час|утра|вечера|дня|ночи|пополудни)(?:\s+(?:утра|вечера|дня|ночи|следующего дня))?|полудня|полдень|полуночи|полночь|рассвета|темноты|утро|вечера?|ночь)(?![а-я])'
    low=re.sub(TOD,' ',s.lower()); os=bool(re.search(r'ст\. ?ст|ст\. стил|старо[гм]',low))
    ap=bool(re.search(r'около|ок\.|прибл|≈|начал|конец|конц|середин|вероятно|примерно|после|до |между|\?',low))
    low=re.sub(r'\([^)]*(ст\. ?ст|стил)[^)]*\)',' ',low); low=re.sub(r'(\d{1,2}) ?\((\d{1,2})\)',r'\1',low) # 13 (25) — первым идёт старый стиль
    if re.search(r'\d{1,2} ?\(\d{1,2}(?:[–-]\d{1,2})?\)',s): os=True
    low0=low; low=re.sub(r'\([^)]*\)',' ',low)
    if not re.search(r'1[789]\d\d',low): low=low0
    low=re.sub(r'около|ок\.|прибл\.|вероятно|примерно',' ',low)
    low=re.sub(r'(1[789]\d\d-\d\d-)(\d\d) или (\d\d)(?![\d-])',r'\1\2/\3',low)
    ys=re.findall(r'\b(1[789]\d\d)\b',low); out=[]
    iso=re.findall(r'\b1[789]\d\d-\d\d(?:-\d\d)?(?!\d)',low)
    if iso:
        out=iso[:2]
        m=re.search(r'(1[789]\d\d-\d\d)-(\d\d)\s*[/–—-]\s*(\d\d)(?![\d-])',low)
        if m and len(iso)==1: out=[f'{m[1]}-{m[2]}',f'{m[1]}-{m[3]}']
        else:
            m=re.search(r'(1[789]\d\d)-(\d\d)-\d\d\s*[/–—]\s*(\d\d)-(\d\d)(?!\d)',low)
            if m and len(iso)==1: out=[iso[0],f'{m[1]}-{m[3]}-{m[4]}']
            m=re.search(r'\b(1[789]\d\d)-(\d\d)/(\d\d)(?![\d-])',low)
            if m and len(iso)==1 and len(iso[0])==7: out=[iso[0],f'{m[1]}-{m[3]}']
    else:
        m=re.search(r'\b(\d{1,2})(?:\.(\d{1,2}))?\s*(?:[–—-]|и)\s*(\d{1,2})\.(\d{1,2})\.(1[789]\d\d)',low)
        if m: out=[f'{m[5]}-{int(m[2] or m[4]):02d}-{int(m[1]):02d}',f'{m[5]}-{int(m[4]):02d}-{int(m[3]):02d}']
        else:
          for m in re.finditer(r'\b(\d{1,2})\.(\d{1,2})\.(1[789]\d\d)',low): out.append(f'{m[3]}-{int(m[2]):02d}-{int(m[1]):02d}')
        if not out and ys:
            y=ys[-1]; L=[]
            for m in re.finditer(r'(?:(\d{1,2})(?:-?[а-я]{1,2})?(?:\s*(?:[–—/-]|и|или)\s*(\d{1,2})(?:-?[а-я]{1,2})?)?\s+)?('+MR+r')[а-я]*',low):
                k=mon(m[3]); ym=re.match(r'\s*(1[789]\d\d)',low[m.end():]); yy=ym[1] if ym else y
                if m[1]: L.append(f'{yy}-{k:02d}-{int(m[1]):02d}')
                else: L.append(f'{yy}-{k:02d}')
                if m[2]: L.append(f'{yy}-{k:02d}-{int(m[2]):02d}')
            out=L if L else [ys[0]]+([ys[-1]] if ys[-1]!=ys[0] else [])
    out=[x for i,x in enumerate(out) if x not in out[:i]]
    if not out: return ''
    out=[out[0]] if len(out)==1 else [out[0],out[-1]]
    if len(out)==2 and (out[1].startswith(out[0]) or out[0].startswith(out[1])): out=[max(out,key=len)]
    if len(out)==2 and out[0]>out[1]: out=[out[0]]; ap=True
    return ('≈' if ap else '')+' – '.join(out)+(' (ст. ст.)' if os else '')
if __name__=='__main__':
    import json,collections
    p='data/review/journeys_review.json'; r=json.load(open(p)); T={}
    for v in r.values():
        for s in v['stops']:
            if s.get('date'): n=norm(s['date']); T[s['date']]=n; s['date']=n
    raw=open(p).read(); json.dump(r,open(p,'w'),ensure_ascii=False,indent=1 if raw[1]=='\n' and raw[2]==' ' and raw[3]!=' ' else None)
    for a,b in T.items():
        if a!=b: print(a,'→',b)
