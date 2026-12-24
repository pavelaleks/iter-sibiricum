# Iter Sibiricum

**European travelogues about Siberia and its peoples, 1800–1930.** A digital research resource with routes, texts, peoples, places and open data.

[![Website](https://img.shields.io/badge/website-iter--sibiricum.ru-a3173a)](https://iter-sibiricum.ru/)
[![Catalogue DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.24531924.svg)](https://doi.org/10.5281/zenodo.24531924)
[![Atlas DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.24532195.svg)](https://doi.org/10.5281/zenodo.24532195)
[![Zenodo community](https://img.shields.io/badge/Zenodo-community%20iter--sibiricum-1682d4)](https://zenodo.org/communities/iter-sibiricum)
[![Open in Colab](https://colab.research.google.com/assets/colab-badge.svg)](https://colab.research.google.com/github/pavelaleks/iter-sibiricum/blob/main/notebooks/iter_sibiricum_quickstart.ipynb)
[![Code: MIT](https://img.shields.io/badge/code-MIT-informational)](LICENSE)
[![Data: CC BY / CC BY-NC](https://img.shields.io/badge/data-CC%20BY%204.0%20%7C%20CC%20BY--NC%204.0-lightgrey)](LICENSE-DATA.md)

Русская версия: [README.ru.md](README.ru.md)

*Iter* is Latin for "road, journey, itinerary". Eighteenth-century scholars used the word both for an expedition and for its written report, as in Linnaeus's *Iter Lapponicum* (1732). The resource takes its name from that tradition and from its three foundations: routes, texts and encounters along the way.

The resource was built in a two-year project funded by the Russian Science Foundation (grant No. [25-28-20397](https://rscf.ru/project/25-28-20397/)) and the Government of the Altai Republic. The project studied how European travellers perceived and described inter-ethnic relations in Siberia. This repository holds the website (served by GitHub Pages from `main`), every data file it shows, and the reproducible pipeline that builds them from the source texts.

**Website:** https://iter-sibiricum.ru/ (English: https://iter-sibiricum.ru/?lang=en)

---

## Contents

- [The corpus at a glance](#the-corpus-at-a-glance)
- [What the website offers](#what-the-website-offers)
- [Repository layout](#repository-layout)
- [Data model](#data-model)
- [Annotation scheme](#annotation-scheme)
- [Open exports: GeoJSON and Linked Places (JSON-LD)](#open-exports-geojson-and-linked-places-json-ld)
- [Using the data in Python](#using-the-data-in-python)
- [Using the data in QGIS](#using-the-data-in-qgis)
- [Rebuilding the data](#rebuilding-the-data)
- [Datasets on Zenodo and how to cite](#datasets-on-zenodo-and-how-to-cite)
- [Licences](#licences)
- [Known limitations](#known-limitations)
- [Team](#team)
- [Contributing](#contributing)

---

## The corpus at a glance

| | |
|---|---|
| Editions | 111 travel accounts, published 1802–1930 |
| Languages | 9 (English 69, French 18, German 14, Finnish 3, Italian 2, Danish 2, Norwegian, Polish, Czech) |
| Size | ≈ 11.7 million words; 172,066 numbered paragraphs |
| Peoples | 42 groups (21 indigenous); 47,556 mentions, 26,752 of them in paragraphs about Siberia |
| Places | 101 gazetteer places + 4,206 route stops = 4,307 places in the Linked Places export |
| Routes | 141 journeys on the map; 13,144 records of nights, stops and places passed, each backed by a paragraph |
| Networks | 42 groups and 434 co-mention edges; 280 citation links and 86 text-reuse links between books |
| Illustrations | 3,296 images from 90 books |
| Historical maps | *Charte vom Asiatischen Russland* (Weimar, 1822); *Ethnographic Map of Asiatic Russia* (1914), with 12 group areas vectorised |

Source texts come from the open collections of the Internet Archive (OCR) and Project Gutenberg. All were published before 1931.

## What the website offers

| Section | Address | What it does |
|---|---|---|
| Atlas | `#atlas` | MapLibre map/globe of routes coloured by period, places with uncertainty circles, 1914 areas of peoples, density and corridors. Includes a timeline player, the 1822 and 1914 maps as basemaps, and PNG/GeoJSON export of any view |
| Library and reader | `#library`, `#book-<id>`, `#book-<id>-p<NNNNN>` | A catalogue with collections and filters, and a reader with permanent paragraph anchors. The reader shows the Internet Archive scan and the route map beside the text and can cite any paragraph (GOST R 7.0.100, Chicago, BibTeX) |
| Concordance | `#concordance` | Full-text KWIC search across all texts, run on a static index with no server. Also searches by people or place, shows distribution per 10,000 words, and compares two subsets A/B. Exports CSV |
| Peoples | `#people-<id>`, `/p/<id>/` | One card per group: forms of the name in the sources, mentions by decade, collocations, n-grams, discourses and verified quotations |
| Links | `#links` | Co-mention network of peoples and the intertextual network of books (citations, shared passages). Shown as a 2D graph (d3) or a 3D graph (3d-force-graph); every edge opens its textual evidence. Exports CSV for Gephi |
| Analytics | `#analytics` | The corpus on a timeline, peoples by decade, who writes about whom, Ngram, keyness, discourses, NMF topics and shared passages |
| Semantic search | `#concordance/meaning`, `#analytics/motifs` | Paragraph embeddings (bge-m3): 48 ready-made thematic selections, "similar passages in other authors" and a map of 40 motifs. Also a beta free-text query (multilingual-e5-small, runs in the browser) |
| Illustrations | `#illustrations` | 3,296 images from the books, filterable by book |
| Research | — | Project publications and a curated digest of new literature on the topic (Atom feeds per people, place, book and theme) |
| Data | `#data` | Files, licences, code samples, citation formats and changelog |

Static pages for search engines and sharing are built for books (`/b/<id>/`), routes (`/r/<id>/`), peoples (`/p/<id>/`) and places (`/pl/<id>/`), in Russian and English (`/en/…`). Each has its own link-preview image with a map (`img/og/`, made by `pipeline/tools/og_cards.py`). They carry schema.org JSON-LD (`Book`, `Trip`, `Place`; `Dataset` and `WebSite` on the home page).

## Repository layout

```
.
├── index.html, admin.html, 404.html   single-page site (no build step)
├── assets/                     JS modules (atlas2, library, concordance, links, analytics, semantic…) and vendored libraries
├── texts/<book>.json           111 segmented and annotated texts (≈ 72 MB)
├── data/
│   ├── works.json              catalogue of editions
│   ├── groups.json             peoples: forms, counts, series, collocations, quotes
│   ├── places.json             gazetteer of 101 core places
│   ├── geo/<book>.json         place mentions per book
│   ├── routes.json             routes as shown on the site
│   ├── areas1914.geojson       areas of peoples after the 1914 ethnographic map
│   ├── export/                 open exports: Linked Places (JSON-LD) and routes (GeoJSON)
│   ├── evidence/{g,p}/         concordance index of paragraphs per people / place
│   ├── net/                    co-mention and intertext networks with evidence
│   ├── search/                 static full-text index (ix/) and text blocks (t/)
│   ├── semantic/               embedding-based selections, motifs, neighbours
│   ├── books/, pages/          reader data: tables of contents, joins, scan page mapping
│   ├── tiles/                  PMTiles: basemap, relief, georeferenced 1822 and 1914 maps
│   ├── verification.json       whitelist of data checked against the texts
│   └── README.md               field-by-field description (in Russian)
├── notebooks/                  quick-start Jupyter notebook
├── pipeline/                   reproducible pipeline (Python), dictionaries, tests, reports
│   ├── analysis/               numbered steps 00–11
│   ├── tools/, validation/     site data builders and checks
│   ├── semantic/               embeddings pipeline (GitHub Actions)
│   ├── literature/             literature digest harvester
│   └── data/                   CSV sources: ethnonyms, groups, places, works, itineraries…
├── CITATION.cff, .zenodo.json  citation and archiving metadata
└── LICENSE, LICENSE-DATA.md    code and data licences
```

## Data model

### Identifiers

Every object has a stable, human-readable identifier. Each identifier resolves to a URL on the website.

| Object | Identifier | Example | URL |
|---|---|---|---|
| Book (edition) | author surname + year of publication | `lansdell1883`, `nansen1914_no` | `#book-lansdell1883`, `/b/lansdell1883/` |
| Paragraph | book + five-digit number | `lansdell1883` / `00047` | `#book-lansdell1883-p00047` |
| People (group) | snake_case English name | `buryat`, `kazakh_kirghiz` | `#people-buryat`, `/p/buryat/` |
| Place | snake_case name; `new:` prefix for places added while reconstructing routes | `irkutsk`, `new:solikamsk` | `/pl/irkutsk/` |

Underscores in data identifiers become hyphens in website addresses (`evenki_even` → `#people-evenki-even`). Paragraph numbers are permanent: later corrections to segmentation never renumber paragraphs, so citations stay valid.

### Texts — `texts/<book>.json`

```json
{"id": "lansdell1883",
 "p": [["00047", "t", "east_siberia", 1, "Perhaps I may add, however, …", [[237, 253, "political_exiles"]]],
       ["00049", "c", "east_siberia", 1, "…", [], "00047"]]}
```

Each paragraph is an array:

| # | Field | Values |
|---|---|---|
| 0 | number | five-digit permanent paragraph number |
| 1 | type | `t` text · `h` heading · `n` note · `c` continuation of a paragraph split by a page break · `x` running head, table of contents or index line · `b` digitiser's boilerplate |
| 2 | region | `west_siberia`, `east_siberia`, `far_east`, `yakutia_ne`, `kamchatka_chukotka`, `arctic_siberia`, `kazakh_steppe`, `urals`, `european_russia`, `mongolia`, `manchuria`, `china`, `japan_korea`, `europe`, `america`, `elsewhere` or `null` |
| 3 | about Siberia | `1` if the paragraph is about Siberia, including the Steppe region and the Far East. This is decided by the places in the paragraph or, failing that, in the chapter |
| 4 | text | paragraph text as in the source |
| 5 | mentions | `[[start, end, group_id], …]`, character offsets into the text |
| 6 | head | only for type `c`: number of the head paragraph it continues |

### Catalogue — `data/works.json`

One record per edition. Key fields:

- **Identity:** `id`, `label`, `author`, `title`, `title_short`, `year` (publication), `place`, `publisher`, `bib`.
- **Language:** `lang`, `orig_lang`, `translation`.
- **Author:** `nat` / `nationality` (author's country), `gender`, `role`.
- **Journey:** `stay` (type of journey: `transit`, `expedition`, `voyage`, `exile`, `war`, `residence`, `pow`, `compilation`); `j0`, `j1` (years of the journey, `null` for compilations); `period` (`P1` before 1855 · `P2` 1856–1880 · `P3` 1881–1904 · `P4` 1905–1917 · `P5` 1918–1930, by year of the journey).
- **Counts:** `words`, `words_sib` (words in Siberian paragraphs), `mentions`, `per10k`, `top_groups`.
- **Sources:** `sources` (Internet Archive / Project Gutenberg URLs).

### Peoples — `data/groups.json`

- **Identity:** `id`, `name`, `name_en`, `category` (`indigenous`, `generic`, `settler`, `social`, `neighbour`, `foreign`), `family` (language family), `forms` (spellings found in the sources, e.g. *Buriats, Bouriates, Burjäten*).
- **Counts:** `mentions` and `works` (in Siberian paragraphs), `series` (by decade), `by_work`.
- **Context:** `collocations`, `discourses`, `places`, `areas`, `quotes` (`work`, `pid`, `text`).

### Places

- **`data/places.json`:** the 101 core places, with `id`, `name`, `lat`, `lon`, `coord` (source of the coordinates), `region`, `sib`, `type`, `mentions`, `works`, `top_works` and `groups`.
- **`data/geo/<book>.json`:** place mentions as `[[paragraph, place_id, start, end], …]`.

### Networks — `data/net/`

- **`groups.json`:** co-mention network of peoples. It has `nodes` (with mentions per book `w`) and `edges` `{a, b, w, s}`. A pair counts only when both groups are named in the same sentence of a Siberian paragraph; `s` points to the evidence sentences in `groups_ev.json`.
- **`intertext.json`:** links between books and earlier authorities. Each link is `{s, t, type, n, p}`, where `type` is `cites` (the predecessor's surname appears in a paragraph) or `reuse` (a shared passage), and `p` lists the paragraphs.

### Verification whitelist — `data/verification.json`

`pipeline/validation/verify_all.py` checks derived data against the source texts and writes this whitelist. It covers route stops (`book:paragraph:place`), citation edges, quotations on people cards and tags on illustrations. The website and the exports show only whitelisted items. A GitHub Action (`verify.yml`) rebuilds the whitelist whenever data change.

## Annotation scheme

The texts are annotated in layers. Each layer points back to paragraphs, so any number on the site can be traced to the passage that produced it.

1. **Structure.** OCR text is cleaned and split into paragraphs with permanent numbers and a type (see above). Running heads, page numbers, tables of contents and indexes are marked `x` and excluded from counts. Paragraphs broken by a page break are joined to their head (`c` → head) without renumbering.
2. **Geography of the paragraph.** Every paragraph gets a region and an "about Siberia" flag. Frequencies on the site are normalised per 10,000 words of Siberian text.
3. **Peoples.** Rule-based recognition of ethnonyms in 9 languages. `pipeline/data/ethnonyms.csv` holds the rules (`ethnonym_id, source_form, group_id, conf, lang, pattern, ci, note`); `pipeline/data/groups.csv` holds the 41 groups (`group_id, name_ru, name_en, category, subcategory, language_family`).
   - **Source word vs people.** The word in the source and the people it refers to are kept apart. Historical exonyms are mapped to modern groups with a confidence level: *Kirghiz* (19th c.) → Kazakhs, *Ostyak* → Khanty / Ket / Selkup, *Kalmyk* in the Altai → Altaians.
   - **Ambiguous names.** Group cards note where a name is ambiguous.
4. **Places.** A gazetteer matches places to GeoNames and Wikidata. Coordinates come from GeoNames or were set manually (`coord_source`); approximate positions are flagged `certainty: less-certain`.
5. **Routes.** Itineraries are reconstructed from the texts. Each stop has a supporting paragraph and passes the automatic check that the place is named in it.
   - **Route status:** `checked` = reconstructed and checked automatically; `verified` = confirmed by an expert; `no_journey` = the book does not describe the author's own journey.
6. **Relations between texts.** Two kinds of links are recorded:
   - **Citations:** names of predecessors, excluding self-references and anachronisms.
   - **Text reuse:** shared 8-grams, split into attributed quotation, quotation marks, unattributed overlap and self-repetition. Library notices and publishers’ catalogues are excluded (`pipeline/tools/reuse_clean.py`).
7. **Interpretive layer** (evaluations, frames, types of relations, stereotypes). An expert annotation of a stratified sample is in progress. It will be released and shown on the site only after expert review.

## Open exports: GeoJSON and Linked Places (JSON-LD)

Both files are part of the atlas and are licensed CC BY-NC 4.0.

| File | Format | Content |
|---|---|---|
| [`data/export/iter-sibiricum-routes.geojson`](data/export/iter-sibiricum-routes.geojson) | GeoJSON, EPSG:4326 | 141 journeys. Each journey is a `LineString`, or a `MultiLineString` where it crosses 180° |
| [`data/export/iter-sibiricum-places.lpf.jsonld`](data/export/iter-sibiricum-places.lpf.jsonld) | [Linked Places Format v1.1](https://github.com/LinkedPasts/linked-places-format) (GeoJSON-LD) | 4,307 places named in at least one paragraph, with name forms as attested in the books |

The places file is also submitted to the [World Historical Gazetteer](https://whgazetteer.org) as dataset No. 1796.

**Route feature properties**

| Property | Meaning |
|---|---|
| `work` | book id |
| `author`, `edition_year` | author and year of the edition |
| `journey` | journey number within the book |
| `years` | years of travel, e.g. `"1910–1911"` |
| `status`, `status_en`, `status_ru` | verification status (see above) |
| `verified_by_expert` | `true` once an expert has confirmed the route |
| `stops[]` | ordered stops: `name`, `place` (place id), `paragraph` (URL of the supporting paragraph), `approx` (approximate coordinates) |

**Linked Places feature**

```json
{"type": "Feature",
 "@id": "https://iter-sibiricum.ru/data/export/iter-sibiricum-places.lpf.jsonld#paris",
 "properties": {"title": "Париж", "src": "gazetteer", "region": "europe", "in_siberia": false,
                "fclasses": ["P"], "ccodes": ["FR"]},
 "when": {"timespans": [{"start": {"earliest": "1802"}, "end": {"latest": "1928"}}]},
 "names": [{"toponym": "Paris",
            "citations": [{"label": "Henry Asselin, 1911",
                           "@id": "https://iter-sibiricum.ru/#book-asselin1911-p00027"}]}],
 "types": [{"label": "city"}],
 "geometry": {"type": "Point", "coordinates": [2.3488, 48.8534], "certainty": "certain"},
 "links": [{"type": "closeMatch", "identifier": "gn:575370"}]}
```

- **Feature ids.** The `@id` fragment is the place id. Places that first appeared as route stops have the prefix `route-` (`#route-solikamsk` ↔ `new:solikamsk` in the routes file).
- **`src`.** `gazetteer` for the core places, `route_stop` for the others.
- **`names[].citations`.** Every name form found in the books, each with links to the paragraphs that attest it.
- **`when`.** The span of journeys in which the place is mentioned.
- **`links`.** `closeMatch` to GeoNames (`gn:`) and Wikidata (`wd:`).

Remote URLs (always the current `main`):

```
https://iter-sibiricum.ru/data/export/iter-sibiricum-routes.geojson
https://iter-sibiricum.ru/data/export/iter-sibiricum-places.lpf.jsonld
https://raw.githubusercontent.com/pavelaleks/iter-sibiricum/main/data/export/iter-sibiricum-routes.geojson
https://raw.githubusercontent.com/pavelaleks/iter-sibiricum/main/data/export/iter-sibiricum-places.lpf.jsonld
```

## Using the data in Python

The examples below run from the repository root. `pip install geopandas rdflib` is enough. Any local path can be replaced with one of the remote URLs above. The [quick-start notebook](notebooks/iter_sibiricum_quickstart.ipynb) also opens in Colab.

### 1. Routes with GeoPandas

```python
import geopandas as gpd

routes = gpd.read_file("data/export/iter-sibiricum-routes.geojson")
print(routes[["work", "author", "years", "status"]].head())

# Length of each journey in km (equal-area projection centred on Siberia)
routes["km"] = routes.to_crs("+proj=aea +lat_1=50 +lat_2=70 +lon_0=100").length / 1000
print(routes.nlargest(5, "km")[["work", "years", "km"]])

# Journeys that started before 1856 (period P1); "years" can read "1910–1911" or "около 1914 (точно не указано)"
routes["start"] = routes["years"].str.extract(r"(\d{4})")[0].astype(int)
early = routes[routes["start"] < 1856]
early.plot(column="work", linewidth=1, figsize=(12, 6))
```

### 2. One point per stop, with its supporting paragraph

The routes file lists stops without their own coordinates. This example takes the coordinates from the Linked Places file and saves a point layer that can be opened in QGIS.

```python
import json
import geopandas as gpd
import pandas as pd

routes = gpd.read_file("data/export/iter-sibiricum-routes.geojson")
places = gpd.read_file("data/export/iter-sibiricum-places.lpf.jsonld")
with open("data/export/iter-sibiricum-places.lpf.jsonld", encoding="utf-8") as f:
    places["place_id"] = [feat["@id"].split("#")[1] for feat in json.load(f)["features"]]

stops = routes[["work", "author", "journey", "years", "stops"]].explode("stops", ignore_index=True)
stops = pd.concat([stops.drop(columns="stops"), pd.json_normalize(stops["stops"])], axis=1)
stops["place_id"] = stops["place"].str.replace("new:", "route-", regex=False)
stops = gpd.GeoDataFrame(stops.merge(places[["place_id", "geometry"]], on="place_id", how="left"),
                         geometry="geometry", crs=4326)

# Most visited places: number of books with a stop there
print(stops.groupby("place")["work"].nunique().sort_values(ascending=False).head(10))

stops.to_file("route_stops.gpkg", layer="stops")
```

### 3. Linked Places as JSON: name forms and their sources

```python
import json
import pandas as pd

with open("data/export/iter-sibiricum-places.lpf.jsonld", encoding="utf-8") as f:
    lpf = json.load(f)

rows = []
for feat in lpf["features"]:
    place = feat["@id"].split("#")[1]
    for name in feat["names"]:
        for c in name.get("citations", []):
            if "#book-" in c["@id"]:
                book, par = c["@id"].split("#book-")[1].rsplit("-p", 1)
                rows.append({"place": place, "toponym": name["toponym"],
                             "source": c["label"], "book": book, "paragraph": par})

forms = pd.DataFrame(rows)
print(forms[forms.place == "irkutsk"].groupby("toponym")["book"].nunique())
# Irkutsk, Irkoutsk, Irkutsker, Irkutsku, Irkucka …
```

### 4. Linked Places as RDF: SPARQL with rdflib

`rdflib` downloads the LPF context when it parses the file, so the first run needs internet access.

```python
import rdflib

g = rdflib.Graph()
g.parse("data/export/iter-sibiricum-places.lpf.jsonld", format="json-ld")

q = """
PREFIX lpo:  <https://github.com/LinkedPasts/linked-pasts-ontology/blob/main/lpo_latest.ttl#>
PREFIX cito: <http://purl.org/spar/cito#>
PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>
SELECT ?toponym ?source ?paragraph WHERE {
  <https://iter-sibiricum.ru/data/export/iter-sibiricum-places.lpf.jsonld#kiakhta>
      lpo:name_attestation ?n .
  ?n lpo:toponym ?toponym ;
     cito:cites ?paragraph .
  ?paragraph rdfs:label ?source .
  FILTER(CONTAINS(STR(?paragraph), "#book-"))
}
ORDER BY ?toponym ?source
"""
for row in g.query(q):
    print(row.toponym, "|", row.source, "|", row.paragraph)
# Kiachta | Archibald R. Colquhoun, 1900 | https://iter-sibiricum.ru/#book-colquhoun1900-p00228
# Kjachta | Adolph Erman, 1833         | https://iter-sibiricum.ru/#book-erman1833-p02088
```

### 5. From a stop or a mention back to the text

```python
import json

def paragraph(book, number):
    with open(f"texts/{book}.json", encoding="utf-8") as f:
        return next(p for p in json.load(f)["p"] if p[0] == number)

num, ptype, region, about_siberia, text, mentions, *head = paragraph("lansdell1883", "00047")
for start, end, group in mentions:
    print(group, "→", text[max(0, start - 60):end + 60])
```

## Using the data in QGIS

Both files are read through GDAL, the same library QGIS 3.x uses. The examples below were checked with GDAL 3.12.

**Opening the files**

1. **Layer → Add Layer → Add Vector Layer…**, source type *File*. Choose `iter-sibiricum-routes.geojson` and `iter-sibiricum-places.lpf.jsonld`; GDAL recognises the `.jsonld` file as GeoJSON by its content. To load from the web, choose source type *Protocol: HTTP(S)* and paste one of the URLs above.
2. **Attributes.** The places layer gets `title`, `src`, `region`, `in_siberia`, `fclasses`, `ccodes`, `coord_source` and `precision`. Nested arrays (`names`, `when`, `links`) are not imported as columns; read them with the Python examples above.
3. **Stops layer.** For a point layer with a link to the source paragraph for every stop, run Python example 2 and open `route_stops.gpkg`.

**Styling and filtering**

- **Colour by period** (the website's palette): *Symbology → Categorized* on the expression

  ```
  CASE
    WHEN to_int(regexp_substr("years", '(\\d{4})')) < 1856 THEN 'P1'
    WHEN to_int(regexp_substr("years", '(\\d{4})')) < 1881 THEN 'P2'
    WHEN to_int(regexp_substr("years", '(\\d{4})')) < 1905 THEN 'P3'
    WHEN to_int(regexp_substr("years", '(\\d{4})')) < 1918 THEN 'P4'
    ELSE 'P5'
  END
  ```

  with colours P1 `#b07a12`, P2 `#b5532c`, P3 `#7a3e8f`, P4 `#2f5d9a`, P5 `#1f7a6d`. The website assigns periods from `j0` in `works.json`, the first year of travel; this expression approximates it with the first year in `years`.
- **Filter a layer** (*Layer → Filter…*): `"work" = 'lansdell1883'`, or `"verified_by_expert" = true`.
- **Clickable sources.** In *Layer Properties → Actions*, add an *Open URL* action with `[% "paragraph" %]` on the stops layer. Clicking a stop then opens the paragraph in the reader.
- **Areas of peoples.** Add `data/areas1914.geojson`, the polygons after the 1914 ethnographic map. Its properties are `groups`, `term` (the map's own name for the people) and `source`.

**PyQGIS console**

```python
base = "/vsicurl/https://iter-sibiricum.ru/data/export/"
routes = QgsVectorLayer(base + "iter-sibiricum-routes.geojson", "Iter Sibiricum — routes", "ogr")
places = QgsVectorLayer(base + "iter-sibiricum-places.lpf.jsonld", "Iter Sibiricum — places", "ogr")
for lyr in (routes, places):
    assert lyr.isValid(), lyr.name()
    QgsProject.instance().addMapLayer(lyr)

places.setSubsetString('"in_siberia" = true')   # only core places in Siberia
```

## Rebuilding the data

All files in `data/` and `texts/` are produced by the pipeline.

```bash
python3 -m pip install -r pipeline/requirements.txt
bash pipeline/run_all.sh          # download → clean → segment → extract → routes → analytics → site data → checks
python3 -m http.server            # preview at http://localhost:8000
```

**Pipeline stages**

1. **Discovery and download.** Steps `00`, `fetch_kit/`, then `01_clean` (OCR clean-up).
2. **Segmentation.** `02_segment` with `segfix`: permanent paragraph numbers, paragraph types, joins across page breaks.
3. **Extraction.** `03_extract`, using the ethnonym rules and the gazetteer.
4. **Routes and relations.** Steps `07a`–`07j`: routes, relations, discourses, collocations and n-grams, intertext, topics and keyness, journeys, geocoding.
5. **Illustrations and scan pages.** Steps `08a`–`08d`.
6. **Site data and exports.** `10_build_site` builds the site data; `11_export_lpf` writes the LPF and GeoJSON exports.
7. **Checks and indexes.** The `tools/` and `validation/` scripts build the verification whitelist, the networks, the search index and the static pages.

**Raw sources.** The raw OCR and Gutenberg sources are kept outside the repository. Set their locations with `CORPUS_DIR`, `RAW_PG` and `ILL_CACHE`.

**Reproducibility.** Runs are deterministic: sorted index shards, gzip with `mtime=0`, and fixed seeds.

**Other pipelines.**
- **Embeddings:** `pipeline/semantic/`, run by `.github/workflows/semantic.yml`.
- **Literature digest:** `pipeline/literature/`, run by `.github/workflows/literature.yml`.

## Datasets on Zenodo and how to cite

| Dataset | Licence | Concept DOI (all versions) | Version 1.0.0 |
|---|---|---|---|
| **Catalogue of European Travel Accounts of Siberia (19th – early 20th c.)**: 109 editions, 103 authors, 119 digital copies, selection log of 168 candidates | CC BY 4.0 | [![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.24531924.svg)](https://doi.org/10.5281/zenodo.24531924) | [10.5281/zenodo.24531925](https://doi.org/10.5281/zenodo.24531925) |
| **Atlas of Peoples and Places in European Travel Accounts of Siberia**: groups, mention counts, places, network, routes, text reuse, citations (no texts) | CC BY-NC 4.0 | [![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.24532195.svg)](https://doi.org/10.5281/zenodo.24532195) | [10.5281/zenodo.24532196](https://doi.org/10.5281/zenodo.24532196) |

Both records belong to the Zenodo community [iter-sibiricum](https://zenodo.org/communities/iter-sibiricum). They were validated with `frictionless validate` and come with a `CITATION.cff`. The Zenodo datasets are versioned snapshots and may differ in counts from the current `main`, which is rebuilt as the pipeline improves. For reproducible work, cite the version DOI you used.

**Cite the datasets**

> Alekseev, P. V. (2026). *Iter Sibiricum: Catalogue of European Travel Accounts of Siberia (19th – early 20th c.)* [Data set]. Zenodo. https://doi.org/10.5281/zenodo.24531924
>
> Alekseev, P. V. (2026). *Iter Sibiricum: Atlas of Peoples and Places in European Travel Accounts of Siberia* [Data set]. Zenodo. https://doi.org/10.5281/zenodo.24532195

**Cite the resource** (see [`CITATION.cff`](CITATION.cff); GitHub's *Cite this repository* button uses it)

> Alekseev, P. V. (2026). *Iter Sibiricum: European travelogues about Siberia and its peoples, 1800–1930* (Version 1.0) [Digital resource]. https://iter-sibiricum.ru/

The website's *Data* section gives the same references in GOST R 7.0.100, Chicago and BibTeX. Every paragraph in the reader also has its own citation.

## Licences

| Component | Files | Licence |
|---|---|---|
| Source texts | `texts/`, `data/search/t/` | Published before 1931; digital copies from the Internet Archive and Project Gutenberg |
| Catalogue, text annotation, peoples, networks, analytics | `data/works.json`, `data/books*`, `data/groups.json`, `data/evidence/`, `data/net/`, `data/networks.json`, `data/reuse.json`, `data/analytics.json`, `data/illustrations.json`, `pipeline/data/*.csv` | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| Atlas: gazetteer, routes, 1914 areas, georeferencing of old maps | `data/places.json`, `data/geo/`, `data/routes.json`, `data/export/`, `data/areas1914.geojson`, `data/oldmaps/` (georeferencing) | [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/) |
| Map scans (1822, 1914), illustrations from the books, Natural Earth basemap | `data/oldmaps/`, `data/tiles/`, images | Public domain |
| Code | `assets/` (except `assets/vendor/`), `pipeline/` | [MIT](LICENSE) |

Third-party libraries in `assets/vendor/` keep their own licences. Details: [`LICENSE-DATA.md`](LICENSE-DATA.md).

## Known limitations

- **Automatic extraction.** Peoples, places and routes are extracted by rules. Only data that pass the automatic check against the text are shown, but this check proves that a place is *named* in the supporting paragraph, not that the author was there. Expert confirmation of routes is under way (`verified_by_expert`).
- **Ethnonyms.** Historical names do not map one-to-one onto modern peoples. For example, *Ostyak* covers the Khanty, Ket and Selkup, and *Kirghiz* usually means Kazakhs. Group cards note such cases.
- **Unequal corpus.** Two thirds of the texts are in English, and the periods are unevenly covered. Normalised frequencies do not remove these effects; the site marks decades with a single book and warns about subsets with fewer than three books.
- **OCR.** About a quarter of the Internet Archive texts have noticeable OCR errors. Each book page states its text quality, and the original scan is always one click away.
- **Missing route stops.** Nine route stops added in late November 2026 (in Turkmenistan, Iraq, Syria and Turkey) will enter the Linked Places export at the next full pipeline run. Until then they have no geometry in Python example 2.

## Team

- **Pavel V. Alekseev** — author of the resource (website, atlas, data), principal investigator, Gorno-Altaisk State University — [ORCID 0000-0003-3680-1785](https://orcid.org/0000-0003-3680-1785)
Members of the research project:

- **Sergei S. Zhdanov** — Siberian State University of Geosystems and Technologies — [ORCID 0000-0002-8898-6497](https://orcid.org/0000-0002-8898-6497)
- **Valeria S. Sharypova** — National Research Tomsk State University — [ORCID 0000-0001-8743-6584](https://orcid.org/0000-0001-8743-6584)
- **Sarbinaz P. Alekseeva** — Gorno-Altaisk State University — [ORCID 0009-0006-6296-8895](https://orcid.org/0009-0006-6296-8895)
- **Damir N. Dyussekenev** — Alikhan Bokeikhan University, Semey, Kazakhstan — [ORCID 0009-0000-4821-3636](https://orcid.org/0009-0000-4821-3636)

**Acknowledgement.** This research was funded by the Russian Science Foundation, grant No. 25-28-20397, https://rscf.ru/project/25-28-20397/, and by the Government of the Altai Republic.

## Contributing

Found an error in a text, a route or a coordinate, or know a travelogue that should be in the corpus? Use the *Report an error* link next to any paragraph on the website, or open an [issue](https://github.com/pavelaleks/iter-sibiricum/issues/new/choose) (templates: *error*, *source*). See [`CONTRIBUTING.md`](CONTRIBUTING.md) and the [Code of Conduct](CODE_OF_CONDUCT.md).
