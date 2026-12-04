#!/usr/bin/env python3
"""Сбор новых исследований по теме проекта: OpenAlex + Semantic Scholar + Crossref.

Запуск: python3 pipeline/literature/harvest.py   (из корня репозитория)
Ключи берутся из переменных окружения (секреты GitHub):
  OPENALEX_API_KEY (или OPENALEX_KEY), S2_API_KEY (или SEMANTIC_SCHOLAR_API_KEY, SEMANTIC_SCHOLAR_KEY).
Без ключей скрипт тоже работает, но с меньшим дневным лимитом OpenAlex.

Пишет:
  data/research.json            — записи, прошедшие правила (rules.py), с датой добавления
  data/research/feed*.xml       — RSS: общая лента, по книгам корпуса, по народам, по темам
  pipeline/literature/LAST_RUN.md — отчёт о прогоне (сколько найдено, какие источники ответили)
Исключения вручную: pipeline/literature/exclude.txt (DOI по одному в строке).
"""
import datetime as dt
import difflib
import html
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from email.utils import format_datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import rules as R  # noqa: E402
import classifier as C  # noqa: E402
import normalize as N  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "data"
OUT = DATA / "research.json"
FEEDS = DATA / "research"
HERE = Path(__file__).parent
SINCE = os.environ.get("RESEARCH_SINCE", "2021-01-01")
SITE = "https://iter-sibiricum.ru/"
MAILTO = "pavel.alekseev.gasu@gmail.com"
UA = f"IterSibiricum-literature/1.0 (+{SITE}; mailto:{MAILTO})"
OA_KEY = os.environ.get("OPENALEX_API_KEY") or os.environ.get("OPENALEX_KEY") or ""
S2_KEY = os.environ.get("S2_API_KEY") or os.environ.get("SEMANTIC_SCHOLAR_API_KEY") or os.environ.get("SEMANTIC_SCHOLAR_KEY") or ""
try:
    from zoneinfo import ZoneInfo
    TODAY = dt.datetime.now(ZoneInfo("Asia/Barnaul")).date().isoformat()  # прогон в понедельник утром по Барнаулу
except Exception:  # noqa: BLE001
    TODAY = dt.date.today().isoformat()
LOG = {"openalex": {"ok": 0, "fail": 0}, "s2": {"ok": 0, "fail": 0}, "crossref": {"ok": 0, "fail": 0}, "notes": []}

# Поисковые запросы (OpenAlex ищет по названию, аннотации и полному тексту; отбор делают правила)
QUERIES = [
    "siberia travelogue", "siberia travelers", "siberia travellers", "siberia travel writing", "siberia journey 19th century",
    "siberia foreign travelers", "siberia expedition 18th century", "image of siberia", "representations of siberia",
    "siberia exile 19th century", "trans-siberian railway travel", "great siberian way", "kazakh steppe travelogue",
    "altai travelers", "siberian indigenous peoples travel accounts", "asiatic russia travel",
    "травелог сибирь", "сибирь иностранные путешественники", "образ сибири", "путешественники сибирь xix",
    "Sibirien Reisebericht", "Sibirien Reise 19. Jahrhundert", "Sibérie récit de voyage", "voyageurs en Sibérie",
    "Syberia podróż", "relacje z podróży Syberia", "zesłańcy Syberia", "Siberia viaggio",
]
# Журналы (OpenAlex Source ID, проверены 03.12.2026): все статьи с 2021 г., затем те же правила
JOURNALS = ["S2764794316", "S109620622", "S4210173922", "S33952821", "S4210172608", "S3127539", "S117819788", "S101084935",
            "S31796329", "S4210235700", "S4210187906", "S4210171104", "S4210182473", "S4210208048"]
S2_QUERIES = ['siberia + (travelogue | "travel writing" | travelers | travellers)', 'siberia + (journey | expedition) + century',
              '(siberia | siberian) + (image | representation | perception)', '"trans-siberian" + travel', '"kazakh steppe" + (travel | travelogue)']


# ---------------- сеть ----------------
START = time.time()
BUDGET = float(os.environ.get("RESEARCH_BUDGET_MIN", "40")) * 60  # общий лимит на опрос источников
DEAD = {}  # источник → число неудач подряд; после 6 подряд источник пропускается до конца прогона


