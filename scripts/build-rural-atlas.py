"""Build the static Peru atlas from the three public files documented in README."""
import argparse
import csv
import json
import math
import re
import unicodedata
from collections import defaultdict
from pathlib import Path

from openpyxl import load_workbook

REGIONS = [
    "Amazonas", "Áncash", "Apurímac", "Arequipa", "Ayacucho", "Cajamarca", "Callao",
    "Cusco", "Huancavelica", "Huánuco", "Ica", "Junín", "La Libertad", "Lambayeque",
    "Lima", "Loreto", "Madre de Dios", "Moquegua", "Pasco", "Piura", "Puno",
    "San Martín", "Tacna", "Tumbes", "Ucayali",
]
TECHNOLOGIES = ["2G", "3G", "4G", "5G"]
COVERAGE = "https://www.datosabiertos.gob.pe/dataset/porcentaje-de-cobertura-m%C3%B3vil-por-centro-poblado-empresa-operadora-y-tecnolog%C3%ADa"
PROJECTS = "https://www.gob.pe/institucion/mtc/informes-publicaciones/345167-estadistica-proyectos-e-intervenciones-en-telecomunicaciones-pronatel"
BOUNDARIES = "https://www.geoboundaries.org/api/current/gbOpen/PER/ADM1/"


def region_key(name):
    return "".join(char for char in unicodedata.normalize("NFD", name.lower()) if not unicodedata.combining(char)).strip()


def covered(value):
    return float(value.strip().removesuffix("%").replace(",", ".")) > 0


def mobility(path):
    cells = defaultdict(dict)
    with path.open(encoding="cp1252", newline="") as stream:
        reader = csv.DictReader(stream, delimiter=";")
        columns = {
            (technology, suffix): [
                key for key in reader.fieldnames
                if key.strip().endswith(f"_{technology}_{suffix}")
            ]
            for technology in TECHNOLOGIES for suffix in ["CG", "CG+CAR"]
        }
        if not all(columns.values()):
            raise ValueError("Faltan columnas de tecnología y tipo de cobertura en el CSV.")
        for row in reader:
            if row["Clasificacion"].strip().upper() != "RURAL":
                continue
            region = region_key(row["Departamento"])
            id_code = row["Ubigeo"].strip()
            if not re.fullmatch(r"\d{10}", id_code):
                raise ValueError("La fila rural carece de identificador de centro poblado válido.")
            flags = cells[region].setdefault(id_code, [False] * 8)
            for index, fields in enumerate(columns.values()):
                flags[index] |= any(covered(row[field]) for field in fields)
    out = {}
    for region, records in cells.items():
        covered_by_technology = {}
        for index, technology in enumerate(TECHNOLOGIES):
            guaranteed = sum(flags[index * 2] for flags in records.values())
            extended = sum(flags[index * 2] or flags[index * 2 + 1] for flags in records.values())
            covered_by_technology[technology] = [guaranteed, extended]
        out[region] = {"ruralSites": len(records), "coverage": covered_by_technology}
    return out


