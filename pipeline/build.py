"""Step 2: turn the extracted records into the small file the web app loads.

Writes CE.json, with taxonomy, names and record counts per area. Rarity itself is
not computed here: the app derives it from the counts with packages/game-core, so
there is one formula.

Also writes two files to pipeline/data that stay out of the repository. They serve
to check how hard the levels are: records.parquet with one row per record, and
species.csv with the counts per country, month and state.
"""

import argparse
import csv
import io
import json
import zipfile
from pathlib import Path
from typing import NamedTuple

import duckdb
import numpy as np
import shapefile
import shapely
from shapely.geometry import shape

from extract import read_table

RANKS = ("kingdom", "phylum", "class", "order", "family", "genus", "species")
HUMAN = 43584
# Animals, plants and fungi, as KINGDOMS in apps/web/src/data/country.ts.
KINGDOMS = (1, 47126, 47170)
# A species needs this many records in all areas together. It was chosen to give about 10,000 species.
MINIMUM = 35
# Germany is split into its states. The other countries are one area each: ISO code, English and German name.
COUNTRIES = {
    "AUT": ("AT", "Austria", "Österreich"),
    "CHE": ("CH", "Switzerland", "Schweiz"),
    "LIE": ("LI", "Liechtenstein", "Liechtenstein"),
    "LUX": ("LU", "Luxembourg", "Luxemburg"),
    "CZE": ("CZ", "Czechia", "Tschechien"),
    "POL": ("PL", "Poland", "Polen"),
    "SVK": ("SK", "Slovakia", "Slowakei"),
    "HUN": ("HU", "Hungary", "Ungarn"),
    "SVN": ("SI", "Slovenia", "Slowenien"),
}


class Area(NamedTuple):
    id: str
    name: str
    local: str
    outline: shapely.Geometry


def load_areas(path: Path) -> list[Area]:
    """The 16 German states, then the other countries whole, from Natural Earth. They do not overlap."""
    states, parts = [], {code: [] for code in COUNTRIES}
    with shapefile.Reader(str(path), encoding="utf-8") as reader:
        for item in reader.iterShapeRecords():
            record = item.record.as_dict()
            country = record["adm0_a3"]
            if country == "DEU":
                english = record["name_en"].replace("Free Hanseatic ", "")
                states.append(
                    Area(record["iso_3166_2"], english, record["name"], shape(item.shape.__geo_interface__))
                )
            elif country in COUNTRIES:
                parts[country].append(shape(item.shape.__geo_interface__))
    if len(states) != 16:
        raise ValueError(f"expected 16 German states, found {len(states)}")
    if missing := [code for code, outlines in parts.items() if not outlines]:
        raise ValueError(f"no outline for {missing}")
    countries = [
        Area(*COUNTRIES[code], shapely.union_all(shapely.make_valid(outlines))) for code, outlines in parts.items()
    ]
    return sorted(states, key=lambda area: area.name) + countries


def locate(lon: np.ndarray, lat: np.ndarray, outlines: list[shapely.Geometry]) -> np.ndarray:
    """Index of the area that contains each point, or -1."""
    found = np.full(len(lon), -1, dtype=np.int8)
    for index, outline in enumerate(outlines):
        west, south, east, north = outline.bounds
        near = np.flatnonzero(
            (found < 0) & (lon >= west) & (lon <= east) & (lat >= south) & (lat <= north)
        )
        shapely.prepare(outline)
        found[near[shapely.contains_xy(outline, lon[near], lat[near])]] = index
    return found


def load_names(path: Path, language: str, wanted: set[int]) -> dict[int, str]:
    """First listed common name per taxon from iNaturalist's taxonomy archive."""
    names: dict[int, str] = {}
    if not path.exists():
        print(f"{path.name} is missing: no {language} names")
        return names
    with zipfile.ZipFile(path) as archive:
        with archive.open(f"VernacularNames-{language}.csv") as raw:
            for row in csv.DictReader(io.TextIOWrapper(raw, "utf-8")):
                taxon = int(row["id"].rsplit("/", 1)[-1])
                if taxon in wanted:
                    name = row["vernacularName"].strip()
                    names.setdefault(taxon, name[:1].upper() + name[1:])
    return names


