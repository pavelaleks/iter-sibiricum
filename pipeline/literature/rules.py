"""Правила отбора и разметки для раздела «Исследования по теме».

Отбор полностью автоматический, без LLM: регулярные выражения по названию и аннотации.
Запись включается, если
  * в названии есть Сибирь / её регион / Степной край, а в названии или аннотации — тема
    путешествия, экспедиции, ссылки, дороги или образа (для «образа» нужен ещё исторический маркер);
  * или это статья проекта (data/publications.json);
  * или работа цитирует статью проекта и в названии/аннотации есть Сибирь.
Исключаются работы без DOI, естественнонаучные и туристические, переиздания первоисточников.
"""
import re

def rx(*parts):
    return re.compile("|".join(parts), re.I)

# Сибирь, её регионы и Степной край
GEO = rx(
    r"\bsiberi", r"\bsibiri", r"\bsibéri", r"\bsyberi", r"\bsiberia", r"сибир", r"\bsibirsk",
    r"asiatic russia", r"russian asia", r"азиатск\w* росси", r"asiatischen? russland",
    r"trans-?siberian", r"транссиб", r"великий сибирский путь", r"great siberian (way|road|railway)",
    r"\baltai", r"алта[йя]", r"\btobolsk", r"тобольск", r"\btomsk", r"томск", r"\birkutsk", r"иркутск",
    r"\byakut", r"якут", r"\bsakha\b", r"\bkamchat", r"камчат", r"\bbaikal", r"байкал",
    r"\byenis", r"енисе", r"transbaikal", r"забайкал", r"\bchukot", r"чукот", r"\bkolyma", r"колым",
    r"nerchinsk", r"нерчинск", r"\bomsk", r"омск", r"krasnoyarsk", r"красноярск", r"kiakhta|kyakhta|kjachta", r"кяхт",
    r"kazakh steppe", r"steppe region", r"steppe krai", r"казахск\w* степ", r"степно\w* кра", r"киргизск\w* степ",
    r"tobolsk north", r"тобольск\w* север", r"\bberezov", r"березов", r"obdorsk", r"обдорск", r"\bamur\b", r"\bамур",
    r"semipalatinsk", r"семипалатинск", r"\bverkhoyansk", r"верхоянск", r"\bokhotsk", r"охотск",
    r"chu[iy]sk", r"чуйск", r"\bsayan", r"саян", r"\bturukhansk", r"туруханск", r"\bnarym", r"нарым", r"\bberyozov", r"\bkuznetsk", r"кузнецк",
    # сибирские экспедиции XVIII–XIX вв. по имени
    r"messerschmidt", r"мессершмидт", r"\bgmelin", r"гмелин", r"great northern expedition", r"велик\w* северн\w* экспедиц", r"kamchatka expedition",
)

# Тема путешествия, экспедиции, ссылки, дороги
TRAVEL = rx(
    r"\btravel", r"\bjourney", r"\bvoyag", r"\bexpedition", r"\bexplor", r"\bitinerar", r"\btour\b(?!is)",
    r"путешеств", r"путешественник", r"травелог", r"путев\w+ (запис|очерк|дневник|впечатл|текст|литератур|проз)",
    r"путевые", r"путник", r"экспедиц", r"странств", r"поездк",
    r"\breise", r"\bforschungsreise", r"\bexpedition", r"récit de voyage", r"\bvoyageur", r"\bpodróż", r"\bwyprawa", r"\bviaggi",
    r"\bexile", r"\bexiles\b", r"\bpenal", r"\bkatorga", r"ссыл", r"каторг", r"zesła", r"sybirak", r"verbann",
    r"trans-?siberian", r"транссиб", r"\broads?\b", r"\btract\b", r"тракт", r"\bdorog", r"railway", r"железн\w* дорог",
    r"\bforeigners\b", r"иностранц", r"\beuropean (eyes|observers|authors|visitors)",
)
# Жанр путевого текста прямо назван — исторический маркер не нужен
TRAVELOGUE = rx(r"travelogue", r"travel writing", r"travel (account|narrative|notes|literature)", r"травелог", r"путев\w+ (запис|очерк|дневник|литератур|проз)",
                r"reisebericht", r"reiseliteratur", r"récit de voyage", r"littérature (de voyage|viatique)", r"relacj\w* z podróży", r"literatura podróżnicza",
                r"letteratura di viaggio", r"\btravell?ers\b", r"путешественник", r"voyageurs", r"podróżnik")
