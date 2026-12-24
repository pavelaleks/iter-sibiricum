"""python3 check.py <книга> <файл.jsonl> — сверяет цитаты и названия с текстом книги."""
import json,re,sys
w,f=sys.argv[1:3]; P={p[0]:p[4] for p in json.load(open(f'/home/claude/iter-sibiricum/texts/{w}.json'))['p']}
n=lambda s:re.sub(r'\s+',' ',s or '').strip(); bad=0; prev=0; c={}
for i,l in enumerate(open(f,encoding='utf-8'),1):
    if not l.strip(): continue
    try: r=json.loads(l)
    except Exception as e: print(i,'JSON:',e); bad+=1; continue
    er=[]
    for k in ('place_text','place_ru','place_en','pid','name_pid','quote','kind','journey'):
        if r.get(k) in (None,''): er.append('нет '+k)
    if r.get('kind') not in ('stay','stop','passed'): er.append('kind?')
    t=n(P.get(str(r.get('pid')),'')); q=n(r.get('quote'))
    if not t: er.append('нет абзаца')
    elif q not in t: er.append('цитаты нет в абзаце')
    if not 10<=len(q)<=240: er.append(f'длина цитаты {len(q)}')
    if n(r.get('place_text')) not in n(P.get(str(r.get('name_pid')),'')): er.append('place_text нет в абзаце name_pid')
    if er: bad+=1; print(i,r.get('place_en'),r.get('pid'),'; '.join(er))
    c[r.get('kind')]=c.get(r.get('kind'),0)+1
print('записей',i if c else 0,c,'ошибок',bad); sys.exit(bad>0)