def fetch(url, headers=None, tries=4, src="openalex"):
    global OA_KEY
    if DEAD.get(src, 0) >= 6:
        return None
    if time.time() - START > BUDGET and src != "crossref":
        raise QuotaError(src)
    h = {"User-Agent": UA, "Accept": "application/json"}
    h.update(headers or {})
    for i in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=h), timeout=40) as r:
                LOG[src]["ok"] += 1
                DEAD[src] = 0
                return json.loads(r.read().decode("utf-8"))
        except urllib.error.HTTPError as e:
            body = e.read().decode("utf-8", "replace")[:300]
            if e.code == 404:
                return None
            if src == "openalex" and e.code in (401, 403) and OA_KEY:
                LOG["notes"].append(f"OpenAlex не принял ключ (HTTP {e.code}): дальше без ключа")
                OA_KEY = ""
                url = re.sub(r"([?&])api_key=[^&]*&?", r"\1", url)
                continue
            if e.code == 429 and "every 5 minutes" in body.lower() and time.time() - START + 310 < BUDGET:
                LOG["notes"].append(f"{src}: новый ключ — лимит $0.10 за 5 минут, пауза")
                time.sleep(305)
                continue
            if e.code == 429 and ("budget" in body.lower() or "upgrade" in body.lower()):
                LOG["notes"].append(f"{src}: дневной лимит исчерпан ({body[:120]})")
                LOG[src]["fail"] += 1
                raise QuotaError(src)
            if e.code in (400, 401, 403):
                LOG["notes"].append(f"{src}: HTTP {e.code} {body[:120]}")
                break
            wait = float(e.headers.get("Retry-After") or 2 ** i * 2)
            time.sleep(min(wait, 15))
        except Exception as e:  # noqa: BLE001 — сеть: повторяем
            LOG["notes"].append(f"{src}: {type(e).__name__}")
            time.sleep(2 ** i)
    LOG[src]["fail"] += 1
    DEAD[src] = DEAD.get(src, 0) + 1
    if DEAD[src] == 6:
        LOG["notes"].append(f"{src}: 6 неудач подряд, источник пропущен до конца прогона")
    return None


class QuotaError(Exception):
    pass


def oa_url(path, **p):
    if OA_KEY:
        p["api_key"] = OA_KEY
    return "https://api.openalex.org/" + path + "?" + urllib.parse.urlencode(p, safe=":|,*")


OA_SELECT = "id,doi,title,publication_year,publication_date,language,type,authorships,primary_location,abstract_inverted_index,open_access,biblio"
OA_TYPES = "article|book|book-chapter|review"


def oa_list(max_pages=2, **params):
    out, cursor = [], "*"
    for _ in range(max_pages):
        d = fetch(oa_url("works", per_page=200, cursor=cursor, select=OA_SELECT, **params))
        if not d:
            break
        out += d.get("results", [])
        cursor = (d.get("meta") or {}).get("next_cursor")
        if not cursor:
            break
        time.sleep(0.15)
    return out


# ---------------- нормализация ----------------
def inv_abstract(ix):
    if not ix:
        return ""
    pos = {}
    for w, ps in ix.items():
        for p in ps:
            pos[p] = w
    return " ".join(pos[k] for k in sorted(pos))


def clean(t):
    t = re.sub(r"<[^>]+>", " ", html.unescape(html.unescape(t or "")))  # сначала раскодировать, потом снять теги
    t = re.sub(r"^\s*(abstract|аннотация|резюме|summary)[.:]?\s+", "", t.strip(), flags=re.I)
    return re.sub(r"\s+", " ", t).strip()


def guess_lang(t):
    if not t:
        return ""
    letters = re.findall(r"[^\W\d_]", t)
    if not letters:
        return ""
    cyr = sum(1 for c in letters if "Ѐ" <= c <= "ӿ")
    if cyr / len(letters) > 0.3:
        return "kk" if re.search(r"[әғқңөұүһі]", t, re.I) else "ru"
    n = len(letters)
    if len(re.findall(r"[가-힯]", t)) > 0.2 * n:
        return "ko"
    if len(re.findall(r"[぀-ヿ]", t)) > 0.2 * n:
        return "ja"
    if len(re.findall(r"[一-鿿]", t)) > 0.3 * n:
        return "zh"
    low = " " + t.lower() + " "
    score = {
        "pl": len(re.findall(r"[ąęłńśźż]", low)) + 2 * len(re.findall(r" (się|oraz|jest|które|przez|na|w|z) ", low)),
        "de": len(re.findall(r"[äöüß]", low)) + 2 * len(re.findall(r" (der|die|und|das|mit|von|im|ist) ", low)),
        "fr": len(re.findall(r"[éèêàç]", low)) + 2 * len(re.findall(r" (les|des|une|est|dans|du|et) ", low)),
        "it": 2 * len(re.findall(r" (della|degli|nel|che|il|gli|una) ", low)),
        "en": 2 * len(re.findall(r" (the|and|of|in|is|to|with) ", low)),
        "tr": len(re.findall(r"[ğış]", low)) + 2 * len(re.findall(r" (ve|bir|bu|ile|için|olarak) ", low)),
    }
    best = max(score, key=score.get)
    return best if score[best] > 0 else ""


def surname(name):
    name = re.sub(r"\s+", " ", name or "").strip()
    if "," in name:
        return name.split(",")[0].strip()
    parts = name.split(" ")
    return parts[-1] if parts else ""


def from_openalex(w):
    doi = (w.get("doi") or "").lower().replace("https://doi.org/", "")
    loc = w.get("primary_location") or {}
    src = loc.get("source") or {}
    b = w.get("biblio") or {}
    authors = [a.get("author", {}).get("display_name", "") for a in (w.get("authorships") or [])]
    authors = [a for a in authors if a and not re.search(r"independent researcher|editors?$|^jras", a, re.I)]
    ab = clean(inv_abstract(w.get("abstract_inverted_index")))
    pages = "–".join(x for x in [b.get("first_page"), b.get("last_page")] if x)
    return {
        "doi": doi, "oa": (w.get("id") or "").replace("https://openalex.org/", ""), "title": clean(w.get("title") or ""),
        "year": w.get("publication_year"), "date": w.get("publication_date") or "", "type": w.get("type") or "",
        "lang_oa": w.get("language") or "", "authors": authors, "venue": src.get("display_name") or "",
        "vol": b.get("volume") or "", "issue": b.get("issue") or "", "pages": pages,
        "oa_url": (w.get("open_access") or {}).get("oa_url") or "", "abstracts": [{"l": guess_lang(ab), "t": ab, "s": "OpenAlex"}] if len(ab) > 80 else [],
    }


