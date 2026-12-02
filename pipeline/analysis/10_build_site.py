"""10. Данные для сайта (GitHub Pages): site/data/*.json и site/texts/<work_id>.json.

Всё компактно и в одном месте, чтобы статический сайт работал без сервера:
  works.json      паспорта книг + показатели + ссылки на источник;
  groups.json     карточки народов: ареал (схематично), упоминания по десятилетиям, кто описывал, коллокации,
                  дискурсы, цитаты из экспертной выборки, места;
  places.json     места газеттира: координаты, упоминания, какие книги и какие группы рядом;
  routes.json     путешествия: восстановленные/проверенные маршруты и черновики для проверки (07g);
  bookgeo.json    география книги: места и число упоминаний по каждой книге;
  networks.json   сети групп по периодам и интертекстуальная сеть;
  analytics.json  дискурсы, маркеры, рамки, модели, темы, экспертные оценки, отношения, проверки качества;
  ngram_en.json   n-граммы по годам (английские абзацы о Сибири);
  reuse.json      пары заимствований;
  texts/*.json    тексты: абзацы (тип, регион, флаг «Сибирь») и упоминания групп для подсветки.
"""
import csv, json, re, math, collections, pathlib, shutil
import pandas as pd, numpy as np
import sys; sys.path.insert(0, str(pathlib.Path(__file__).parent))
from research_common import ROOT, works, groups, PERIOD_RU, NAT_RU, STAY_RU

SITE = (ROOT.parent if (ROOT.parent / 'index.html').exists() else ROOT.parent / 'site'); D = SITE / 'data'; TX = SITE / 'texts'
D.mkdir(parents=True, exist_ok=True); TX.mkdir(parents=True, exist_ok=True)
R = ROOT / 'analysis/results/research'; SD = ROOT / 'site_data'
def _clean(o):
    if isinstance(o, float): return None if (math.isnan(o) or math.isinf(o)) else o
    if isinstance(o, dict): return {k: _clean(v) for k, v in o.items()}
    if isinstance(o, (list, tuple)): return [_clean(v) for v in o]
    if hasattr(o, 'item'): return _clean(o.item())
    return o