def projects(path):
    workbook = load_workbook(path, read_only=True, data_only=True)
    sheet = workbook["2026-I"]
    out = []
    published = None
    emitted_regions = set()
    for row in sheet.iter_rows(values_only=True):
        name, status, sites, institutions, schools, medical, police = row[1:8]
        if name == "TOTAL":
            published = {"sites": sites, "institutions": institutions}
        if not isinstance(status, str) or not isinstance(sites, int):
            continue
        name = name.strip()
        note_index = re.search(r"\s(\d)/\.", name)
        clean_name = re.sub(r"\s\d/\.", "", name).strip()
        normalized = region_key(clean_name)
        regions = [region_key(region) for region in REGIONS if re.search(r"(?<![a-z])" + re.escape(region_key(region)) + r"(?![a-z])", normalized)]
        named_department = normalized.split(" - ", 1)[0]
        if named_department in set(map(region_key, REGIONS)):
            regions = [named_department]
        if not regions:
            raise ValueError(f"El proyecto {clean_name} carece de región.")
        emitted_regions.update(regions)
        if len(regions) == 1 and normalized in set(map(region_key, REGIONS)):
            clean_name = "Banda ancha regional · " + next(region for region in REGIONS if region_key(region) == normalized)
        note = {
            "1": "Contrato de ampliación de velocidad.",
            "2": "Operación interrumpida por medida cautelar según la nota del MTC.",
            "3": "Ejecución interrumpida por medida cautelar según la nota del MTC.",
            "4": "Incluye el proyecto regional Amazonas y su ampliación.",
        }.get(note_index.group(1) if note_index else "", "")
        out.append({
            "name": clean_name, "status": status.strip(), "regions": regions,
            "sites": sites, "institutions": institutions, "schools": schools, "medical": medical,
            "police": police, "note": note,
        })
    if (not published or not out or len(emitted_regions) < 20
            or sum(project["sites"] for project in out) != published["sites"]
            or sum(project["institutions"] for project in out) != published["institutions"]):
        raise ValueError("La hoja del MTC no coincide con la estructura esperada.")
    return out, published


def geometry(path):
    data = json.loads(path.read_text())
    polygons = defaultdict(list)
    aliases = {"el callao": "callao", "municipalidad metropolitana de lima": "lima"}
    for feature in data["features"]:
        name = region_key(feature["properties"]["shapeName"])
        shape = feature["geometry"]
        if shape["type"] not in {"MultiPolygon", "Polygon"}:
            raise ValueError("Geometría departamental inesperada.")
        polygons[aliases.get(name, name)].extend(shape["coordinates"] if shape["type"] == "MultiPolygon" else [shape["coordinates"]])
    if set(polygons) != set(map(region_key, REGIONS)):
        raise ValueError("Los nombres del mapa no cubren los 25 departamentos.")
    def point(coordinate):
        longitude, latitude = coordinate[:2]
        rad = math.radians(latitude)
        return (longitude + 81.8) * 31 + 27, -math.log(math.tan(math.pi / 4 + rad / 2)) * 1780 + 25
    out = {}
    for name, parts in polygons.items():
        encoded = []
        for polygon in parts:
            for ring in polygon:
                positions = [point(p) for p in ring[:-1]]
                encoded.append("M" + "L".join(f"{x:.1f},{y:.1f}" for x, y in positions) + "Z")
        out[name] = "".join(encoded)
    return out


def main():
    args = argparse.ArgumentParser()
    args.add_argument("coverage", type=Path)
    args.add_argument("projects", type=Path)
    args.add_argument("geometry", type=Path)
    args.add_argument("--output", type=Path, default=Path("public/data"))
    received = args.parse_args()
    coverage = mobility(received.coverage)
    portfolio, totals = projects(received.projects)
    paths = geometry(received.geometry)
    if not set(coverage) <= set(paths):
        raise ValueError("Hay nombres departamentales de OSIPTEL sin correspondencia cartográfica.")
    out = {
        "technologies": TECHNOLOGIES,
        "sources": {"coverage": COVERAGE, "projects": PROJECTS, "map": BOUNDARIES},
        "coverageConsulted": "2026-12-08",
        "projectPeriod": "Junio de 2026",
        "publishedProjects": totals,
        "projects": portfolio,
        "regions": [
            {"name": name, "id": region_key(name), **coverage.get(region_key(name), {"ruralSites": 0, "coverage": {}})}
            for name in REGIONS
        ],
    }
    (received.output / "atlas-rural.json").write_text(json.dumps(out, ensure_ascii=False, indent=2) + "\n")
    (received.output / "peru-adm1.json").write_text(json.dumps(paths, ensure_ascii=False, separators=(",", ":")) + "\n")
    print(f"{sum(region['ruralSites'] for region in out['regions']):,} centros poblados rurales y {len(portfolio)} proyectos.")


if __name__ == "__main__":
    main()