def from_s2(p):
    ext = p.get("externalIds") or {}
    doi = (ext.get("DOI") or "").lower()
    ab = clean(p.get("abstract") or "")
    j = p.get("journal") or {}
    return {
        "doi": doi, "s2": p.get("paperId") or "", "title": clean(p.get("title") or ""), "year": p.get("year"),
        "date": p.get("publicationDate") or "", "type": "article" if "JournalArticle" in (p.get("publicationTypes") or []) else "",
        "authors": [a.get("name", "") for a in (p.get("authors") or []) if a.get("name")], "venue": j.get("name") or p.get("venue") or "",
        "vol": j.get("volume") or "", "pages": (j.get("pages") or "").replace("-", "–"),
        "abstracts": [{"l": guess_lang(ab), "t": ab, "s": "Semantic Scholar"}] if len(ab) > 80 else [],
    }


def merge(a, b):
    for k, v in b.items():
        if k == "abstracts":
            a.setdefault("abstracts", [])
            a["abstracts"] += v
        elif v and not a.get(k):
            a[k] = v
    return a


# ---------------- источники ----------------
def harvest_openalex(pool, project):
    flt = f"from_publication_date:{SINCE},type:{OA_TYPES}"
    try:
        for q in QUERIES:
            for w in oa_list(max_pages=2, search=q, filter=flt):
                add(pool, from_openalex(w), "q")
        for i in range(0, len(JOURNALS), 5):
            src = "|".join(JOURNALS[i:i + 5])
            for w in oa_list(max_pages=8, filter=f"primary_location.source.id:{src},{flt}"):
                add(pool, from_openalex(w), "journal")
        # кто цитирует статьи проекта
        ids = []
        for p in project:
            if p.get("doi") and not p["doi"].startswith("10.5281/"):
                d = fetch(oa_url("works/doi:" + p["doi"], select="id"))
                if d and d.get("id"):
                    ids.append(d["id"].replace("https://openalex.org/", ""))
        if ids:
            for w in oa_list(max_pages=3, filter=f"cites:{'|'.join(ids)},from_publication_date:{SINCE}"):
                add(pool, from_openalex(w), "cites")
        # имена авторов корпуса (без фамилий-омонимов)
        for name in sorted(corpus_surnames()):
            for q in [f'"{name}" Siberia'] + [f'"{ru}" Сибирь' for ru in R.NAMES_RU.get(name, [])]:
                for w in oa_list(max_pages=1, search=q, filter=flt):
                    add(pool, from_openalex(w), "author")
    except QuotaError:
        pass


def harvest_s2(pool):
    h = {"x-api-key": S2_KEY} if S2_KEY else {}
    fields = "title,year,externalIds,abstract,authors,venue,journal,publicationTypes,publicationDate"
    try:
        for q in S2_QUERIES:
            token = None
            for _ in range(2):
                p = {"query": q, "publicationDateOrYear": SINCE[:4] + ":", "fields": fields}
                if token:
                    p["token"] = token
                d = fetch("https://api.semanticscholar.org/graph/v1/paper/search/bulk?" + urllib.parse.urlencode(p), h, src="s2")
                time.sleep(1.1)
                if not d:
                    break
                for x in d.get("data") or []:
                    add(pool, from_s2(x), "s2")
                token = d.get("token")
                if not token:
                    break
    except QuotaError:
        pass


def crossref(rec):
    d = fetch(f"https://api.crossref.org/works/{urllib.parse.quote(rec['doi'])}?mailto={MAILTO}", src="crossref")
    time.sleep(0.12)
    if not d:
        return
    m = d.get("message") or {}
    titles = [clean(t) for t in (m.get("title") or []) + (m.get("original-title") or []) if t]
    caps = lambda x: sum(c.isupper() for c in x) > 0.6 * max(1, sum(c.isalpha() for c in x))
    for t in titles:
        if caps(rec["title"]) and not caps(t) and R.norm_title(t) == R.norm_title(rec["title"]):
            rec["title"] = t  # в OpenAlex заглавие прописными, в Crossref — обычным регистром
    for t in titles:
        if R.norm_title(t) != R.norm_title(rec["title"]) and guess_lang(t) != guess_lang(rec["title"]):
            rec.setdefault("title_alt", t)
    raw = m.get("abstract") or ""
    parts = re.findall(r"<jats:abstract([^>]*)>(.*?)</jats:abstract>", raw, re.S) or ([("", raw)] if raw else [])
    for attrs, txt in parts:
        lm = re.search(r'xml:lang="([A-Za-z]+)', attrs)
        lang = lm.group(1).lower() if lm else ""
        t = clean(txt)
        if len(t) > 80:
            rec.setdefault("abstracts", []).append({"l": (lang or guess_lang(t))[:2], "t": t, "s": "Crossref"})
    ct = [clean(x) for x in (m.get("container-title") or []) if x]
    typ = m.get("type") or ""
    if typ in ("book-chapter", "book-section", "book-part"):
        rec["type"] = "book-chapter"
        if ct:
            rec["book"] = ct[0]  # заглавие книги-хозяина
    elif typ in ("book", "monograph", "edited-book"):
        rec["type"] = "book"
    elif typ == "proceedings-article":
        rec["type"] = "proceedings"
        if ct:
            rec["book"] = ct[0]
    if ct and (not rec.get("venue") or N.JUNK_VENUE.search(rec["venue"]) or N.EBOOKS.search(rec["venue"])) and rec.get("type") not in ("book-chapter", "book"):
        rec["venue"] = ct[0]
    if m.get("publisher"):
        rec["publisher"] = clean(m["publisher"])
    if m.get("publisher-location"):
        rec["pubplace"] = clean(m["publisher-location"])
    eds = [" ".join(x for x in (e.get("given"), e.get("family")) if x) for e in (m.get("editor") or [])]
    if eds:
        rec["editors"] = eds[:6]
    if m.get("ISSN"):
        rec["issn"] = m["ISSN"][0]
    for k_out, k_in in (("vol", "volume"), ("issue", "issue"), ("pages", "page")):
        if not rec.get(k_out) and m.get(k_in):
            rec[k_out] = str(m[k_in]).replace("-", "–")
    rec["cr"] = 2


