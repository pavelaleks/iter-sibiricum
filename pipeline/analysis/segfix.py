"""Уточнение сегментации распознанных книг (общий модуль для analysis/02_segment.py и tools/reader_data.py).

Абзацы конвейера — это абзацы распознанного текста, и в нём есть три рода ошибок, которые не видны по одному абзацу:
  * служебный текст оцифровщика (Google Books, Internet Archive) в начале и в конце книги — boilerplate();
  * абзац, разорванный границей страницы: часть обрывается на полуслове, продолжение начинается со строчной буквы,
    иногда через колонтитул, номер страницы, сноску или подпись к иллюстрации — joins_aux() → join {продолжение: голова};
  * колонтитулы, номера страниц, оглавления и предметные указатели — joins_aux() → aux.
Номера абзацев не меняются: продолжение остаётся записью со своим номером (тип cont), текст головы дополняется им.
Вход функций — список абзацев в порядке книги, каждый как последовательность, где [0] — номер ('00123'),
[1] — тип ('t' текст, 'h' заголовок, 'n' сноска), [4] — текст (тот же формат, что у texts/<id>.json сайта).
"""
import re

BOILER = [r'google', r'public domain', r'pubblico dominio', r'ricerca libri', r'dominio p[uú]blico', r'copyright', r'domaine public', r'gemeinfrei', r'book ?search', r'recherche de livres', r'buchsuche', r'books\.google',
          r'digitized by', r'internet archive', r'digitale[ns]? (exemplar|kopie)', r'copie num[ée]rique', r'copia digitale', r'usage guidelines',
          r'consignes d.utilisation', r'nutzungsrichtlinien', r'non-?commercial', r'automated querying', r'requ[êe]tes automatis', r'with funding from']
BRX = [re.compile(x, re.I) for x in BOILER]


def boilerplate(P):
    """Абзацы в первых 40 и последних 15, где встречаются хотя бы два признака служебного текста оцифровщика."""
    out = []
    n = len(P)
    for i, p in enumerate(P):
        if 40 <= i < n - 15:
            continue
        t = p[4]
        hits = sum(bool(r.search(t)) for r in BRX)
        # в книге XIX — начала XX века Google, Internet Archive и адреса archive.org встретиться не могут: это след оцифровки
        if hits >= 2 or re.search(r'google|digiti[sz]ed by|internet archive|arc[hl]i[il]ve\.org|archive\.org|hathitrust|with funding from|witii funding', t, re.I):
            out.append(p[0])
    # след оцифровки в начале книги стоит после обложки и библиотечных штампов: всё до последнего такого абзаца в первых 40 —
    # тоже не текст автора (переплёт, экслибрис, «by Mrs. Raymond Daniell»); в конце книги скрываются только найденные абзацы
    ids = [p[0] for p in P]
    head = [x for x in out if ids.index(x) < 40]
    tail = [x for x in out if ids.index(x) >= 40]
    if head:
        out = ids[:ids.index(head[-1]) + 1] + tail
    return out


# ---------- абзацы, разорванные границей страницы, и служебные строки ----------
# Распознанный текст делится на абзацы и по разрывам страниц: абзац обрывается на полуслове, продолжение
# начинается со строчной буквы (иногда между ними — колонтитул или номер страницы). Номера абзацев не меняются:
# продолжение остаётся отдельным абзацем со своим номером, но приписывается к «головному» (join: {продолжение: голова}).
# Читалка показывает их одним абзацем, поиск и конкорданс считают одним абзацем; ссылки на номер продолжения работают.
TERM = set('.!?:;…»"”“’)]\'')
LOWSTART = re.compile(r'^[\s"“„«\'‘(\[—–-]*([^\W\d_])', re.U)
NUMW = re.compile(r'\b\d{1,4}\b')
TOC_LEAD = re.compile(r'^\s*(?:\d{1,3}|[IVXLC]{1,6})[.)]\s+\S')
IDX_ENTRY = re.compile(r'[^\W\d_]{3,}[^,.;]{0,40},\s*(?:[IVX]+,\s*)?\d{1,4}\b', re.U)


def nwords(t):
    return len(t.split())


RUNCHAP = re.compile(r'\b(chap|chapter|kapitel|chapitre|capitolo|kapitola|kapittel|rozdzia|part|teil|livre|book|buch|глава)\w*', re.I)
FOOT = re.compile(r'^\s*(?:\*+\s*\)?|†|\(\s*\d{1,2}\s*\)|\d{1,2}\s*\)|\[\d{1,2}\])\s*\S')


ENUM = re.compile(r'^\s*\(?(?:[a-z]|[ivx]{1,4})[.)]\s')   # пункт перечня «(a) …», «ii) …» — не продолжение


def page_artefact(p):
    """Колонтитул или номер страницы: до 8 слов, с числом, заглавными буквами или без букв.
    Колонтитул с номером страницы распознаётся и тогда, когда разметка приняла его за заголовок («186 CHINESE ARMY.»)."""
    t = p[4].strip()
    if nwords(t) > 8:
        return False
    letters = [c for c in t if c.isalpha()]
    if p[1] == 'h':
        return bool(re.search(r'\d{2,}', t)) and not RUNCHAP.search(t)
    return (not letters) or bool(NUMW.search(t)) or sum(c.isupper() for c in letters) / len(letters) > 0.8


