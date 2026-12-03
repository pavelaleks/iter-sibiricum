"""Нормализация метаданных записей раздела «Исследования по теме» (идемпотентно, без сети).

* регистр: ЗАГЛАВИЯ ПРОПИСНЫМИ → обычный регистр с сохранением имён собственных из словарей сайта;
* авторы: «КЕБАК Т.А.» → «Кебак Т. А.», «Semenov Evgeniy V.» → «Evgeniy V. Semenov», «К.Т.к. Абдурауфова» → «К. Т. Абдурауфова»,
  кириллические буквы внутри латинских имён;
* журнал/том/номер/страницы: «cyberleninka.ru», «…eBooks» и т. п. не считаются журналом; «2026-3 (47)» → «3 (47)»; «128–128» → «128»;
  страницы из суффикса DOI вида …-30-41;
* аннотации: ключевые слова, аффилиации, служебные тексты издателей, обрезка по предложению, склейка ru+en;
* язык: по кириллице в заглавии, турецкий и корейский, без «польского по умолчанию».
"""
import html
import re

ROMAN = re.compile(r"^(?=[ivxlc]+$)c{0,3}(xc|xl|l?x{0,3})(ix|iv|v?i{0,3})$", re.I)
JUNK_VENUE = re.compile(r"cyberleninka|elibrary|\biris\b|repository|репозитори|zenodo|research square|ssrn|^\s*$", re.I)
EBOOKS = re.compile(r"\s*e-?books?\s*$", re.I)
LAT_CYR = str.maketrans({"а": "a", "е": "e", "о": "o", "р": "p", "с": "c", "у": "y", "х": "x", "А": "A", "Е": "E", "О": "O", "Р": "P", "С": "C", "Х": "X", "К": "K", "М": "M", "Т": "T", "В": "B", "Н": "H"})


def is_caps(s):
    letters = [c for c in s or "" if c.isalpha()]
    return len(letters) >= 4 and sum(c.isupper() for c in letters) / len(letters) > 0.7


def proper_words(places, groups_names, surnames):
    """Слова, которые в заглавии пишутся с прописной (основы, нижний регистр)."""
    base = ["сибир", "росси", "российск", "азии", "азия", "азиатск", "европ", "алта", "якут", "камчат", "байкал", "енисе", "тобольск", "томск",
            "иркутск", "забайкал", "урал", "амур", "китай", "япони", "монголи", "казахстан", "петербург", "москв", "сахалин", "колым", "чукот",
            "siberia", "russia", "asia", "europe", "altai", "yakut", "kamchatka", "baikal", "yenisei", "tobolsk", "tomsk", "irkutsk", "ural", "amur",
            "china", "japan", "mongolia", "kazakh", "petersburg", "moscow", "sakhalin", "kolyma", "trans-siberian", "imperial", "empire", "orthodox",
            "polish", "german", "british", "english", "french", "american", "italian", "russian", "decembrist", "декабрист", "транссиб"]
    return [w.lower() for w in base + places + surnames if w]


CYR_ROMAN = str.maketrans({"х": "x", "Х": "X", "і": "i", "І": "I"})
SMALL = {"a", "an", "the", "of", "in", "on", "and", "or", "to", "for", "by", "with", "at", "from", "as", "de", "la", "le", "du", "des", "et", "w", "z", "i", "na", "di", "del", "e"}


def recase(s, proper):
    """Слова ПРОПИСНЫМИ → обычный регистр (только они: смешанные заглавия правятся частично).
    Кириллица — как в предложении + имена собственные; латиница — заглавный стиль; римские цифры и инициалы — прописные."""
    if not s:
        return s
    caps_words = [w for w in re.findall(r"[^\W\d_]{2,}", s) if w.isupper()]
    if len(caps_words) < 2 and not is_caps(s):
        return s
    latin = not re.search(r"[а-яё]", s, re.I)
    toks = re.split(r"(\s+|[«»\"“”„(\[)\]:;.,!?–—/-])", s)
    out, start = [], True
    for i, tok in enumerate(toks):
        if not tok or tok.isspace() or re.fullmatch(r"[«»\"“”„(\[)\]:;.,!?–—/-]", tok):
            out.append(tok)
            if tok in (".", "!", "?", ":", "«", "“", "„", "\""):
                start = True
            continue
        nxt = toks[i + 1] if i + 1 < len(toks) else ""
        low = tok.lower()
        if not tok.isupper() or len(tok) == 1 and nxt != ".":
            out.append(tok if not (len(tok) == 1 and tok.isupper() and not latin and not start) else low if not start else tok)
        elif not latin and tok in ("ВВ", "ГГ", "ТТ", "СС", "ЧЧ") and nxt == ".":
            out.append(low)  # «вв.», «гг.»
        elif ROMAN.match(low.translate(CYR_ROMAN)) and re.fullmatch(r"[IVXLCХІ]+", tok) and len(tok) > 1:
            out.append(tok.translate(CYR_ROMAN).upper())
        elif ROMAN.match(low) and low not in ("i", "v", "c", "l", "di", "mix", "civil", "mi", "dc", "lid", "vic", "dim") and (len(low) > 1 or nxt != "."):
            out.append(tok)
        elif len(tok) <= 2 and nxt == ".":
            out.append(tok[:1] + tok[1:].lower())  # инициал: «A.», «Ya.»
        elif latin:
            out.append(low if (low in SMALL and not start) else low[:1].upper() + low[1:])
        elif start or any(low.startswith(p) for p in proper):
            out.append(low[:1].upper() + low[1:])
        else:
            out.append(low)
        start = False
    return "".join(out)