# ---------------- корпус и правила ----------------
WORKS = json.loads((DATA / "works.json").read_text("utf-8"))
PUBS = json.loads((DATA / "publications.json").read_text("utf-8"))
BY_LAST = {}
for w in WORKS:
    b = w.get("bib") or {}
    if b.get("last"):
        BY_LAST.setdefault(b["last"], []).append(w)


# Места газеттира (только Сибирь и Степной край): русское и английское название, с падежными окончаниями
PLACES = [x for x in json.loads((DATA / "places.json").read_text("utf-8")) if x.get("sib") is True]
_EN = (ROOT / "assets" / "i18n-en.js").read_text("utf-8")
PLACE_SKIP = {"tara", "kurgan", "ket", "ob", "lena", "vitim", "markovo", "ayan", "om_colonies", "listvyanka", "kachug", "tymskoye", "zhigalovo"}
PLACE_EXTRA = {"baikal": ["Baikal", "Байкал"], "yenisei": ["Yenisei", "Yenisey", "Енисе"], "lena": ["Lena River", "р. Лен", "реки Лен"],
               "ob": ["Ob River", "реки Оби", "р. Обь"], "kamchatka": ["Kamchat", "Камчат"], "yakutsk": ["Yakutsk", "Якутск"],
               "kiakhta": ["Kiakhta", "Kyakhta", "Kjachta", "Кяхт"], "verkhneudinsk": ["Ulan-Ude", "Улан-Удэ"], "obdorsk": ["Salekhard", "Салехард"],
               "berezov": ["Berezov", "Beryozov", "Березов"], "amur": ["Amur", "Амур"], "sakhalin": ["Sakhalin", "Сахалин"]}


def _place_rx(p):
    names = []
    for n in [p["name"]] + [m.group(1) for m in [re.search(r'"' + re.escape(p["name"]) + r'"\s*:\s*"([^"]*)"', _EN)] if m]:
        for part in re.split(r"[()/]", n):
            part = re.sub(r"^(р\.|оз\.|о\.|мыс)\s+|\s+(River|Island|Sea|Lake)$|^Lake\s+", "", part.strip())
            if len(part) >= 4 and not re.search(r"колони|colonies|Steppe region|Степной край", part):
                names.append(part)
    names += PLACE_EXTRA.get(p["id"], [])
    pats = []
    for n in dict.fromkeys(names):
        n = n.replace("ё", "е")
        if re.search(r"[а-я]", n, re.I) and len(n) > 5:
            pats.append(re.escape(n[:-1] if n[-1] in "аеиоуыьяй" else n))  # Тюмень → Тюмен(и), Берёзово → Березов(а)
        else:
            pats.append(re.escape(n) + (r"(?:а|е|у|ом|ой|ы|ий|ая|ое|ого)?\b" if len(n) <= 5 else ""))
    return re.compile(r"(?<![\w-])(?:" + "|".join(pats) + r")", re.I) if pats else None


PLACE_RX = {p["id"]: _place_rx(p) for p in PLACES if p["id"] not in PLACE_SKIP or p["id"] in PLACE_EXTRA}


PLACE_STOP = re.compile(r"(?i)(\b[\w-]+ (state |national research |pedagogical |polytechnic )?university\b|\buniversity of [\w-]+|"
                        r"\b[\w-]+ (государственн\w+|национальн\w+|педагогическ\w+) (\w+ )?университет\w*|университет\w* [\w-]+|"
                        r"(state )?archives? of [\w-]+( oblast| region| krai)?|[\w-]+ (oblast|regional) (state )?archive|"
                        r"государственн\w+ архив\w* [\w-]+ (области|края)|архив\w* [\w-]+ области|"
                        r"[\w-]+ (scientific )?library|научн\w+ библиотек\w*( [\w-]+)*? (университет\w*)?|"
                        r"[\w-]+ (collection|museum|музе\w*)|"
                        r"(first|second|1st|2nd|great northern)? ?kamchatka expedition\w*|(первой|второй|перв\w+|втор\w+) камчатск\w+ экспедиц\w+|камчатск\w+ экспедиц\w+)")


