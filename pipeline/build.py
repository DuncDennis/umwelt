"""Step 2: turn the extracted records into the small file the web app loads.

Writes DE.json, with taxonomy, names and record counts per area. Rarity itself is
not computed here: the app derives it from the counts with packages/game-core, so
there is one formula.
"""

import argparse
import csv
import io
import json
import zipfile
from pathlib import Path

import duckdb
import numpy as np
import shapefile
import shapely
from shapely.geometry import shape

from extract import read_table

RANKS = ("kingdom", "phylum", "class", "order", "family", "genus", "species")
HUMAN = 43584


def load_states(path: Path) -> list[tuple[str, str, str, shapely.Geometry]]:
    """German states from Natural Earth: ISO code, English name, German name, outline."""
    states = []
    with shapefile.Reader(str(path), encoding="utf-8") as reader:
        for item in reader.iterShapeRecords():
            record = item.record.as_dict()
            if record["adm0_a3"] == "DEU":
                english = record["name_en"].replace("Free Hanseatic ", "")
                states.append(
                    (record["iso_3166_2"], english, record["name"], shape(item.shape.__geo_interface__))
                )
    if len(states) != 16:
        raise ValueError(f"expected 16 German states, found {len(states)}")
    return sorted(states, key=lambda state: state[1])


def locate(lon: np.ndarray, lat: np.ndarray, outlines: list[shapely.Geometry]) -> np.ndarray:
    """Index of the state that contains each point, or -1."""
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


def build(data: Path, out: Path) -> None:
    db = duckdb.connect()
    states = load_states(data / "ne_10m_admin_1_states_provinces.zip")

    # Subspecies and varieties count towards their species. Hybrids are left out.
    db.execute(f"""
        CREATE TABLE taxa AS
        SELECT taxon_id::INTEGER AS id, rank, name, active = 'true' AS active,
               string_split(ancestry, '/')::INTEGER[] AS ancestors
        FROM {read_table(data / "taxa.csv.gz")}
    """)
    db.execute(f"""
        CREATE TABLE records AS
        WITH species AS (SELECT id FROM taxa WHERE rank = 'species' AND active AND id <> {HUMAN}),
        lifted AS (
          SELECT id AS taxon_id, id AS species_id FROM species
          UNION ALL
          SELECT below.id, species.id
          FROM (SELECT id, unnest(ancestors[-2:]) AS above FROM taxa
                WHERE rank IN ('subspecies', 'variety', 'form')) below
          JOIN species ON species.id = below.above
        )
        SELECT o.uuid, o.observer_id, o.lon, o.lat, l.species_id
        FROM '{data / "region_observations.parquet"}' o JOIN lifted l USING (taxon_id)
        WHERE o.quality_grade = 'research'
    """)
    points = db.execute("SELECT lon, lat, species_id FROM records").fetchnumpy()
    state = locate(points["lon"], points["lat"], [s[3] for s in states])
    inside = state >= 0
    pairs, counts = np.unique(
        np.stack([state[inside].astype(np.int64), points["species_id"][inside].astype(np.int64)]),
        axis=1, return_counts=True,
    )
    print(f"{inside.sum():,} of {len(inside):,} research-grade records lie in Germany")

    species = np.unique(pairs[1])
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
    areas = []
    for number, (code, name, local, _) in enumerate(states):
        mask = pairs[0] == number
        found = sorted(
            (index[int(s)] - first_species, int(c)) for s, c in zip(pairs[1][mask], counts[mask])
        )
        places = [n for n, _ in found]
        areas.append({
            "id": code, "name": name, "local": local,
            # Positions are stored as steps from the one before, which compresses well.
            "species": [b - a for a, b in zip([0, *places], places)],
            "records": [c for _, c in found],
        })

    write(out / "DE.json", {
        "country": {"id": "DE", "name": "Germany", "local": "Deutschland"},
        "ranks": RANKS,
        "taxa": {
            "id": order,
            "parent": [index.get(parent[i], -1) for i in order],
            "rank": [RANKS.index(label[i][0]) for i in order],
            "name": [label[i][1] for i in order],
            "en": [english.get(i, "") for i in order],
            "de": [german.get(i, "") for i in order],
        },
        "areas": areas,
    })
    print(f"{len(species):,} species, {len(order):,} taxa, {len(english):,} English and {len(german):,} German names")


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
