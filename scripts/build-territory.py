"""Prepare the departmental map sheets and ENAHO series used by the explorer."""

import argparse
from collections import defaultdict
import json
import math
from pathlib import Path
import unicodedata

from openpyxl import load_workbook
from shapely.geometry import shape
from shapely.ops import unary_union


DATA = Path(__file__).resolve().parents[1] / "public" / "data"
INEI = "https://www.inei.gob.pe/media/MenuRecursivo/indices_tematicos/c7_1_2.xlsx"


def key(name):
    return "".join(
        char for char in unicodedata.normalize("NFD", name.strip().lower())
        if not unicodedata.combining(char)
    )


def project(longitude, latitude):
    """Use the same coordinates as the existing geoBoundaries atlas."""
    return (
        (longitude + 81.8) * 31 + 27,
        -math.log(math.tan(math.pi / 4 + math.radians(latitude) / 2)) * 1780 + 25,
    )


def path_for(polygon, include_holes=True):
    rings = [polygon.exterior, *polygon.interiors] if include_holes else [polygon.exterior]
    paths = []
    for ring in rings:
        points = list(dict.fromkeys(
            tuple(round(value, 2) for value in project(x, y)) for x, y in ring.coords[:-1]
        ))
        if len(points) >= 3:
            paths.append("M" + "L".join(f"{x:g},{y:g}" for x, y in points) + "Z")
    return "".join(paths)


def write_json(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")


def districts(source):
    groups = defaultdict(list)
    geometries = defaultdict(list)
    features = json.loads(source.read_text(encoding="utf-8"))["features"]
    for item in features:
        props = item["properties"]
        geometry = shape(item["geometry"])
        polygons = [geometry] if geometry.geom_type == "Polygon" else list(geometry.geoms)
        main = max(polygons, key=lambda polygon: polygon.area)
        pin = main.representative_point()
        district = {
            "id": props["ubigeo"],
            "name": props["nombre"].title(),
            "province": props["nombre_provincia"].title(),
            "path": "".join(path_for(polygon) for polygon in polygons),
            "point": [round(value, 2) for value in project(pin.x, pin.y)],
        }
        region = key(props["nombre_departamento"])
        groups[region].append(district)
        geometries[region].append(geometry)
    destination = DATA / "distritos"
    destination.mkdir(exist_ok=True)
    for region, rows in groups.items():
        boundary = unary_union(geometries[region])
        polygons = [boundary] if boundary.geom_type == "Polygon" else list(boundary.geoms)
        outline = "".join(path_for(polygon, include_holes=False) for polygon in polygons)
        write_json(destination / (region + ".json"), {"outline": outline, "districts": rows})
    return groups.keys()


def trends(source, regions):
    rows = list(load_workbook(source, read_only=True, data_only=True).active.values)
    header = next(row for row in rows if row[0] and row[0].strip() == "Ámbito geográfico")
    columns = [index for index, year in enumerate(header) if isinstance(year, int)][-5:]
    groups = defaultdict(list)
    aliases = {
        "prov. const. del callao": ("callao", "Callao"),
        "lima metropolitana 1/": ("lima", "Lima Metropolitana"),
        "region lima 2/": ("lima", "Región Lima"),
    }
    for row in rows:
        if not row[0]:
            continue
        name = row[0].strip()
        region, label = aliases.get(key(name), (key(name), name))
        if region in regions and all(isinstance(row[index], (int, float)) for index in columns):
            groups[region].append({"name": label, "values": [round(row[index], 1) for index in columns]})
    if set(groups) != set(regions):
        raise ValueError("Falta la serie de " + ", ".join(set(regions) - set(groups)))
    write_json(DATA / "tendencias-departamentales.json", {
        "source": INEI, "years": [header[index] for index in columns], "regions": groups
    })


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("distritos", type=Path, help="GeoJSON distrital simplificado de Peru-maps")
    parser.add_argument("enaho", type=Path, help="Cuadro C7 del INEI")
    args = parser.parse_args()
    trends(args.enaho, districts(args.distritos))
