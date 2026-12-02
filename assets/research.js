/* Страница «Данные» (файлы, поля, лицензии, как открыть, как цитировать). window.Research.data(V, ctx).
   Прежняя страница «Свидетельства» заменена конкордансом (assets/concordance.js). */
window.Research = (() => {
  const plural = (n, one, few, many) => n % 10 === 1 && n % 100 !== 11 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? few : many;
  const cache = {};
  const getJ = (u) => (cache[u] ||= fetch(u).then((r) => (r.ok ? r.json() : null)).catch(() => null));
  const WHG = {url: null}; // ссылка на опубликованный набор в World Historical Gazetteer (набор № 1796)

  async function data(V, C) {
    const {get, esc, fmt, EN, project} = C;
    const T = (ru, en) => (EN ? en : ru);
    const [P, works, groups, places, PC] = await Promise.all([project(), get('works.json'), get('groups.json'), get('places.json'), get('places_count.json').catch(() => ({attested: 0}))]);
    const v = P.version || '1.0', yr = P.year || new Date().getFullYear();
    const ds = P.datasets || [];
    const F = [
      ['data/works.json', T('Паспорта книг: автор, заглавие, издание, страна автора, тип и годы поездки, период, объём текста, число упоминаний народов', 'Book records: author, title, edition, author’s country, type and years of the journey, period, text size, mentions of peoples'), 'JSON', 'CC BY 4.0'],
      ['texts/<книга>.json', T('Тексты по абзацам: [номер, тип, регион, о Сибири, текст, упоминания групп [начало, конец, группа]]', 'Texts by paragraph: [number, type, region, about Siberia, text, group mentions [start, end, group]]'), 'JSON', T('тексты изданы до 1931 г. (копии Internet Archive и Project Gutenberg); разметка — CC BY 4.0', 'texts published before 1931 (copies from the Internet Archive and Project Gutenberg); annotation CC BY 4.0')],
      ['data/groups.json', T('Народы и группы: названия, формы в источниках, частоты, ряды по десятилетиям, коллокации, книги (by_work), схематичные ареалы', 'Peoples and groups: names, forms in the sources, frequencies, decade series, collocations, books (by_work), schematic areas'), 'JSON', 'CC BY 4.0'],
      ['data/places.json', T('Места: координаты и их источник (GeoNames, Wikidata, вручную), упоминания, книги, народы в тех же абзацах', 'Places: coordinates and their source (GeoNames, Wikidata, manual), mentions, books, peoples in the same paragraphs'), 'JSON', 'CC BY-NC 4.0'],
      ['data/geo/<книга>.json', T('Упоминания мест по абзацам: [абзац, место, начало, конец]', 'Place mentions by paragraph: [paragraph, place, start, end]'), 'JSON', 'CC BY-NC 4.0'],
      ['data/evidence/g|p/<id>.json', T('Указатель упоминаний для конкорданса: все абзацы о группе или месте с фрагментом текста и положением упоминания', 'Mention index for the concordance: all paragraphs about a group or place with a text fragment and the position of the mention'), 'JSON', 'CC BY 4.0'],
      ['data/search/meta.json, ix/, t/', T('Полнотекстовый индекс конкорданса: словарь нормализованных словоформ с номерами абзацев (шарды по первым буквам) и тексты абзацев блоками по 100; описание формата — pipeline/tools/search_index.py', 'Full-text index of the concordance: a dictionary of normalised word forms with paragraph numbers (sharded by initial letters) and paragraph texts in blocks of 100; format described in pipeline/tools/search_index.py'), 'JSON', 'CC BY 4.0'],
      ['data/routes.json, data/review/journeys_review.json', T('Маршруты: остановки с подтверждающим абзацем и цитатой', 'Routes: stops with the supporting paragraph and quotation'), 'JSON', 'CC BY-NC 4.0'],
      ['data/export/iter-sibiricum-routes.geojson', T('Маршруты для ГИС (QGIS, ArcGIS)', 'Routes for GIS (QGIS, ArcGIS)'), 'GeoJSON', 'CC BY-NC 4.0'],
      ['data/export/iter-sibiricum-places.lpf.jsonld', T('Газеттир мест в формате Linked Places (для World Historical Gazetteer)', 'Gazetteer of places in Linked Places Format (for the World Historical Gazetteer)'), 'JSON-LD', 'CC BY-NC 4.0'],
      ['data/areas1914.geojson', T('Ареалы 12 народов, оцифрованные с «Этнографической карты Азиатской России» (1914)', 'Areas of 12 peoples digitised from the Ethnographic Map of Asiatic Russia (1914)'), 'GeoJSON', 'CC BY-NC 4.0'],
      ['data/illustrations.json', T('Иллюстрации: книга, страница, тип, подпись, народы, регион', 'Illustrations: book, page, type, caption, peoples, region'), 'JSON', 'CC BY 4.0'],
      ['data/networks.json, data/reuse.json', T('Сети совместных упоминаний групп по периодам; межтекстовые заимствования', 'Co-mention networks of groups by period; text reuse between books'), 'JSON', 'CC BY 4.0'],
      ['data/oldmaps/, data/tiles/*.pmtiles', T('Сканы карт 1822 и 1914 гг., их привязка; тайлы подложек', 'Scans of the 1822 and 1914 maps, their georeferencing; base map tiles'), 'JPEG/PNG, PMTiles', T('сканы — общественное достояние; Natural Earth — общественное достояние; привязка — CC BY-NC 4.0', 'scans: public domain; Natural Earth: public domain; georeferencing: CC BY-NC 4.0')],
    ];
    const BASE = 'https://iter-sibiricum.ru/';
    const py = `import pandas as pd, requests
BASE = "${BASE}"
works = pd.DataFrame(requests.get(BASE + "data/works.json").json())
ev = requests.get(BASE + "data/evidence/g/buryat.json").json()["r"]
rows = pd.DataFrame(ev, columns=["work", "paragraph", "about_siberia", "fragment", "marks", "places"])
rows = rows.merge(works[["id", "author", "nat", "period", "j0"]], left_on="work", right_on="id")
print(rows.groupby("nat").size().sort_values(ascending=False))   # кто чаще писал о бурятах`;
    const r = `library(jsonlite); library(dplyr)
base  <- "${BASE}"
works <- fromJSON(paste0(base, "data/works.json"))
works %>% group_by(period) %>% summarise(books = n(), per10k = mean(per10k))`;
    const qgis = T('QGIS: «Слой → Добавить слой → Векторный слой», источник — адрес', 'QGIS: “Layer → Add Layer → Vector Layer”, source — the URL') + ` ${BASE}data/export/iter-sibiricum-routes.geojson`;
    const cite = `${T('Iter Sibiricum: европейские травелоги о Сибири и её народах, 1800–1930 : цифровой ресурс', 'Iter Sibiricum: European Travelogues of Siberia and Its Peoples, 1800–1930: digital resource')} / ${T('рук. П. В. Алексеев', 'led by P. Alekseev')}. — ${T('Версия', 'Version')} ${v}. — ${yr}. — URL: ${BASE} (${T('дата обращения', 'accessed')}: ${new Date().toLocaleDateString(EN ? 'en-GB' : 'ru-RU')}).`;
    const nb = `https://colab.research.google.com/github/pavelaleks/iter-sibiricum/blob/main/notebooks/iter_sibiricum_quickstart.ipynb`;
    V.innerHTML = `<section class="band data-pg" data-noi18n><div class="wrap">
      <h1>${T('Данные', 'Data')}</h1>
      <p class="lede">${T(`Все данные, представленные на сайте, доступны в открытых файлах: ${works.length} книг, ${groups.length} групп, ${fmt(PC.attested)} мест газеттира, тексты по абзацам, маршруты, иллюстрации. Их можно загрузить целиком, открыть в Python, R или QGIS и цитировать с указанием версии.`, `All data presented on the site are available as open files: ${works.length} books, ${groups.length} groups, ${fmt(PC.attested)} gazetteer places, texts by paragraph, routes and illustrations. They can be downloaded in full, opened in Python, R or QGIS, and cited by version.`)}</p>
      <h2>${T('Наборы с DOI', 'Datasets with a DOI')}</h2>
      <ul class="data-ds">${ds.map((d) => `<li><a href="https://doi.org/${esc(d.doi)}">${esc(d.title)}</a> · doi:${esc(d.doi)} · ${esc(d.license)}</li>`).join('')}<li>${T('Код и все файлы сайта', 'Code and all site files')}: <a href="https://github.com/pavelaleks/iter-sibiricum">github.com/pavelaleks/iter-sibiricum</a> · ${T('код — MIT', 'code: MIT')}</li></ul>
      <h2>${T('Файлы', 'Files')}</h2>
      <div class="tbl"><table class="stack"><thead><tr><th>${T('Файл', 'File')}</th><th>${T('Что внутри', 'Contents')}</th><th>${T('Формат', 'Format')}</th><th>${T('Лицензия', 'Licence')}</th></tr></thead>
        <tbody>${F.map(([f, d, fm, l]) => `<tr><td><code>${/[<|,*]/.test(f) ? esc(f) : `<a href="${esc(f)}">${esc(f)}</a>`}</code></td><td>${esc(d)}</td><td>${esc(fm)}</td><td>${esc(l)}</td></tr>`).join('')}</tbody></table></div>
      <p class="small mute">${T('Все файлы доступны по адресу сайта (например, ', 'All files are available at the site address (e.g. ')}<code>${BASE}data/works.json</code>${T(') без ключей доступа и ограничений, поэтому к ним можно обращаться непосредственно из программного кода.', ') without access keys or restrictions and can be read directly from code.')}</p>
      <h2>${T('Как открыть', 'How to open')}</h2>
      <div class="cols"><div><h3>Python</h3><pre class="code">${esc(py)}</pre></div><div><h3>R</h3><pre class="code">${esc(r)}</pre><h3>QGIS</h3><p class="small">${esc(qgis)}</p></div></div>
      <p><a class="btnlike" href="${nb}" target="_blank" rel="noopener">${T('Открыть учебный блокнот в Google Colab', 'Open the example notebook in Google Colab')}</a> <span class="small mute">${T('без установки: загрузка данных, частоты по периодам, сравнение авторов разных стран, маршруты на карте', 'no installation: loading the data, frequencies by period, comparing authors from different countries, routes on a map')}</span></p>
      <h2 id="whg">${T('Во Всемирном историческом газеттире', 'In the World Historical Gazetteer')}</h2>
      <p>${T('<a href="https://whgazetteer.org/" target="_blank" rel="noopener">World Historical Gazetteer</a> (WHG) — открытый международный справочник исторических мест, который ведёт Питтсбургский университет. В нём собраны наборы мест из многих исследовательских проектов, связанные между собой и с Wikidata и GeoNames: по одному названию можно найти, где и когда так называли место и в каких источниках.', 'The <a href="https://whgazetteer.org/" target="_blank" rel="noopener">World Historical Gazetteer</a> (WHG) is an open international index of historical places run by the University of Pittsburgh. It brings together place datasets from many research projects, linked to each other and to Wikidata and GeoNames, so that a single name can be traced to the places, periods and sources in which it was used.')}</p>
      <p>${T(`В WHG передан газеттир проекта: ${fmt(PC.attested)} мест — места справочника и остановки восстановленных маршрутов, каждое из которых названо хотя бы в одном абзаце корпуса. Главная ценность нашего набора — названия в той форме, в какой их записали европейские путешественники (Kaminskoi Zavod, Altin Kool; Kiachta, Kiahta, Kiakhta), с годом поездки и ссылкой на абзац книги в нашей библиотеке. По таким написаниям исследователь, читающий травелог или архивный документ, может опознать место, а из WHG попасть прямо в текст источника.`, `The project gazetteer has been submitted to WHG: ${fmt(PC.attested)} places, comprising the reference places and the stops of reconstructed routes, each named in at least one paragraph of the corpus. Its chief contribution is the place names as recorded by European travellers (Kaminskoi Zavod, Altin Kool; Kiachta, Kiahta, Kiakhta), with the year of the journey and a link to the paragraph of the book in our library. A researcher reading a travelogue or an archival document can identify a place by such a spelling and go from WHG straight to the source text.`)}</p>
      <p class="small">${WHG.url ? `<a class="btnlike" href="${esc(WHG.url)}" target="_blank" rel="noopener">${T('Наш набор в WHG', 'Our dataset in WHG')}</a> ` : `${T('Состояние: набор загружен и проходит проверку редакции WHG; ссылка появится здесь после публикации.', 'Status: the dataset is uploaded and under review by the WHG editors; a link will appear here once it is published.')} `}${T('Тот же файл можно скачать и здесь', 'The same file can be downloaded here')}: <a href="data/export/iter-sibiricum-places.lpf.jsonld">iter-sibiricum-places.lpf.jsonld</a> (Linked Places Format, CC BY-NC 4.0). ${T('Тип места у остановок маршрутов (населённый пункт, река, станция и т. п.) определён по названию автоматически.', 'The place type of route stops (settlement, river, station, etc.) was assigned automatically from the name.')}</p>
      <h2>${T('Как цитировать', 'How to cite')}</h2>
      <pre class="code">${esc(cite)}</pre>
      <p class="small">${T('Для отдельной книги или абзаца — кнопка «цитировать» в режиме чтения и в конкордансе (ГОСТ Р 7.0.100, Chicago, BibTeX). Машиночитаемое описание ресурса — ', 'For a single book or paragraph use the “cite” button in the reader and in the concordance (GOST R 7.0.100, Chicago, BibTeX). Machine-readable description of the resource: ')}<a href="CITATION.cff">CITATION.cff</a>.</p>
      <h2>${T('Версии', 'Versions')}</h2>
      <p class="small">${T(`Текущая версия данных — ${esc(v)}. Каждое изменение сайта и данных записано в истории репозитория; версии наборов на Zenodo неизменяемы. На этой странице указаны общие DOI наборов, которые ведут к последней версии; чтобы ссылка в публикации вела именно к использованным данным, следует указывать DOI версии (для версии 1.0.0 — 10.5281/zenodo.24531925 и 10.5281/zenodo.24532196).`, `Current data version: ${esc(v)}. Every change of the site and data is recorded in the repository history; Zenodo versions are immutable. This page gives the concept DOIs of the datasets, which resolve to the latest version; to cite the exact data used, give the version DOI (for version 1.0.0: 10.5281/zenodo.24531925 and 10.5281/zenodo.24532196).`)} <a href="https://github.com/pavelaleks/iter-sibiricum/commits/main">${T('История изменений', 'Change history')}</a>.</p>
      <h2>${T('Нашли ошибку?', 'Found an error?')}</h2>
      <p class="small">${T('У каждого абзаца в читалке и у каждой выборки конкорданса есть ссылка «Сообщить об ошибке»: она открывает задачу на GitHub с уже заполненными книгой и абзацем или письмо, если учётной записи GitHub нет. Само сообщение не вносит изменений на сайт: коллектив проекта сверяет его с текстом источника и учитывает исправление в следующей версии данных.', 'Each paragraph in the reader and each concordance selection has a “Report an error” link: it opens a GitHub issue with the book and paragraph filled in, or an e-mail if you have no GitHub account. Reports do not alter the site automatically: the project team checks each one against the source text and incorporates corrections in the next data release.')}</p>
    </div></section>`;
  }
  return {data};
})();
