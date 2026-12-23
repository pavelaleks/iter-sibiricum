#!/usr/bin/env bash
# Полный перезапуск конвейера v0.5. Требует: python>=3.10, pandas, numpy, scipy, networkx, scikit-learn, statsmodels, reverse_geocoder.
# Тексты: GITenberg-клоны в ../raw_repos и OCR с archive.org в $CORPUS_DIR (tools/fetch_corpus.py).
set -euo pipefail
cd "$(dirname "$0")"
# сайт: репозиторий, в котором лежит pipeline/ (по умолчанию), или отдельная папка ../site
if [ -z "${SITE:-}" ]; then if [ -f ../index.html ]; then SITE=..; else SITE=../site; fi; fi
SITE=$(cd "$SITE" && pwd); export SITE
# исходные тексты держим вне репозитория сайта (они не публикуются): рядом с ним
export CORPUS_DIR=${CORPUS_DIR:-$SITE/../siberia_corpus}   # OCR с archive.org (tools/fetch_corpus.py, tools/ingest_queue.py)
export RAW_PG=${RAW_PG:-$SITE/../raw_repos}                # клоны GITenberg (Project Gutenberg)
export ILL_CACHE=${ILL_CACHE:-$SITE/../illus}               # кэш сканов IA для иллюстраций и страниц
python3 tools/fetch_corpus.py data/corpus_plan.csv "$CORPUS_DIR" > /dev/null   # тексты книг плана, которых ещё нет (скачанные пропускаются)
python3 tools/ingest_queue.py "$SITE"   # новые книги из очереди рабочего места: скачать тексты, внести в план корпуса
python3 analysis/01_clean.py          # очистка OCR/PG, контроль качества
python3 analysis/02_segment.py        # главы/абзацы, паратекст, TEI P5
python3 analysis/lexicon.py           # словарь этнонимов (10 языков)
python3 analysis/gazetteer.py         # газеттир
python3 analysis/03_extract.py        # упоминания, регион абзаца, ручные маршруты
python3 analysis/04_annotate.py       # правила v1 (только как кандидаты)
python3 analysis/05_analyze.py        # базовая аналитика → site_data
cd analysis
python3 07a_routes_auto.py            # автомаршруты всех книг + проверка по ручным
python3 07b_relations.py              # диады, профили, сети по периодам
python3 07c_discourse.py              # дискурсы (вымирание, цивилизационная иерархия, …)
python3 07d_colloc_ngram.py           # коллокации по этносам, Ngram-датасеты
python3 07e_intertext.py              # сеть цитирований и заимствований
python3 07f_topics_keyness.py         # NMF-темы и ключевые слова
python3 07g_journeys.py               # путешествия: восстановленные маршруты + черновики с доказательствами, проверка
# python3 07h_review_import.py  # ВНИМАНИЕ: однократный импорт проверки 2026-11; повторный запуск перезапишет правки рабочего места
#          # импорт проверки маршрутов по тексту с контролем цитат и абзацев
python3 07i_geocode_new_places.py     # координаты новых мест маршрутов: сверка с GeoNames
python3 07j_manual_coords.py          # ручные оценки координат для мест, не найденных в справочниках (≈, ждут проверки)
python3 08a_illustrations.py --new    # иллюстрации и карты по сканам Internet Archive — только для новых книг (полный разбор: без --new, несколько часов; кэш томов в $ILL_CACHE)
# python3 08_expert_sample.py         # ВНИМАНИЕ: пересоздаёт выборку — запускать только для новой разметки
python3 09_expert_models.py           # оценки по ручной выборке, модели, точность правил
cd ..
python3 analysis/06_dashboard_data.py && python3 analysis/06b_dashboard_research.py
python3 analysis/08d_page_index.py          # абзацы библиотеки ↔ страницы сканов IA
python3 analysis/08c_illustrations_gutenberg.py   # иллюстрации из HTML-изданий Gutenberg
python3 analysis/10c_titles.py && python3 analysis/10_build_site.py && python3 "$SITE"/pipeline/tools/bibliography.py && python3 analysis/10b_book_places.py && python3 analysis/10d_evidence.py && python3 analysis/08b_illustrations_site.py   # данные сайта, иллюстрации с учётом проверки
python3 analysis/11_export_lpf.py           # газеттир в Linked Places Format (WHG) и маршруты в GeoJSON
python3 "$SITE"/pipeline/validation/check_places.py --filter-export   # в газеттир — только места, названные в абзацах корпуса
python3 "$SITE"/pipeline/tools/reception.py   # отклики в печати на книги корпуса (перед seo_pages)
python3 "$SITE"/pipeline/tools/og_cards.py 2>/dev/null || true   # картинки превью ссылок для книг, народов, мест (img/og/; нужны playwright и Chrome)
python3 "$SITE"/pipeline/tools/seo_pages.py 2>/dev/null || true   # страницы для поисковиков и превью: книги, народы, места, маршруты (/r/); sitemap.xml, robots.txt
python3 "$SITE"/pipeline/validation/verify_all.py   # белый список данных, сверенных с текстами (сайт показывает только его)
python3 "$SITE"/pipeline/tools/reuse_clean.py   # общие отрывки: без пометок библиотек и каталогов издателей
python3 "$SITE"/pipeline/tools/reuse_ack.py   # общие отрывки: фамилия источника рядом с отрывком (сноска, соседние абзацы)
python3 "$SITE"/pipeline/tools/network_data.py   # сети вкладки «Связи» с предложениями и абзацами-доказательствами (после verify_all)
python3 "$SITE"/pipeline/tools/reader_data.py   # библиотека и читалка: оглавления, служебные абзацы, файлы изданий в Internet Archive (--fetch — обновить)
python3 "$SITE"/pipeline/tools/evidence_joins.py   # свидетельства конкорданса: продолжения абзацев → головной абзац, без служебных строк (после reader_data; исходные строки — из analysis/10d_evidence.py, поэтому запускать сразу после него)
python3 "$SITE"/pipeline/tools/search_index.py   # полнотекстовый индекс конкорданса (data/search/), после reader_data
python3 "$SITE"/pipeline/validation/check_numbers.py   # числа в текстах сайта против данных (ошибка при расхождении)
python3 "$SITE"/pipeline/tools/route_gaps.py   # перегоны > 800 км с местами по пути — очередь проверки в рабочем месте
python3 tools/ingest_queue.py "$SITE" --finalize   # отметить в очереди книги, попавшие в библиотеку
gzip -nkf data/mentions.csv data/annotations.csv   # копии для репозитория (сами CSV большие и в git не хранятся)
