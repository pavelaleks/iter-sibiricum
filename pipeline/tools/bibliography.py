"""Выверенные выходные данные изданий корпуса → data/works.json (поле bib, а также title, place, publisher).

Источник — pipeline/data/bibliography.csv: заглавие, место, издательство и год сверены с титульным листом
оцифрованного экземпляра (текст книги в texts/<id>.json и скан в Internet Archive), а не только с каталожной
записью IA, в которой бывают опечатки (Rachette вместо Hachette, Genesay вместо Yenesay и т. п.).
Описывается именно тот экземпляр, по которому сделан текст сайта: номера абзацев и страниц скана относятся к нему.

Поля: last, first — фамилия и имя для заголовка описания; title — заглавие со сведениями, относящимися к заглавию;
edition — сведения об издании (2nd ed.); contrib — переводчик, редактор, соавторы (как на титуле);
place, publisher — несколько мест или издателей разделяются « ; » (при равном числе — попарно);
ed_year — год выхода оцифрованного экземпляра (пусто — год не указан); part — том или часть, если в корпусе не всё издание;
note, note_en — примечание (первое издание, перепечатка); co — второй автор «Фамилия|Инициалы»; series — серия «Название ; номер».
Малые тексты: type = article (статья в журнале) или chapter (глава в сборнике); journal — название журнала или сборника,
volume, issue, pages — том, номер, страницы; place/publisher у статьи обычно пусты (у главы — место и издатель сборника).
Сведения об ответственности, начинающиеся с «by a…» (аноним) или «recueillis par / compiled by» (составитель), меняют заголовок описания (app.js → cites).

Повторный запуск ничего не меняет. Запуск: python3 pipeline/tools/bibliography.py (в run_all — сразу после 10_build_site)."""
import csv, json, pathlib, sys

SITE = pathlib.Path(__file__).resolve().parents[2]
BIB = SITE / 'pipeline/data/bibliography.csv'
WORKS = SITE / 'data/works.json'
# краткие заглавия для карточек — там, где прежние (из каталожных записей) искажали написание
SHORT = {'leroybeaulieu1900': "La rénovation de l'Asie", 'cotteau1885': 'De Paris au Japon à travers la Sibérie', 'gaunt1919': 'A broken journey',
         'rabot1894': 'À travers la Russie boréale', 'sommier1885': "Un'estate in Siberia", 'heller1930': 'Sibiř — druhá Amerika',
         'perryayscough1914': 'With the Russians in Mongolia', 'ronaldshay1904': 'On the outskirts of empire in Asia',
         'turner1905': 'Siberia: a record of travel, climbing, and exploration', 'castren1856': 'Reiseberichte und Briefe aus den Jahren 1845–1849',
         'bordeaux1904': 'Sibérie: notes de voyage et de séjour, 1902–1903', 'marsden1892': 'On sledge and horseback to outcast Siberian lepers',
         'guillemard1889': 'The cruise of the Marchesa to Kamschatka & New Guinea', 'donner1915': 'Siperian samojedien keskuudessa vuosina 1911–1913 ja 1914',
         'gerrare1903': 'Greater Russia', 'tilley1861': 'Japan, the Amoor, and the Pacific', 'barzini1908': 'Peking–Paris im Automobil'}
# подписи книг, в которых правило «фамилия + год» (research_common.works) брало не ту фамилию
LABEL = {'vaydevaya1906': 'Vay 1906', 'perryayscough1914': 'Perry-Ayscough 1914'}
FIELDS = ['last', 'first', 'title', 'edition', 'contrib', 'place', 'publisher', 'ed_year', 'note', 'note_en', 'part', 'co', 'series', 'type', 'journal', 'volume', 'issue', 'pages']


def main():
    rows = {r['work_id']: r for r in csv.DictReader(open(BIB, encoding='utf-8'))}
    W = json.load(open(WORKS, encoding='utf-8'))
    miss = [w['id'] for w in W if w['id'] not in rows]
    if miss: sys.exit(f'bibliography.csv: нет записей для {miss}')
    for w in W:
        r = rows[w['id']]
        b = {k: r[k].strip() for k in FIELDS if r.get(k, '').strip()}
        if b.get('ed_year', '').isdigit(): b['ed_year'] = int(b['ed_year'])   # иначе строка: «1833–1838», «1911?» (год не указан, установлен)
        w['bib'] = b
        w['title'] = b['title']
        w['place'] = b.get('place')
        w['publisher'] = b.get('publisher', '')
        if w['id'] in SHORT: w['title_short'] = SHORT[w['id']]
        if w['id'] in LABEL: w['label'] = LABEL[w['id']]
    json.dump(W, open(WORKS, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print(f'bibliography: {len(W)} изданий')


if __name__ == '__main__':
    main()