# Тема образа и восприятия — только вместе с историческим маркером
IMAGE = rx(
    r"\bimage", r"\bimagery", r"representation", r"\bperception", r"stereotyp", r"\bgaze\b", r"\bimagin", r"\borient",
    r"образ", r"репрезентац", r"восприят", r"стереотип", r"представлени", r"мифолог",
    r"\bbild\b", r"\bsibirienbild", r"wahrnehmung", r"\bobraz", r"\bwizerun",
)
HIST = rx(
    r"\b1[6-9]\d\d\b", r"\b(1[6-9]|20)(th|st|nd|rd)\b", r"\b[xvi]{1,5}\b\s*[-–—]?\s*([xvi]{1,5}\b)?\s*(centur|век|в\.)",
    r"centur", r"\bвек", r"столети", r"jahrhundert", r"siècle", r"\bwiek", r"imperial", r"империи|имперск",
    r"\bcolonial", r"колониал", r"travelogue|травелог", r"early modern",
)
# Исключения: естественные науки, туризм сегодня, медицина, экономика
NEG = rx(
    r"touris", r"туризм", r"туристск", r"geolog", r"геолог", r"permafrost", r"мерзлот", r"climat", r"климат", r"\boil\b", r"нефт",
    r"\bgas\b", r"газов", r"species", r"botan", r"ботан", r"\bflora\b", r"\bfauna\b", r"paleolith", r"палеолит", r"archaeolog", r"археолог",
    r"genetic", r"генети", r"patient", r"пациент", r"covid", r"sustainab", r"ecolog", r"эколог", r"hydro", r"гидро", r"\bsoil", r"почв",
    r"wildfire", r"пожар", r"investment", r"инвестиц", r"agricultur", r"сельск\w* хозяйств", r"mineral", r"минерал", r"\bfish", r"рыб",
    r"\bbird", r"птиц", r"parasit", r"паразит", r"hirudinea", r"\bmammal", r"млекопит", r"\bcrop", r"\bgrain\b", r"зерн",
    r"kurgan", r"курган", r"burial", r"могильник", r"погребен", r"cemetery", r"neolith", r"неолит", r"bronze age", r"бронзов\w* век", r"iron age",
    r"\bflights?\b", r"aviation", r"авиац", r"energet", r"энергетик", r"\b(BCE|CE)\b", r"н\.\s?э\.", r"\blarch", r"лиственниц", r"\bdiet\b", r"радиоуглерод", r"radiocarbon",
)

TOPICS = {
    "travel": rx(r"\btravel", r"\bjourney", r"\bvoyag", r"путешеств", r"травелог", r"путев", r"\breise", r"voyage", r"podróż", r"viaggi", r"foreign", r"иностран"),
    "image": IMAGE,
    "exp": rx(r"expedition", r"экспедиц", r"\bexplor", r"academ\w* (of sciences|expedition)", r"академи", r"messerschmidt", r"мессершмидт", r"gmelin", r"гмелин", r"pallas", r"паллас", r"forschungsreise", r"scientist|учён|ученые|учен"),
    "exile": rx(r"\bexile", r"\bpenal", r"katorga", r"ссыл", r"каторг", r"zesła", r"sybirak", r"verbann", r"prison", r"тюрьм|острог"),
    "road": rx(r"trans-?siberian", r"транссиб", r"\broads?\b", r"\btract\b", r"тракт", r"railway", r"железн\w* дорог", r"great siberian (way|road)", r"великий сибирский путь", r"\btransport"),
    "steppe": rx(r"steppe", r"степ", r"kazakh", r"казах", r"kirghiz", r"киргиз"),
    "lang": rx(r"linguist", r"лингвист", r"lexic", r"лексик", r"stylist", r"стилист", r"translat", r"перевод", r"\blanguage", r"язык", r"archaiz", r"архаиз", r"narrative", r"нарратив"),
}
TOPIC_ORDER = ["travel", "image", "exp", "exile", "road", "steppe", "lang"]