# Ручные поправки связей: {doi: {"works": [...], "groups": [...], "places": [...]}} — заменяют найденное автоматически
OVERRIDE = {k: v for k, v in json.loads((HERE / "links_override.json").read_text("utf-8")).items() if not k.startswith("_")} if (HERE / "links_override.json").exists() else {}


def link_places(text):
    t = PLACE_STOP.sub(" ", text.replace("ё", "е").replace("Ё", "Е"))
    return [pid for pid, x in PLACE_RX.items() if x and x.search(t)]


def corpus_surnames():
    return {s for s in BY_LAST if s not in R.AMBIG and len(s) > 3}


LAT2CYR = {"A": "А", "B": "Б", "C": "КЧ", "D": "Д", "E": "ЭЕ", "F": "Ф", "G": "ГД", "H": "ХГ", "I": "И", "J": "ДЮЖ", "K": "К", "L": "Л",
           "M": "М", "N": "Н", "O": "О", "P": "П", "R": "Р", "S": "СШ", "T": "Т", "U": "У", "V": "В", "W": "УВ", "Y": "Й"}


def link_works(text):
    found = set()
    for last, ws in BY_LAST.items():
        pats = [re.escape(last)] + [re.escape(x) for x in R.NAMES_RU.get(last, [])]
        if last not in R.AMBIG and len(last) >= 8:
            pats.append(re.escape(last[:-2]))  # опечатки в окончании: Leroy-Beaulier
        if last.replace("é", "e") != last:
            pats.append(re.escape(last.replace("é", "e")))
        m = re.search(r"(?<![\w-])(" + "|".join(pats) + r")(?![\w-])" if last in R.AMBIG else r"(?<![\w-])(" + "|".join(pats) + r")", text, re.I)
        if not m:
            continue
        persons = {}
        for w in ws:
            persons.setdefault(re.sub(r"\W", "", (w.get("bib") or {}).get("first", "")).lower(), []).append(w)
        need_check = last in R.AMBIG or len(persons) > 1 or len(ws) > 1
        for first, pw in persons.items():
            if not need_check:
                found |= {w["id"] for w in pw}
                continue
            fn = (pw[0].get("bib") or {}).get("first", "") or ""
            ini = fn[:1].upper()
            several = len(pw) > 1  # несколько книг одного автора: нужна книга, а не только имя
            words = [x for x in re.findall(r"[A-Za-zÀ-ž]{5,}", pw[0].get("title_short") or "")[:4] if x.lower() not in ("siberia", "through", "across", "journey", "travels")]
            ok = False
            for mm in re.finditer(r"(?<![\w-])(" + "|".join(pats) + r")(?![\w-])", text, re.I):
                before = text[max(0, mm.start() - 30):mm.start()]
                if ini and (re.search(r"\b" + re.escape(fn.split()[0]) + r"\b", before) if fn else False):
                    ok = True
                else:
                    seq = re.search(r"((?:[A-ZА-ЯЁ][a-zа-яё]{0,2}\.\s*){1,3})$", before)  # «G. F. » — первый инициал решает
                    if ini and seq and seq.group(1).strip()[:1].upper() in (ini + LAT2CYR.get(ini, "")):
                        ok = True
            if not ok and words and sum(1 for x in words if x.lower() in text.lower()) >= 2:
                ok = True
            if ok and several:
                # из нескольких книг — только те, чьё заглавие названо
                hit = [w for w in pw if sum(1 for x in re.findall(r"[A-Za-zÀ-ž]{5,}", w.get("title_short") or "")[:5]
                                            if x.lower() not in ("siberia", "through", "across", "journey", "travels", "russia") and x.lower() in text.lower()) >= 1]
                found |= {w["id"] for w in hit}
            elif ok:
                found |= {w["id"] for w in pw}
    return sorted(found)


def is_source_reprint(rec):
    if rec.get("type") not in ("book", "book-chapter") and "ebooks" not in (rec.get("venue") or "").lower():
        return False
    names = " ".join(rec.get("authors") or [])
    if R.HISTORICAL_AUTHORS.search(names):
        return True
    for a in rec.get("authors") or []:
        s = surname(a)
        for w in BY_LAST.get(s, []):
            fn = ((w.get("bib") or {}).get("first") or "").split()
            if fn and re.search(r"\b" + re.escape(fn[0][:1]), a):
                return True
    return False


