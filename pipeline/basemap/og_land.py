"""Компактная подложка для картинок превью (pipeline/tools/og_cards.py): суша, крупные озёра и реки Natural Earth 1:50 млн.

Natural Earth — общественное достояние. Исходники (ne_50m_land, ne_50m_lakes, ne_50m_rivers_lake_centerlines в GeoJSON)
лежат вне репозитория: https://github.com/nvkelso/natural-earth-vector/tree/master/geojson
Запуск: python3 pipeline/basemap/og_land.py <папка с geojson>  →  pipeline/data/og_basemap.json
Регион — Евразия и север Тихого океана; долготы восточнее −160° сдвигаются на +360, чтобы Чукотка и Аляска
не разрывались на 180°. Координаты округлены до 0,01°, контуры упрощены.
"""
import json, sys, pathlib
from shapely.geometry import shape, mapping, box
from shapely.affinity import translate

NE = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '/tmp/ne')
OUT = pathlib.Path(__file__).resolve().parents[1] / 'data/og_basemap.json'
WEST, EAST = box(-25, 15, 180, 84), box(-180, 15, -125, 84)   # восточная часть сдвигается на +360


def feats(name):
    return json.load(open(NE / f'{name}.geojson', encoding='utf-8'))['features']


def rnd(o):
    if isinstance(o, float):
        return round(o, 2)
    if isinstance(o, (list, tuple)):
        return [rnd(x) for x in o]
    return o


def clip(fs, simp, keep=lambda p: True, min_area=0.0):
    out = []
    for f in fs:
        if not keep(f['properties']):
            continue
        g = shape(f['geometry'])
        if not g.is_valid:
            g = g.buffer(0)
        for b, dx in ((WEST, 0), (EAST, 360)):
            p = g.intersection(b)
            if p.is_empty:
                continue
            p = translate(p, xoff=dx).simplify(simp, preserve_topology=True)
            if p.is_empty or (min_area and p.geom_type in ('Polygon', 'MultiPolygon') and p.area < min_area):
                continue
            out.append(rnd(mapping(p)['coordinates']) and {'t': p.geom_type, 'c': rnd(mapping(p)['coordinates'])})
    return out


data = {
    'land': clip(feats('ne_50m_land'), 0.04, min_area=0.02),
    'lakes': clip(feats('ne_50m_lakes'), 0.04, lambda p: p.get('scalerank', 9) <= 2, min_area=0.15),
    'rivers': clip(feats('ne_50m_rivers_lake_centerlines'), 0.04, lambda p: p.get('scalerank', 9) <= 4 and p.get('featurecla') == 'River'),
}
OUT.write_text(json.dumps(data, separators=(',', ':')), encoding='utf-8')
print(OUT, OUT.stat().st_size // 1024, 'КБ', {k: len(v) for k, v in data.items()})