# Народы: слова в названии или аннотации (en, ru, de, fr, pl). Только конкретные группы:
# «русские», «немцы», «поляки» и т. п. в научных текстах слишком часто означают другое.
GROUPS = {
    "khanty": [r"\bkhanty", r"(?<!yenisei )(?<!yenisey )\bostyak", r"\bostiak", r"\bханты", r"\bхант\w", r"(?<!енисейских )(?<!енисейские )\bостяк", r"\bostjak", r"\bostiac"],
    "mansi": [r"\bmansi\b", r"\bvogul", r"\bманси\b", r"\bвогул", r"\bwogul"],
    "nenets": [r"\bnenets", r"\bненц", r"\bnieniec"],
    "samoyedic": [r"\bsamoyed", r"\bсамоед", r"\bсамодий", r"\bsamojed"],
    "kazakh_kirghiz": [r"\bkazakh", r"\bказах", r"\bkirghiz", r"\bkirgiz", r"\bкиргиз", r"\bkasach", r"\bkazach"],
    "siberian_tatar": [r"\btatars\b", r"\bsiberian tatar", r"\bтатар(ы|ов|ам|ами|ах)\b", r"\bсибирск\w+ татар"],
    "evenki_even": [r"\bevenk", r"\bэвенк", r"\btungus", r"\bтунгус", r"\bevens\b", r"\bэвен(ы|ов|ам)\b"],
    "sakha": [r"\byakut", r"\bякут", r"\bsakha\b", r"\bсаха\b", r"\bjakut"],
    "buryat": [r"\bburyat", r"\bбурят", r"\bburiat", r"\bburjat", r"\bbouriat"],
    "nivkh": [r"\bnivkh", r"\bнивх", r"\bgilyak", r"\bгиляк"],
    "altai_kalmyk": [r"\baltaian", r"\bалтайц", r"\boirat", r"\bойрат", r"\bkalmyk", r"\bкалмык", r"\bkalmück", r"\bteleut", r"\bтелеут"],
    "chukchi": [r"\bchukchi", r"\bчукч", r"\btschuktsch"],
    "tuvan": [r"\btuvan", r"\bтувин", r"\bsoyot", r"\bсойот", r"\burianha"],
    "koryak": [r"\bkoryak", r"\bкоряк"],
    "itelmen_kamchadal": [r"\bitelmen", r"\bительмен", r"\bkamchadal", r"\bкамчадал"],
    "nanai_amur": [r"\bnanai", r"\bнанай", r"\bthe golds\b", r"\bгольд(ы|ов|ам)\b"],
    "ket": [r"\bkets\b", r"\bкет(ы|ов)\b", r"yenise[iy] ostyak", r"енисейск\w+ остяк"],
    "ainu": [r"\bainu", r"\bайн(ы|ов|ам)\b"],
    "yukaghir": [r"\byukagh", r"\bюкагир"],
    "selkup": [r"\bselkup", r"\bселькуп"],
    "kamas": [r"\bkamas", r"\bкамасин"],
    "cossack": [r"\bcossack", r"\bказак(и|ов|ам|ами|ах)?\b", r"\bkosak", r"\bkozak"],
    "exiles": [r"\bexiles?\b", r"\bconvicts?\b", r"\bссыльн", r"\bкаторжн", r"\bzesłań", r"\bsybirak"],
    "political_exiles": [r"political exile", r"политическ\w+ ссыл", r"decembrist", r"декабрист"],
    "natives_generic": [r"\bindigenous (peoples?|population|inhabitants|tribes|communit)", r"\bnatives\b", r"\bинородц", r"\bтуземц", r"\bкоренн\w+ (народ|насел|этнос)", r"\baborigin"],
    "pereselentsy": [r"\b(peasant|russian|new) settlers\b", r"\bresettle", r"\bmigrants\b", r"\bпереселен", r"\bколонист"],
    "sibiriak": [r"\bsiberians\b", r"\bсибиряк", r"\bстарожил"],
    "old_believer": [r"old believer", r"\bстарообряд", r"\bраскольник"],
    "mongol": [r"\bmongols\b", r"\bмонгол(ы|ов|ам|ами|ах)\b"],
    "manchu": [r"\bmanchus?\b", r"\bманьчжур(ы|ов|ам|ами|ах)\b"],
    "pole": [r"\bpol(ish|es)\b(?! (language|literature|studies))", r"\bpolak", r"\bpolsk", r"\bполяк", r"\bпольск\w+ (ссыльн|повстан|каторж|переселен|колони)", r"\bzesła", r"\bsybira", r"\bpowstań"],
    "korean": [r"\bkorean", r"\bкорейц"],
}
GROUPS = {k: re.compile("|".join(v), re.I) for k, v in GROUPS.items()}