def judge(rec, project_dois, cites_project):
    t, ab = rec["title"] + " " + rec.get("title_alt", ""), " ".join(a["t"] for a in rec.get("abstracts", []))
    if not rec.get("doi"):
        return "нет DOI"
    if rec.get("year") and int(rec["year"]) < int(SINCE[:4]):
        return "раньше периода"
    if rec["doi"] in project_dois:
        return ""
    if N.is_review(rec) or rec.get("type") == "review":
        return "рецензия"
    if R.NEG.search(t):
        return "естественные науки, туризм и т. п."
    if R.OFFTOPIC.search(t):
        return "вне темы (искусство, фольклор, советский период и т. п.)"
    if rec.get("type") in ("book-chapter", "book") and not rec.get("authors"):
        return "глава без авторов"
    if is_source_reprint(rec):
        return "переиздание первоисточника"
    geo_t = R.GEO.search(t)
    if cites_project and (geo_t or R.GEO.search(ab)):
        return ""
    if not geo_t:
        return "нет Сибири в названии"
    if re.search(r"\b20[0-2]\d\b", t) or R.LATE.search(t):
        return "о современности"
    yrs = [int(y) for y in re.findall(r"\b(1[5-9]\d\d)\b", t)]
    if yrs and min(yrs) > 1930:
        return "позже периода корпуса"
    hist = R.HIST.search(t) or R.HIST.search(ab[:2000])
    # в названии — жанр путевого текста; или тема путешествия/ссылки/экспедиции в названии + исторический маркер;
    # по аннотации — только явное «путешественник / травелог / путевые записки» + исторический маркер
    if R.TRAVELOGUE.search(t) or (R.TRAVEL.search(t) and hist) or (R.TRAVELOGUE.search(ab[:2000]) and hist):
        return ""
    if R.IMAGE.search(t) and hist and (R.OUTSIDER.search(t) or R.OUTSIDER.search(ab[:2000])):
        return ""
    if link_works(t):
        return ""
    return "нет темы путешествия или образа"


# ---------------- пул и сборка ----------------
def key_of(rec):
    return rec.get("doi") or ("t:" + R.norm_title(rec.get("title", ""))[:120])


def add(pool, rec, how):
    if not rec.get("title"):
        return
    k = key_of(rec)
    if k in pool:
        merge(pool[k], rec)
    else:
        pool[k] = rec
    pool[k].setdefault("how", set()).add(how)


def pick_abstracts(abs_):
    best = {}
    for a in abs_:
        if not a.get("t"):
            continue
        l = a.get("l") or guess_lang(a["t"])
        if l not in best or len(a["t"]) > len(best[l]["t"]):
            best[l] = {"l": l, "t": a["t"][:4000], "s": a.get("s", "")}
    return sorted(best.values(), key=lambda a: (a["l"] == "en", a["l"]))


def cluster(recs):
    """Одна работа в двух журналах или на двух языках → одна запись с versions."""
    recs = sorted(recs, key=lambda r: (-(r.get("year") or 0), r["doi"]))
    out = []
    for r in recs:
        nt = R.norm_title(r["title"])
        host = None
        for o in out:
            # глава книги и сама книга: DOI главы = DOI книги + «-N»
            if r["doi"].startswith(o["doi"] + "-") or o["doi"].startswith(r["doi"] + "-"):
                host = o
                break
            if abs((o.get("year") or 0) - (r.get("year") or 0)) > 2:
                continue
            if len(nt.split()) >= 6 and difflib.SequenceMatcher(None, nt, R.norm_title(o["title"])).ratio() >= 0.86:
                host = o
                break
            # тот же первый автор и большая часть значимых слов заглавия совпадает
            a1 = {surname(x).lower() for x in (r.get("authors") or [])[:1]} | {surname(x).lower() for x in (r.get("authors") or [])[:1]}
            a2 = {surname(x).lower() for x in (o.get("authors") or [])[:1]}
            w1 = {x for x in nt.split() if len(x) > 4}
            w2 = {x for x in R.norm_title(o["title"]).split() if len(x) > 4}
            if a1 & a2 and w1 and w2 and len(w1 & w2) / min(len(w1), len(w2)) >= 0.6:
                host = o
                break
        if host:
            host.setdefault("versions", []).append({"doi": r["doi"], "venue": r.get("venue", ""), "year": r.get("year")})
            for k in ("works", "groups", "places", "topics"):
                host[k] = sorted(set(host.get(k, [])) | set(r.get(k, [])))
        else:
            out.append(r)
    return out