def fix_name(n):
    n = re.sub(r"\s+", " ", (n or "").strip())
    if not n:
        return n
    # латинское имя с кириллическими буквами-двойниками
    if re.search(r"[A-Za-z]", n) and re.search(r"[а-яА-Я]", n) and len(re.findall(r"[A-Za-z]", n)) > len(re.findall(r"[а-яА-Я]", n)):
        n = n.translate(LAT_CYR)
    n = re.sub(r"\b([A-ZА-ЯЁ])\.(?=[A-ZА-ЯЁ])", r"\1. ", n)  # «Т.А.» → «Т. А.»
    n = re.sub(r"\b([A-ZА-ЯЁ]\.) ([a-zа-яё])\.", r"\1", n)  # «К.Т.к.» → «К.Т.»
    parts = n.split(" ")
    parts = [p.capitalize() if is_caps(p) and len(p) > 2 and not re.fullmatch(r"[A-ZА-ЯЁ]\.", p) else p for p in parts]
    # «Фамилия Имя О.» / «Фамилия И. О.» → «Имя О. Фамилия»
    if len(parts) >= 2 and re.fullmatch(r"[A-ZА-ЯЁ]\.", parts[-1]) and not re.fullmatch(r"[A-ZА-ЯЁ]\.", parts[0]):
        parts = parts[1:] + parts[:1]
    return " ".join(parts)


def fix_issue(issue, year):
    s = str(issue or "").strip()
    s = re.sub(r"^%s\s*[-–]\s*" % (year or "0000"), "", s)
    return s


def fix_pages(pages, doi):
    p = str(pages or "").replace("-", "–").strip()
    m = re.fullmatch(r"(\d+)–(\d+)", p)
    if m and m.group(1) == m.group(2):
        p = m.group(1)
    if p in ("0", "0–0"):
        p = ""
    if not p:
        m = re.search(r"-(\d{1,4})-(\d{1,4})$", doi or "")
        if m and int(m.group(1)) < int(m.group(2)) < 2000 and int(m.group(2)) - int(m.group(1)) < 120:
            p = f"{int(m.group(1))}–{int(m.group(2))}"
    return p


AFFIL = re.compile(r"(universit|университет|institute|институт|academy|академи|faculty|факультет|e-?mail|orcid|@)", re.I)
PUBLISHER_JUNK = re.compile(r"(this is the (final|accepted)|all rights reserved|©|chapitre \d|^chapter \d|first page|previous article|cookies)", re.I)


def clean_abstract(t):
    t = re.sub(r"\s+", " ", t or "").strip()
    t = re.split(r"\s(?:Keywords|Key words|Ключевые слова|Słowa kluczowe|Schlüsselwörter|Mots-clés)\s*[:.—-]", t, maxsplit=1)[0].strip()
    if len(t) < 120 or PUBLISHER_JUNK.search(t[:200]):
        return ""
    if AFFIL.search(t[:160]) and t[:160].count(",") >= 2 and "." not in t[40:160]:
        return ""
    if len(t) > 3500:
        cut = t[:3500]
        t = cut[:cut.rfind(". ") + 1] if ". " in cut else cut + "…"
    return t


def split_ru_en(a):
    """Аннотация, в которой подряд русская и английская части → две аннотации."""
    t = a["t"]
    m = re.search(r"(?<=[.!?])\s+(?=[A-Z][a-z]+ [a-z]+ [a-z]+)", t)
    if m and len(re.findall(r"[а-яё]", t[:m.start()], re.I)) > 100 and not re.search(r"[а-яё]", t[m.end():], re.I):
        return [{**a, "t": t[:m.start()].strip(), "l": "ru"}, {**a, "t": t[m.end():].strip(), "l": "en"}]
    return [a]


def is_review(rec):
    t = (rec.get("title") or "") + " " + (rec.get("title_alt") or "")
    if re.search(r"\b(review of|book review|рецензия на|recenzja)\b", t, re.I):
        return True
    p = rec.get("pages") or ""
    m = re.fullmatch(r"(\d+)(?:–(\d+))?", p)
    short = bool(m) and (not m.group(2) or int(m.group(2)) - int(m.group(1)) <= 2)
    return short and rec.get("type") in ("article", "review") and bool(re.search(r"\.\s*(?:By|Edited by|Ed\.)\s|[A-Z][a-z]+: [A-Z][a-z]+(?: [A-Z][a-z]+)? Press", t))


def normalize(rec, proper):
    rec["title"] = recase(rec.get("title", ""), proper)
    if rec.get("title_alt"):
        rec["title_alt"] = recase(rec["title_alt"], proper)
    rec["authors"] = [fix_name(a) for a in rec.get("authors") or [] if a and not re.fullmatch(r"(?i)\s*(anonymous|аноним|editors?)\s*", a)]
    v = (rec.get("venue") or "").strip()
    if JUNK_VENUE.search(v):
        v = ""
    rec["venue"] = recase(EBOOKS.sub("", v), proper) if v else ""
    if rec.get("issue"):
        rec["issue"] = fix_issue(rec["issue"], rec.get("year"))
    rec["pages"] = fix_pages(rec.get("pages"), rec.get("doi"))
    abs_ = []
    for a in rec.get("abstracts") or []:
        t = clean_abstract(a.get("t"))
        if t:
            abs_ += split_ru_en({**a, "t": t})
    rec["abstracts"] = abs_
    return rec