# Фамилии авторов корпуса по-русски (для статей с русскими названиями и аннотациями)
NAMES_RU = {
    "Sommier": ["Соммье"], "Lethbridge": ["Летбридж"], "Finsch": ["Финш"], "Meakin": ["Микин", "Мейкин", "Мэйкин"],
    "Leroy-Beaulieu": ["Леруа-Болье"], "Price": ["Прайс"], "Atkinson": ["Аткинсон"], "Lansdell": ["Лансдел"],
    "Cochrane": ["Кокрейн", "Кокрен"], "Erman": ["Эрман"], "Castrén": ["Кастрен"], "Nansen": ["Нансен"],
    "De Windt": ["Де Виндт", "де Виндт", "Девиндт"], "Hooper": ["Хупер"], "Etherton": ["Этертон"], "Reid": ["Рид"],
    "Michie": ["Мичи"], "Stadling": ["Стадлинг"], "Ujfalvy de Mezö-Kövesd": ["Уйфальви"], "Kotzebue": ["Коцебу"],
    "Hansteen": ["Ганстен", "Хансте"], "Kittlitz": ["Китлиц"], "Ledebour": ["Ледебур"], "Seebohm": ["Сибом"],
    "Rabot": ["Рабо"], "Radloff": ["Радлов", "Радлоф"], "Holman": ["Холман"], "Dobell": ["Добелл"], "Hill": ["Хилл"],
    "Felińska": ["Фелиньск"], "Giller": ["Гиллер"], "Piotrowski": ["Пиотровск"], "Niemojowski": ["Немоёвск", "Немоевск"],
    "Ossendowski": ["Оссендовск"], "Dwinger": ["Двингер"], "Fraser": ["Фрейзер"], "Colquhoun": ["Колхаун", "Колкхаун"],
    "Jefferson": ["Джефферсон"], "Turner": ["Тёрнер", "Тернер"], "Fell": ["Фелл"], "Carruthers": ["Каррутерс"],
    "Gaunt": ["Гонт"], "Heller": ["Хеллер"], "Barzini": ["Барцини"], "Cipolla": ["Чиполла"], "Patursson": ["Патурссон"],
    "Rosenberg": ["Розенберг"], "Granö": ["Гранё", "Грано"], "Donner": ["Доннер"], "Baye": ["де Бай", "де Бэ"],
    "Legras": ["Легра"], "Cotteau": ["Котто"], "Meignan": ["Меньян"], "Bordeaux": ["Бордо"], "Marsden": ["Марсден"],
    "Whyte": ["Уайт"], "Swayne": ["Суэйн"], "Gowing": ["Гоуинг"], "Tronson": ["Тронсон"], "Simpson": ["Симпсон"],
    "Vay de Vaya and Luskod": ["Вай де Вайя"], "Wenyon": ["Уэньон", "Веньон"], "Perry-Ayscough": ["Перри-Эйскоу"],
}
# Фамилии, совпадающие с обычными словами: нужна дополнительная проверка (инициал или слово из заглавия книги)
AMBIG = {"Hill", "Rose", "Norman", "Ward", "Fell", "Peel", "Johnson", "Simpson", "Ready", "Turner", "Fraser", "Eden",
         "Price", "Reid", "Wlad", "Gaunt", "Haviland", "Hawes", "Fuchs", "Müller", "Bordeaux", "Digby", "Maynard",
         "Swayne", "Pistor", "Legras", "Rabot", "Baye", "Heller", "Rosenberg", "Bergman", "Tilley", "Marsden", "Whyte",
         "Fell", "Wenyon", "Erman", "Hill", "Holman", "Cottrell", "Asselin", "Grondijs", "Joest", "Lasies", "Hooper",
         "Whittingham", "Norman", "Tytgat", "Guillemard", "Harrison", "Gerrare", "Boulangier", "Scarfoglio"}