def main():
    old = {}
    if OUT.exists():
        for r in json.loads(OUT.read_text("utf-8")).get("items", []):
            old[r["doi"]] = r
            for v in r.get("versions", []):
                old.setdefault(v["doi"], r)
    excl = set()
    ex = HERE / "exclude.txt"
    if ex.exists():
        excl = {ln.split("#")[0].strip().lower().replace("https://doi.org/", "") for ln in ex.read_text("utf-8").splitlines()} - {""}
    project = [p for p in PUBS if p.get("doi")]
    project_dois = {p["doi"].lower() for p in project}
    proj_works = {p["doi"].lower(): (p.get("works") or []) for p in project}

    pool = {}
    harvest_openalex(pool, project)
    harvest_s2(pool)
    # прежние записи остаются, даже если в этот раз источник их не вернул
    for d, r in old.items():
        if d == r["doi"] and d not in pool:
            pool[d] = {**r, "how": {"prev"}}

    nb, labelled = C.load(excl)
    approved = {json.loads(ln)["doi"] for ln in C.LABELS.read_text("utf-8").splitlines() if ln.strip() and json.loads(ln)["y"] == 1} - excl
    keep, why = [], {}
    for rec in pool.values():
        if rec.get("doi") in excl:
            why["исключено вручную"] = why.get("исключено вручную", 0) + 1
            continue
        if "cites" in rec.get("how", set()):
            rec["via"] = "cites"
        reason = "" if rec.get("doi") in approved else judge(rec, project_dois, rec.get("via") == "cites")
        # новые работы (не просмотренные вручную и не из прежних прогонов) проходят ещё и обучаемый фильтр
        if not reason and rec["doi"] not in project_dois and rec["doi"] not in labelled and rec["doi"] not in old:
            ab = " ".join(a["t"] for a in rec.get("abstracts", []))
            if nb.prob(C.features(rec["title"] + " " + (rec.get("title_alt") or ""), ab)) < 0.5:
                reason = "фильтр релевантности (обучен на ручной разметке)"
        if reason:
            why[reason] = why.get(reason, 0) + 1
            continue
        keep.append(rec)

    proper = N.proper_words([p["name"] for p in PLACES] + [m.group(1) for p in PLACES for m in [re.search(r'"' + re.escape(p["name"]) + r'"\s*:\s*"([^"]*)"', _EN)] if m],
                            [], list(BY_LAST) + [x for v in R.NAMES_RU.values() for x in v])
    PUBD = {p["doi"].lower(): p for p in project}
    for rec in keep:
        o = old.get(rec["doi"])
        if o and o is not rec:
            # уточнённое прежними прогонами (Crossref, нормализация) не затирается свежими данными OpenAlex
            for k in ("title", "title_alt", "venue", "vol", "issue", "pages", "type", "book", "publisher", "pubplace", "editors", "issn", "cr", "via"):
                if o.get(k) and (k not in ("title",) or not N.is_caps(o[k])):
                    rec[k] = o[k]
            rec["abstracts"] = (rec.get("abstracts") or []) + (o.get("abstracts") or [])
        if (rec.get("cr") or 0) < 2:
            crossref(rec)
        N.normalize(rec, proper)
        pp = PUBD.get(rec["doi"])
        if pp:  # статьи проекта: выходные данные из data/publications.json
            rec["title"], rec["title_alt"], rec["venue"], rec["lang"] = pp["title"], pp.get("title_en") or rec.get("title_alt"), pp.get("venue") or rec.get("venue"), "ru"
            rec["authors"] = [N.fix_name(a.strip()) for a in re.split(r",\s*(?=[А-ЯЁA-Z][а-яёa-z]+ [А-ЯЁA-Z]\.)", pp.get("authors") or "") if a.strip()] or rec["authors"]
            mv = re.search(r"Т\. (\d+)", pp.get("pages") or ""); mi = re.search(r"№ ([\w() -]+?)(?:\.|$)", pp.get("pages") or ""); mp = re.search(r"С\. ([\d–-]+)", pp.get("pages") or "")
            rec["vol"], rec["issue"], rec["pages"] = (mv.group(1) if mv else rec.get("vol")), (mi.group(1).strip() if mi else rec.get("issue")), (mp.group(1).replace("-", "–") if mp else rec.get("pages"))
        text = " ".join([rec["title"], rec.get("title_alt") or ""] + [a["t"] for a in rec.get("abstracts", [])])
        rec["abstracts"] = pick_abstracts(rec.get("abstracts", []))
        rec["works"] = sorted(set(link_works(text)) | set(proj_works.get(rec["doi"], [])))
        rec["groups"] = [g for g, p in R.GROUPS.items() if p.search(text)]
        rec["places"] = link_places(text)
        for k, v in OVERRIDE.get(rec["doi"], {}).items():
            if k in ("works", "groups", "places", "topics"):
                rec[k] = v
        rec["topics"] = [k for k in R.TOPIC_ORDER if R.TOPICS[k].search(rec["title"] + " " + (rec.get("title_alt") or "") + " " + " ".join(a["t"][:600] for a in rec["abstracts"]))] or ["travel"]
        if rec["doi"] not in PUBD:
            if re.search(r"[а-яё]", (rec["title"] + (rec.get("title_alt") or "") + (rec.get("venue") or "")), re.I):
                rec["lang"] = "kk" if re.search(r"[әғқңөұүһі]", rec["title"] + (rec.get("title_alt") or ""), re.I) else "ru"
            else:
                langs = [a["l"] for a in rec["abstracts"] if a["l"] and a["l"] != "en"] + [guess_lang(rec["title"])]
                rec["lang"] = next((l for l in langs if l and l != "en"), "en")
        rec["project"] = rec["doi"] in project_dois
        rec["added"] = old.get(rec["doi"], {}).get("added") or TODAY
        if rec.get("title_alt") is None:
            rec.pop("title_alt", None)

    items = cluster(keep)
    fields = ["doi", "oa", "s2", "title", "title_alt", "lang", "year", "date", "type", "authors", "venue", "book", "editors", "publisher", "pubplace",
              "issn", "vol", "issue", "pages", "oa_url", "abstracts", "topics", "groups", "places", "works", "project", "versions", "added", "via", "cr"]
    items = [{k: r[k] for k in fields if r.get(k) not in (None, "", [], False)} for r in items]
    items.sort(key=lambda r: (r["added"], r.get("date") or str(r.get("year"))), reverse=True)
    new = [r for r in items if r["added"] == TODAY]
    meta = {"updated": TODAY, "since": SINCE, "n": len(items), "new": len(new), "sources": ["OpenAlex", "Semantic Scholar", "Crossref"]}
    OUT.write_text(json.dumps({"meta": meta, "items": items}, ensure_ascii=False, separators=(",", ":")), "utf-8")
    write_feeds(items)
    report = [f"# Прогон {TODAY}", "", f"- Записей в разделе: {len(items)}, новых: {len(new)}", f"- Кандидатов рассмотрено: {len(pool)}",
              f"- Ключ OpenAlex: {'есть' if OA_KEY else 'нет'}; ключ Semantic Scholar: {'есть' if S2_KEY else 'нет'}",
              f"- Запросы: OpenAlex {LOG['openalex']}, Semantic Scholar {LOG['s2']}, Crossref {LOG['crossref']}", "", "## Отсеяно", ""]
    report += [f"- {k}: {v}" for k, v in sorted(why.items(), key=lambda x: -x[1])]
    if LOG["notes"]:
        report += ["", "## Замечания", ""] + [f"- {n}" for n in list(dict.fromkeys(LOG["notes"]))[:40]]
    report += ["", "## Новые записи", ""] + [f"- {r.get('year')} · {', '.join(r.get('authors', [])[:3])} · {r['title']} · doi:{r['doi']}" for r in new[:200]]
    (HERE / "LAST_RUN.md").write_text("\n".join(report) + "\n", "utf-8")
    print("\n".join(report[:8]))
    if LOG["openalex"]["ok"] == 0 and LOG["s2"]["ok"] == 0 and not old:
        sys.exit("Ни один источник не ответил")