def load_records(db: duckdb.DuckDBPyConnection, data: Path) -> None:
    """Fill the tables `taxa` and `records`, the research-grade records with the species of each.

    Subspecies and varieties count towards their species. Hybrids are left out.
    """
    db.execute(f"""
        CREATE TABLE taxa AS
        SELECT taxon_id::INTEGER AS id, rank, name, active = 'true' AS active,
               string_split(ancestry, '/')::INTEGER[] AS ancestors
        FROM {read_table(data / "taxa.csv.gz")}
    """)
    db.execute(f"""
        CREATE TABLE records AS
        WITH species AS (SELECT id FROM taxa WHERE rank = 'species' AND active
                         AND id <> {HUMAN} AND ancestors[2] IN {KINGDOMS}),
        lifted AS (
          SELECT id AS taxon_id, id AS species_id FROM species
          UNION ALL
          SELECT below.id, species.id
          FROM (SELECT id, unnest(ancestors[-2:]) AS above FROM taxa
                WHERE rank IN ('subspecies', 'variety', 'form')) below
          JOIN species ON species.id = below.above
        )
        SELECT o.observer_id, o.observed_on, o.lon, o.lat, l.species_id
        FROM '{data / "region_observations.parquet"}' o JOIN lifted l USING (taxon_id)
        WHERE o.quality_grade = 'research'
    """)


def build(data: Path, out: Path) -> None:
    db = duckdb.connect()
    areas = load_areas(data / "ne_10m_admin_1_states_provinces.zip")

    load_records(db, data)
    points = db.execute("SELECT lon, lat FROM records ORDER BY rowid").fetchnumpy()
    db.register("located", {"area": locate(points["lon"], points["lat"], [area.outline for area in areas])})
    # Observers become running numbers, so that no account ids are stored.
    db.execute("""
        CREATE TABLE inside AS
        SELECT dense_rank() OVER (ORDER BY hash(observer_id, 'umwelt')) AS observer, observed_on,
               species_id, area, count(*) OVER (PARTITION BY species_id) AS total
        FROM records POSITIONAL JOIN located WHERE area >= 0
    """)
    total, everywhere, kept = db.execute(
        "SELECT count(*), count(DISTINCT species_id), count(*) FILTER (total >= ?) FROM inside", [MINIMUM]
    ).fetchone()
    print(f"{total:,} research-grade records of {everywhere:,} species lie in the areas")
    print(f"{kept:,} of them are of species with at least {MINIMUM} records")
    counts = db.execute(
        "SELECT area, species_id, count(*) AS records FROM inside WHERE total >= ? GROUP BY ALL", [MINIMUM]
    ).fetchnumpy()

    species = np.unique(counts["species_id"])
    db.register("found", {"id": species})
    rows = db.execute("""
        SELECT t.id, t.name, t.ancestors FROM taxa t JOIN found f ON t.id = f.id
    """).fetchall()

    # Keep the seven main ranks. Everything between them is skipped.
    main = {
        id_: (rank, name)
        for id_, rank, name in db.execute(
            f"SELECT id, rank, name FROM taxa WHERE rank IN {RANKS[:-1]}"
        ).fetchall()
    }
    parent: dict[int, int] = {}
    label: dict[int, tuple[str, str]] = {}
    for id_, name, ancestors in rows:
        path = [a for a in ancestors if a in main]
        for node in path:
            label[node] = main[node]
        label[id_] = ("species", name)
        chain = [0, *path, id_]
        for above, below in zip(chain, chain[1:]):
            parent[below] = above

    # Parents come before children, and siblings are in a stable order.
    order = sorted(label, key=lambda i: (RANKS.index(label[i][0]), label[i][1], i))
    index = {id_: n for n, id_ in enumerate(order)}

    archive = data / "inaturalist-taxonomy.dwca.zip"
    english = load_names(archive, "english", set(order))
    german = load_names(archive, "german", set(order))

    first_species = next(n for n, id_ in enumerate(order) if label[id_][0] == "species")
    columns = []
    for number, area in enumerate(areas):
        mask = counts["area"] == number
        found = sorted(
            (index[int(s)] - first_species, int(c))
            for s, c in zip(counts["species_id"][mask], counts["records"][mask])
        )
        places = [n for n, _ in found]
        columns.append({
            "id": area.id, "name": area.name, "local": area.local,
            # Positions are stored as steps from the one before, which compresses well.
            "species": [b - a for a, b in zip([0, *places], places)],
            "records": [c for _, c in found],
        })

    write(out / "CE.json", {
        "country": {"id": "CE", "name": "Central Europe", "local": "Mitteleuropa"},
        "ranks": RANKS,
        "taxa": {
            "id": order,
            "parent": [index.get(parent[i], -1) for i in order],
            "rank": [RANKS.index(label[i][0]) for i in order],
            "name": [label[i][1] for i in order],
            "en": [english.get(i, "") for i in order],
            "de": [german.get(i, "") for i in order],
        },
        "areas": columns,
    })
    print(f"{len(species):,} species, {len(order):,} taxa, {len(english):,} English and {len(german):,} German names")
    write_checks(db, data, areas, {i: (label[i][1], english.get(i, ""), german.get(i, "")) for i in map(int, species)})