def dump(name, obj): json.dump(_clean(obj), open(D / name, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'), allow_nan=False, default=str)
def num(x):
    try: return None if x is None or (isinstance(x, float) and math.isnan(x)) else x
    except Exception: return x

W = works(); G = groups()
plan = pd.read_csv(ROOT / 'data/corpus_plan.csv').set_index('work_id')
C = {c['work_id']: c for c in json.load(open(SD / 'corpus.json'))}
M = pd.read_csv(ROOT / 'data/mentions.csv', usecols=['pid', 'work_id', 'group_id', 'start', 'end', 'in_siberia', 'form'])
Ms = M[M.in_siberia.astype(str) == 'True']

# ---------- works ----------
wrows = []
for w, r in W.iterrows():
    p = plan.loc[w] if w in plan.index else None
    ia = [x for x in str(p.ia_ids).split(';') if x and x != 'nan'] if p is not None else []
    pg = str(int(float(r.pg_id))) if str(r.pg_id) not in ('', 'nan') and str(r.pg_id).replace('.0', '').isdigit() else ''
    src = [f'https://archive.org/details/{x}' for x in ia] or ([f'https://www.gutenberg.org/ebooks/{pg}'] if pg else [])
    c = C.get(w, {})
    gm = Ms[Ms.work_id == w].group_id.value_counts().head(6)
    wrows.append(dict(id=w, label=r.label, author=r.author, year=int(r.edition_year), place=num(r.edition_place), lang=r.text_language,
                      orig_lang=r.original_language, translation=str(r.is_translation).lower() == 'true', nat=r.nat_group, nat_ru=NAT_RU.get(r.nat_group, r.nat_group),
                      nationality=num(r.nationality), gender=num(r.gender), role=num(r.role), stay=r.stay_type, stay_ru=STAY_RU.get(r.stay_type, r.stay_type),
                      j0=num(r.journey_start), j1=num(r.journey_end), period=r.period, period_ru=PERIOD_RU[r.period], core=bool(r.core), genre=num(r.genre),
                      words=c.get('words_total'), words_sib=c.get('words_siberia'), mentions=c.get('mentions_siberia'), per10k=c.get('mentions_per_10k'),
                      top_groups=[[G.loc[g, 'name_ru'], int(n)] for g, n in gm.items()], sources=src, note=num(p.notes) if p is not None else None))
# заглавия и выходные данные (10c_titles.py → data/titles.csv)
_T = {r['work_id']: r for r in csv.DictReader(open(ROOT / 'data/titles.csv', encoding='utf-8'))} if (ROOT / 'data/titles.csv').exists() else {}
for _w in wrows:
    if _w['id'] in _T: _w.update(title=_T[_w['id']]['title'], title_short=_T[_w['id']]['title_short'], publisher=_T[_w['id']]['publisher'])
dump('works.json', wrows)

# ---------- places ----------
PL = pd.read_csv(ROOT / 'data/places.csv')
PM = pd.read_csv(ROOT / 'data/place_mentions.csv')
pm_pid = PM.groupby('pid').place_id.agg(lambda s: sorted(set(s)))
gm_pid = M[M.group_id.map(G.category).isin(['indigenous', 'generic'])].groupby('pid').group_id.agg(list)
pg_count = collections.defaultdict(collections.Counter)
for pid, pls in pm_pid.items():
    if pid in gm_pid.index:
        for pl in pls: pg_count[pl].update(gm_pid[pid])
prows = []
for r in PL.itertuples():
    d = PM[PM.place_id == r.place_id]
    tw = d.work_id.value_counts().head(8)
    prows.append(dict(id=r.place_id, name=r.label_ru, lat=float(r.lat), lon=float(r.lon), region=r.region, sib=str(r.in_siberia) == 'True', type=r.type,
                      coord=r.coord_source, mentions=int(len(d)), works=int(d.work_id.nunique()), top_works=[[w, int(n)] for w, n in tw.items()],
                      groups=[[G.loc[g, 'name_ru'], int(n)] for g, n in pg_count[r.place_id].most_common(6)]))
dump('places.json', prows)

# ---------- routes: путешествия по data/journeys.csv (07g) ----------
# Линией на карте рисуются только маршруты, восстановленные по тексту или проверенные экспертом (method='manual').
# Черновики (method='draft') показываются как список остановок для проверки, но не как путь.
J = pd.read_csv(ROOT / 'data/journeys.csv'); PLi = PL.set_index('place_id')
routes = []
for w, d in J.groupby('work_id', sort=False):
    d = d.sort_values('seq'); st = d.status.iloc[0]
    routes.append(dict(work=w, method='draft' if st == 'draft' else 'manual', status=st,
                       stops=[[s.place_id, PLi.at[s.place_id, 'label_ru'], round(float(PLi.at[s.place_id, 'lon']), 3), round(float(PLi.at[s.place_id, 'lat']), 3),
                               s.evidence_pid if isinstance(s.evidence_pid, str) and s.evidence_pid else None,
                               s.confidence if isinstance(s.confidence, str) else ('not_found_in_text' if s.note == 'not_found_in_text' else 'text')] for s in d.itertuples()]))
dump('routes.json', routes)

# ---------- география книги: какие места и сколько раз упомянуты (не путь!) ----------
PMb = pd.read_csv(ROOT / 'data/place_mentions.csv')
bookgeo = {w: [[p, int(n)] for p, n in d.place_id.value_counts().items()] for w, d in PMb.groupby('work_id')}
dump('bookgeo.json', bookgeo)

# ---------- groups ----------
AREAS = {  # схематичные ареалы около 1900 г.: [долгота, широта, rx°, ry°]; по этнографическим картам, только для ориентира
 'khanty': [[70, 62, 8, 3.5]], 'mansi': [[62, 61.5, 2.5, 2.5]], 'selkup': [[82, 59.5, 4, 2], [83, 65.5, 3, 1.5]], 'ket': [[88, 62.5, 1.5, 2.5]],
 'samoyedic': [[85, 70, 25, 3.5]], 'nenets': [[72, 68, 9, 2.5]], 'kamas': [[95, 55.3, 1.2, 0.7]], 'evenki_even': [[112, 60, 20, 7], [150, 62, 8, 3]],
 'sakha': [[125, 64, 11, 5]], 'buryat': [[108, 52.5, 5, 2.3]], 'chukchi': [[175, 67, 9, 2.6]], 'koryak': [[163, 61.5, 5, 2.5]],
 'itelmen_kamchadal': [[157, 56, 2, 3]], 'yukaghir': [[152, 67.5, 5, 2]], 'nivkh': [[141.5, 53, 2, 1.5]], 'ainu': [[142.7, 47, 1, 1.5]],
 'nanai_amur': [[136, 49, 4, 1.6]], 'tuvan': [[94, 51.5, 4, 1.4]], 'altai_kalmyk': [[87.5, 50.8, 2.8, 1.5]], 'kazakh_kirghiz': [[70, 49, 12, 4]], 'kyrgyz': [[75, 41.5, 4, 1.6]],
 'siberian_tatar': [[71, 57, 8, 2]], 'mongol': [[103, 47, 10, 3]],
}
Wsib = {w['id']: w['words_sib'] or 0 for w in wrows}
den = pd.read_csv(R / 'ngram_denominators.csv'); dec_words = den.groupby('decade').words_siberia.sum()
NG = pd.read_csv(R / 'ngram_ethnonyms.csv')
COL = pd.read_csv(R / 'collocations_by_group.csv')
DG = pd.read_csv(R / 'discourse_by_group.csv')
EA = pd.read_csv(ROOT / 'data/expert_annotations_v04.csv'); EA = EA[EA.pol != 'invalid']
POL = {'neg': 'отрицательная', 'pos': 'положительная', 'amb': 'амбивалентная', 'neu': 'нейтральная'}
FORMS = M.groupby('group_id').form.agg(lambda s: [f for f, _ in collections.Counter(s).most_common(8)])
grows = []
for g, r in G.iterrows():
    d = Ms[Ms.group_id == g]
    if len(d) < 20: continue
    ng = NG[NG.group_id == g].groupby('decade').mentions.sum()
    series = [[int(dc), int(ng.get(dc, 0)), round(float(ng.get(dc, 0)) / float(dec_words[dc]) * 1e6, 1)] for dc in dec_words.index if dec_words[dc] > 30000]
    byw = d.work_id.value_counts()
    authors = sorted(([w, int(n), round(n / max(1, Wsib.get(w, 1)) * 1e4, 1)] for w, n in byw.items() if Wsib.get(w, 0) > 5000), key=lambda x: -x[2])[:12]
    col = {lg: [[c.collocate, int(c.f_xy), float(c.logdice), c.example_pid] for c in COL[(COL.slice == lg) & (COL.group_id == g)].head(15).itertuples()] for lg in ('en', 'fr', 'de')}
    disc = [[x.discourse_ru, round(100 * x.share, 1), round(100 * x.lo, 1), round(100 * x.hi, 1)] for x in DG[DG.group_id == g].itertuples()]
    # оценки (pol, frame, stereotype) — предварительная разметка языковой моделью: в публичные данные не выгружаются до экспертной проверки (решение 02.12.2026)
    quotes = [dict(work=q.work, pid=q.pid, text=str(q.context)[:420])
              for q in EA[EA.group_id == g].sort_values('pol').itertuples()][:8]
    places = sorted(((p['name'], dict(p['groups']).get(r.name_ru, 0)) for p in prows if dict(p['groups']).get(r.name_ru)), key=lambda x: -x[1])[:8]
    grows.append(dict(id=g, name=r.name_ru, name_en=r.name_en, category=r.category, family=num(r.language_family), sub=num(r.subcategory), note=num(r.note),
                      mentions=int(len(d)), works=int(d.work_id.nunique()), forms=FORMS.get(g, []), areas=AREAS.get(g, []), series=series,
                      authors=authors, by_work=[[w, int(n)] for w, n in byw.items()], collocations=col, discourses=disc, quotes=quotes, places=places))
dump('groups.json', sorted(grows, key=lambda x: (x['category'] != 'indigenous', -x['mentions'])))

# ---------- networks ----------
NET = json.load(open(SD / 'research/relation_networks_by_period.json'))
IN = json.load(open(SD / 'research/intertext_network.json'))
dump('networks.json', dict(periods=NET, intertext=IN))

# ---------- analytics ----------
A = {}
A['discourse'] = pd.read_csv(R / 'discourse_prevalence.csv').to_dict(orient='records')
A['discourse_examples'] = json.load(open(SD / 'research/discourse.json'))['examples']
mk = pd.read_csv(R / 'ngram_markers.csv')
A['markers'] = mk[mk.text_language == 'en'].groupby(['decade', 'marker'])['count'].sum().reset_index().to_dict(orient='records')
A['marker_words'] = {int(k): int(v) for k, v in den[den.text_language == 'en'].groupby('decade').words_siberia.sum().items()}
A['expert'] = pd.read_csv(R / 'expert_v04_estimates.csv').to_dict(orient='records')
A['models'] = pd.read_csv(R / 'expert_v04_models.csv').to_dict(orient='records')
A['relations_manual'] = pd.read_csv(R / 'expert_v04_relation_profile.csv').to_dict(orient='records')
T = json.load(open(SD / 'research/topics.json')); A['topics'] = dict(words=T['top_words'], labels=T['label_ru'], shares=T['shares'])
A['keyness'] = pd.read_csv(R / 'keyness.csv').groupby('contrast').head(25).to_dict(orient='records')
A['quality'] = json.load(open(ROOT / 'dash_data/quality.json'))['rows']
A['routes_validation'] = pd.read_csv(R / 'routes_auto_validation.csv').to_dict(orient='records')
JEv = pd.read_csv(ROOT / 'validation/journeys_eval.csv'); JEv = JEv[JEv.method == 'travel_evidence_v1']
A['journeys_eval'] = dict(n=int(len(JEv)), precision=round(float(JEv.hit.sum() / JEv.pred.sum()), 3), recall=round(float(JEv.hit.sum() / JEv.gold.sum()), 3), tau=round(float(JEv.tau.median()), 2))
A['summary'] = {k: v for k, v in json.load(open(SD / 'summary.json')).items() if not isinstance(v, (dict, list))}
A['citations'] = pd.read_csv(R / 'intertext_nodes.csv').head(25)[['label', 'kind', 'cited_by']].to_dict(orient='records')
dump('analytics.json', A)
shutil.copy(SD / 'research/ngram_en.json', D / 'ngram_en.json')
RU = pd.read_csv(R / 'reuse_with_discourse.csv')
Pt = {}
for l in open(ROOT / 'corpus/paragraphs.jsonl', encoding='utf-8'):
    x = json.loads(l); Pt[x['pid']] = x['text']
RP = pd.read_csv(ROOT / 'analysis/results/text_reuse_passages.csv')
reuse = []
for r in RP.itertuples():
    bp = r.pid_a if r.borrower == r.work_a else r.pid_b; sp = r.pid_b if bp == r.pid_a else r.pid_a
    kind = 'цитата с указанием автора' if r.acknowledged_in_paragraph else ('цитата в кавычках' if r.kind == 'shared_quotation' else 'совпадение без указания источника')
    reuse.append(dict(b=r.borrower, s=r.source, kind=kind, n=int(r.shared_8grams), bp=bp, sp=sp, bt=Pt.get(bp, '')[:260], st=Pt.get(sp, '')[:260]))
dump('reuse.json', sorted(reuse, key=lambda x: -x['n']))

# ---------- texts ----------
# v0.6: в texts/<id>.json абзацы лежат так, как в источнике (по частям), чтобы читалка показывала отметки страниц и якоря:
#   t / h / n — текст, заголовок, сноска; у склеенного абзаца здесь только головная часть;
#   c — продолжение после разрыва страницы, [6] — номер головного абзаца (читалка и поиск склеивают их);
#   x — служебная строка (колонтитул, указатель, оглавление); b — служебный текст оцифровщика.
# Упоминания посчитаны по склеенному тексту и раскладываются по частям (смещения — внутри части).
mm = collections.defaultdict(list)
for r in M.itertuples(): mm[r.pid].append([int(r.start), int(r.end), r.group_id])
REC = {}
for l in open(ROOT / 'corpus/paragraphs.jsonl', encoding='utf-8'):
    x = json.loads(l)
    if x.get('parts'): REC[x['pid']] = x
part_spans = collections.defaultdict(list)
for pid, x in REC.items():
    wid = x['work_id']
    for a, b, g in mm.pop(pid, []):
        for n, s0, s1 in x['parts']:
            if s0 <= a < s1 or n == x['parts'][-1][0]:
                part_spans[f'{wid}_p{n}'].append([a - s0, min(b, s1) - s0, g])
                break
cur, buf = None, []
def flush():
    if cur: json.dump(dict(id=cur, p=buf), open(TX / f'{cur}.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
HEADREG = {}
for l in open(ROOT / 'corpus/paragraphs.jsonl', encoding='utf-8'):
    x = json.loads(l)
    if x['work_id'] != cur: flush(); cur, buf = x['work_id'], []
    n = x['pid'].rsplit('_p', 1)[1]
    if x['type'] in ('text', 'heading', 'note'):
        HEADREG[x['pid']] = (x['region'], 1 if x['in_siberia'] else 0)
        buf.append([n, x['type'][0], x['region'], 1 if x['in_siberia'] else 0, x.get('frag', x['text']), mm.get(x['pid'], []) + part_spans.get(x['pid'], [])])
    elif x['type'] == 'cont':
        reg, sib = HEADREG.get(x['head'], (x.get('region'), 0))
        buf.append([n, 'c', reg, sib, x['text'], part_spans.get(x['pid'], []), x['head'].rsplit('_p', 1)[1]])
    elif x['type'] in ('aux', 'boiler'):
        buf.append([n, 'x' if x['type'] == 'aux' else 'b', x.get('region'), 1 if x.get('in_siberia') else 0, x['text'], []])
flush()
print('works', len(wrows), 'groups', len(grows), 'places', len(prows), 'routes', len(routes))