# ---------------- RSS ----------------
def rss(title, desc, link, items, path):
    def item(r):
        when = dt.datetime.fromisoformat(r["added"]).replace(hour=9, tzinfo=dt.timezone(dt.timedelta(hours=7)))
        au = ", ".join(r.get("authors", [])[:4])
        abst = (r.get("abstracts") or [{}])[0].get("t", "")
        d = f"{au}. {r.get('venue', '')}, {r.get('year', '')}." + (f"\n\n{abst[:700]}{'…' if len(abst) > 700 else ''}" if abst else "")
        cats = "".join(f"<category>{html.escape(c)}</category>" for c in r.get("works", []))
        return (f"<item><title>{html.escape(r['title'])}</title><link>https://doi.org/{html.escape(r['doi'])}</link>"
                f"<guid isPermaLink=\"false\">doi:{html.escape(r['doi'])}</guid><pubDate>{format_datetime(when)}</pubDate>{cats}"
                f"<description>{html.escape(d)}</description></item>")
    body = "".join(item(r) for r in items[:60])
    x = (f'<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>'
         f"<title>{html.escape(title)}</title><link>{link}</link><description>{html.escape(desc)}</description><language>ru</language>"
         f'<atom:link href="{SITE}data/research/{path.name}" rel="self" type="application/rss+xml"/>'
         f"<lastBuildDate>{format_datetime(dt.datetime.now(dt.timezone.utc))}</lastBuildDate>{body}</channel></rss>\n")
    path.write_text(x, "utf-8")


TOPIC_RU = {"travel": "путешественники и травелоги", "image": "образы Сибири и её народов", "exp": "экспедиции и наука", "exile": "ссылка и каторга",
            "road": "дороги и Транссиб", "steppe": "Степной край", "lang": "язык и поэтика путевых текстов"}


def write_feeds(items):
    FEEDS.mkdir(parents=True, exist_ok=True)
    for f in FEEDS.glob("feed*.xml"):
        f.unlink()
    rss("Iter Sibiricum — исследования по теме", "Новые научные работы о европейских путешественниках в Сибири, образах Сибири и её народов",
        SITE + "#library/studies", items, FEEDS / "feed.xml")
    W = {w["id"]: w for w in WORKS}
    for wid in sorted({x for r in items for x in r.get("works", [])}):
        rs = [r for r in items if wid in r.get("works", [])]
        rss(f"Iter Sibiricum — исследования о книге {W.get(wid, {}).get('label', wid)}", "Новые работы об этой книге корпуса",
            SITE + f"#library/studies?w={wid}", rs, FEEDS / f"feed-w-{wid}.xml")
    G = {g["id"]: g for g in json.loads((DATA / "groups.json").read_text("utf-8"))}
    for gid in sorted({x for r in items for x in r.get("groups", [])}):
        rs = [r for r in items if gid in r.get("groups", [])]
        rss(f"Iter Sibiricum — исследования: {G.get(gid, {}).get('name', gid)}", "Новые работы, где упомянут этот народ или группа",
            SITE + f"#library/studies?g={gid}", rs, FEEDS / f"feed-g-{gid}.xml")
    PN = {p["id"]: p for p in PLACES}
    for pid in sorted({x for r in items for x in r.get("places", [])}):
        rs = [r for r in items if pid in r.get("places", [])]
        rss(f"Iter Sibiricum — исследования: {PN.get(pid, {}).get('name', pid)}", "Новые работы об этом месте",
            SITE + f"#library/studies?p={pid}", rs, FEEDS / f"feed-p-{pid}.xml")
    for t in R.TOPIC_ORDER:
        rs = [r for r in items if t in r.get("topics", [])]
        if rs:
            rss(f"Iter Sibiricum — исследования: {TOPIC_RU.get(t, t)}", "Новые работы по теме", SITE + f"#library/studies?t={t}", rs, FEEDS / f"feed-t-{t}.xml")


if __name__ == "__main__":
    main()