def write_checks(
    db: duckdb.DuckDBPyConnection, data: Path, areas: list[Area], names: dict[int, tuple[str, str, str]]
) -> None:
    """Records and counts for judging the levels. Not for the app or the repository."""
    codes = [area.id for area in areas]
    db.register("codes", {"area": np.arange(len(codes), dtype=np.int8), "area_id": np.array(codes)})
    db.execute(f"""
        COPY (
          SELECT observer, observed_on, species_id AS species, area_id AS area, total >= {MINIMUM} AS listed
          FROM inside JOIN codes USING (area) ORDER BY species, observed_on
        ) TO '{data / "records.parquet"}' (FORMAT parquet, COMPRESSION zstd)
    """)
    groups = {"DE": "area_id LIKE 'DE-%'"} | {code: f"area_id = '{code}'" for code in codes}
    months = {f"{place}_{month:02}": f"{where} AND month(observed_on) = {month}"
              for place, where in (("CE", "true"), ("BY", "area_id = 'DE-BY'")) for month in range(1, 13)}
    sums = ", ".join(f'count(*) FILTER ({where}) AS "{name}"' for name, where in (groups | months).items())
    result = db.execute(f"""
        SELECT species_id AS taxon_id, count(*) AS records, count(DISTINCT observer) AS observers, {sums}
        FROM inside JOIN codes USING (area) WHERE total >= {MINIMUM}
        GROUP BY species_id ORDER BY records DESC, species_id
    """)
    header = [column[0] for column in result.description]
    with (data / "species.csv").open("w", encoding="utf-8", newline="") as file:
        table = csv.writer(file)
        table.writerow([header[0], "name", "english", "german", *header[1:]])
        table.writerows([row[0], *names[row[0]], *row[1:]] for row in result.fetchall())


def write(path: Path, content: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(content, ensure_ascii=False, separators=(",", ":")) + "\n", "utf-8")
    print(f"{path.name}: {path.stat().st_size / 1e6:.1f} MB")


if __name__ == "__main__":
    here = Path(__file__).parent
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data", type=Path, default=here / "data")
    parser.add_argument("--out", type=Path, default=here.parent / "apps/web/public/data")
    options = parser.parse_args()
    build(options.data, options.out)
