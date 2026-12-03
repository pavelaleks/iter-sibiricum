"""Картинки для превью ссылок (og:image, 1200×630): img/og-ru.jpg и img/og-en.jpg.

Фон — карта маршрутов (pipeline/tools/og_base.jpg, первая версия картинки 2026 г.); левая часть закрывается
градиентом цвета страницы, поверх — название ресурса, заглавие и строка с числами шрифтами сайта.
Числа берутся из data/works.json. Запуск: python3 pipeline/tools/og_image.py (нужны playwright и Chrome).
"""
import json, pathlib, base64
from playwright.sync_api import sync_playwright

SITE = pathlib.Path(__file__).resolve().parents[2]
W = json.load(open(SITE / 'data/works.json', encoding='utf-8'))
N, L = len(W), len({w['lang'] for w in W if w.get('lang')})
BG = base64.b64encode((SITE / 'pipeline/tools/og_base.jpg').read_bytes()).decode()
FONTS = (SITE / 'assets').as_uri() + '/'

TEXT = {
    'ru': ('Сибирь глазами европейских путешественников, 1800–1930',
           f'Народы и межнациональные отношения в {N} травелогах на {L} языках: тексты, маршруты, данные'),
    'en': ('Siberia through the eyes of European travellers, 1800–1930',
           f'Peoples and interethnic relations in {N} travelogues in {L} languages: texts, routes, data'),
}

HTML = """<!doctype html><html><head><meta charset="utf-8"><base href="{fonts}"><link rel="stylesheet" href="fonts.css"><style>
html,body{{margin:0;width:1200px;height:630px;overflow:hidden}}
body{{background:#f4f7f9 url(data:image/jpeg;base64,{bg}) no-repeat 0 0/1200px 630px;position:relative;color:#13263a}}
.veil{{position:absolute;inset:0;background:linear-gradient(90deg,#f4f7f9 0,#f4f7f9 600px,rgba(244,247,249,.88) 680px,rgba(244,247,249,0) 780px)}}
.patch{{position:absolute;left:560px;top:455px;width:160px;height:65px;background:linear-gradient(90deg,#f4f7f9 75%,rgba(244,247,249,0))}}  /* остаток старой подписи на фоне */
.t{{position:absolute;left:72px;top:0;bottom:0;width:560px;display:flex;flex-direction:column;justify-content:center}}
.k{{font:italic 500 30px "Literata Variable",Georgia,serif;color:#a3173a;margin:0 0 22px}}
h1{{font:500 58px/1.1 "Literata Variable",Georgia,serif;margin:0 0 28px;letter-spacing:-.01em}}
.s{{font:400 24px/1.4 "Onest Variable",system-ui,sans-serif;color:#3c4d5e;margin:0 0 22px}}
.u{{font:400 22px "Onest Variable",system-ui,sans-serif;color:#5a6b7c;margin:0}}
</style></head><body><div class="veil"></div><div class="patch"></div><div class="t"><p class="k">Iter Sibiricum</p><h1>{h1}</h1><p class="s">{sub}</p><p class="u">iter-sibiricum.ru</p></div></body></html>"""

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--allow-file-access-from-files'])
    pg = b.new_page(viewport={'width': 1200, 'height': 630})
    for lang, (h1, sub) in TEXT.items():
        f = SITE / f'pipeline/tools/_og_{lang}.html'
        f.write_text(HTML.format(fonts=FONTS, bg=BG, h1=h1.replace(', 1800–1930', ', <span style="white-space:nowrap">1800–1930</span>'), sub=sub), encoding='utf-8')
        pg.goto(f.as_uri()); pg.evaluate('document.fonts.ready'); pg.wait_for_timeout(400)
        pg.screenshot(path=str(SITE / f'img/og-{lang}.jpg'), type='jpeg', quality=88)
        f.unlink()
        print('img/og-%s.jpg' % lang)
    b.close()