# «Внешний взгляд»: для темы образа нужен наблюдатель со стороны (путешественник, ссыльный, иностранец, экспедиция)
OUTSIDER = rx(r"travel", r"путешеств", r"травелог", r"путев", r"\bexile", r"ссыл", r"zesła", r"foreign", r"иностран", r"europ", r"европ",
              r"expedition", r"экспедиц", r"english|british|английск|британск", r"german|немецк", r"french|français|француз", r"polish|polsk|польск",
              r"american|американ", r"italian|итальян", r"japanese|японск", r"chinese|китайск", r"colonial|колониал", r"orient", r"victorian", r"imagin",
              r"reise", r"voyage", r"podróż", r"viaggi", r"ethnograph", r"этнограф", r"missionar", r"миссионер")
# Темы вне рамок раздела, даже при совпадении остальных условий
OFFTOPIC = rx(r"\bicon\b|icon painting|икон", r"folklore|фольклор|fairy tale|сказк", r"contemporary art|современн\w* (искусств|худож)|neoarchai|неоархаик",
              r"rock art|петроглиф|наскальн", r"\bnkvd\b|нквд", r"deport|депортац", r"schoolchild|школьник", r"zoomer|зумер", r"xxi|21st",
              r"shaman\w* .*academic study", r"town planning|градострои", r"\bkremlin|кремл", r"fireplace|каминн", r"museum of fine arts|изобразительных искусств")

# Советский и постсоветский период — вне рамок корпуса (1800–1930)
LATE = rx(r"great patriotic", r"велик\w* отечественн", r"world war ii", r"second world war", r"второй мировой", r"post-?soviet", r"постсоветск",
          r"late soviet", r"позднесоветск", r"stalin", r"сталинск", r"\bthaw\b", r"оттепел", r"perestroika", r"перестройк", r"\bgulag", r"гулаг")

# Авторы первоисточников вне корпуса: их переиздания — не исследования
HISTORICAL_AUTHORS = rx(r"\bkennan\b", r"\bkrausse\b", r"\bradishchev\b", r"\bknox\b", r"\bcurtin\b", r"\bvanderlip\b",
                        r"\bsaville\b", r"\bchekhov\b", r"\bчехов\b", r"\bgoncharov\b")

def norm_title(t):
    t = re.sub(r"<[^>]+>", " ", t or "")
    t = t.lower().replace("ё", "е")
    t = re.sub(r"[«»“”\"'‘’()\[\]:;,.!?–—\-]", " ", t)
    return re.sub(r"\s+", " ", t).strip()