def footnote(p):
    """Сноска внизу страницы: «*) …», «(1) …», «9) …», «† …»."""
    return p[1] == 't' and bool(FOOT.match(p[4]))


def caption(p):
    """Подпись к иллюстрации между частями абзаца: до 8 слов, с заглавной буквы, кончается точкой (или набрана
    заглавными). Строки основного текста, разбитые распознаванием, кончаются запятой, словом или кавычкой — их не пропускаем:
    иначе строка выпала бы из середины предложения."""
    t = p[4].strip()
    m = LOWSTART.match(t)
    if not (p[1] in ('t', 'h') and t and nwords(t) <= 8 and m and m.group(1).isupper()):
        return False
    letters = [c for c in t if c.isalpha()]
    caps = letters and sum(c.isupper() for c in letters) / len(letters) > 0.8
    return caps or (t.endswith('.') and not t.endswith('..') and not re.search(r'[,;:]\s*\S*$', t[:-1]) and '„' not in t and '"' not in t and '«' not in t)


def joins_aux(P, skip):
    """Продолжение абзаца после разрыва страницы. Между частями пропускаются (до четырёх строк) колонтитулы
    и номера страниц (они становятся служебными), сноски и подписи к иллюстрациям (они остаются текстом
    и в читалке стоят после склеенного абзаца). Сноска никогда не приклеивается к основному тексту."""
    P = [p for p in P if p[0] not in skip]
    join, aux = {}, set()
    i = 0
    while i < len(P) - 1:
        A, t = P[i], P[i][4].rstrip()
        if A[1] != 't' or nwords(t) < 12 or footnote(A):
            i += 1
            continue
        hyph = t.endswith('-') and not t.endswith('--')
        if not hyph and t[-1] in TERM:
            i += 1
            continue
        j, arts = i + 1, []
        while j < len(P) and j - i <= 4:
            q = P[j]
            if page_artefact(q):
                arts.append(q[0]); j += 1; continue
            if footnote(q) or caption(q):
                j += 1; continue
            break
        if j >= len(P) or j - i > 4:
            i += 1
            continue
        B = P[j]
        m = LOWSTART.match(B[4])
        letters = sum(c.isalpha() for c in B[4])
        if (B[1] == 't' and not footnote(B) and m and m.group(1).islower() and not ENUM.match(B[4])
                and letters >= 8 and letters / max(1, len(B[4].strip())) > 0.6):
            head = join.get(A[0], A[0])
            join[B[0]] = head
            aux.update(arts)
            i = j
            continue
        i += 1
    n = len(P)
    # предметный указатель в конце книги: «Слово, 12, 45.» — много чисел, записи кончаются номером страницы
    # короткие записи указателя («Explores Yakutsk, 126.», «Religion, 136.»): строка кончается номером страницы и содержит
    # «слово, число»; считаются указателем, если таких строк не меньше трёх среди десяти соседних
    IDX1 = re.compile(r'[^\W\d_]{3,}[^.;]{0,60},\s*(?:[IVX]+,\s*)?\d{1,4}(?:\s*[-–]\s*\d{1,4})?\W*$', re.U)
    cand = [k for k, p in enumerate(P) if k >= n * 0.75 and p[0] not in join and nwords(p[4]) <= 60 and (IDX1.search(p[4].strip()) or len(IDX_ENTRY.findall(p[4])) >= 2)]
    cs = set(cand)
    for k in cand:
        if sum(1 for x in range(k - 5, k + 6) if x in cs) >= 3:
            aux.add(P[k][0])
    for k, p in enumerate(P):
        if k < n * 0.8 or p[0] in join:
            continue
        t = p[4]; w = nwords(t)
        if w and w <= 160 and len(NUMW.findall(t)) / w >= 0.18 and len(IDX_ENTRY.findall(t)) >= 3:
            segs = [x for x in re.split(r'\.\s+', t) if x.strip()]
            if segs and sum(1 for x in segs if re.search(r'\d\W*$', x.strip())) / len(segs) >= 0.5:
                aux.add(p[0])
    # оглавления и списки иллюстраций в начале книги: от четырёх коротких строк подряд с номером в начале или в конце
    run = []
    for p in P[:max(40, int(n * 0.15))] + [None]:
        ok = p is not None and nwords(p[4]) <= 30 and (TOC_LEAD.match(p[4]) or re.search(r'\b\d{1,4}\s*$', p[4]))
        if ok:
            run.append(p[0])
        else:
            if len(run) >= 4:
                aux.update(run)
            run = []
    # продолжение служебной строки — тоже служебное (и не склеивается)
    for c, h in list(join.items()):
        if h in aux:
            aux.add(c); del join[c]
    return join, sorted(aux)


def join_text(parts):
    """Текст склеенного абзаца: перенос в конце части снимается, иначе части соединяются пробелом."""
    out = ''
    for t in parts:
        if not out:
            out = t
        elif out.rstrip().endswith('-') and not out.rstrip().endswith('--'):
            out = out.rstrip()[:-1] + t.lstrip()
        else:
            out = out.rstrip() + ' ' + t.lstrip()
    return out
