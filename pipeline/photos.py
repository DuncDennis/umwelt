"""Step 3: choose one freely licensed photo for each species in CE.json.

The dataset says nothing about how good a photo is, so this step downloads the
75-pixel version of a few candidates per species and keeps the one whose subject
stands out best in the middle. It takes a few minutes and about 1 GB of traffic.
photo_choices.json overrides it with photos picked by eye: taxon id to photo id.
"""

import argparse
import io
import json
import math
import urllib.request
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor
from itertools import batched
from pathlib import Path

import duckdb
import numpy as np
from PIL import Image

from build import write
from extract import read_table

HOST = "https://inaturalist-open-data.s3.amazonaws.com/photos"
# Licences that allow a cropped copy, freest first. "No derivatives" is left out.
LICENCES = ("CC0", "CC-BY", "CC-BY-SA", "CC-BY-NC", "CC-BY-NC-SA")
# More candidates for the species that players will meet most.
WELL_KNOWN = 50
MANY, FEW = 12, 4
CHOICES = {int(k): v for k, v in json.loads((Path(__file__).parent / "photo_choices.json").read_text()).items()}

SIDE = 75
rows, columns = np.mgrid[0:SIDE, 0:SIDE]
distance = np.hypot(columns - SIDE // 2, rows - SIDE // 2)
MIDDLE = distance < 20
EDGE = distance > 32


def score(pixels: np.ndarray) -> float:
    """Higher when the middle differs from the edge, is sharper, and is not a silhouette."""
    pixels = pixels.astype(np.float32)
    background = np.median(pixels[EDGE], axis=0)
    difference = np.linalg.norm(pixels - background, axis=2)
    down, across = np.gradient(pixels.mean(axis=2))
    detail = np.abs(down) + np.abs(across)
    contrast = difference[MIDDLE].mean() / (difference[EDGE].mean() + 12)
    sharpness = detail[MIDDLE].mean() / (detail[EDGE].mean() + 3)
    subject = pixels[MIDDLE & (difference > 40)]
    colour = (subject.max(axis=1) - subject.min(axis=1)).mean() if len(subject) > 60 else 0
    return (
        math.log(contrast + 0.01)
        + math.log(sharpness + 0.1)
        + 0.3 * math.log(detail[MIDDLE].mean() + 1)
        + 0.4 * math.log(colour + 8)
    )


def rate(candidate: tuple) -> tuple[float, tuple] | None:
    taxon, photo, extension, *_ = candidate
    if CHOICES.get(taxon) == photo:
        return math.inf, candidate
    try:
        with urllib.request.urlopen(f"{HOST}/{photo}/square.{extension}", timeout=20) as response:
            image = Image.open(io.BytesIO(response.read())).convert("RGB").resize((SIDE, SIDE))
        return score(np.asarray(image)), candidate
    except OSError:
        # Some photos in the tables have since been removed.
        return None


def rate_batch(candidates: tuple) -> list:
    with ThreadPoolExecutor(32) as pool:
        return [result for result in pool.map(rate, candidates) if result]


def candidates(data: Path) -> list[tuple]:
    """A few photos per species, at most one per observer: free licences and cropped pictures first."""
    db = duckdb.connect()
    return db.execute(f"""
        WITH species AS (
          -- Subspecies and varieties stand in for their species, as in build.py.
          SELECT taxon_id::INTEGER AS id, taxon_id::INTEGER AS species_id
          FROM {read_table(data / "taxa.csv.gz")} WHERE rank = 'species'
          UNION ALL
          SELECT taxon_id::INTEGER, unnest(string_split(ancestry, '/')[-2:])::INTEGER
          FROM {read_table(data / "taxa.csv.gz")} WHERE rank IN ('subspecies', 'variety', 'form')
        ), photos AS (
          SELECT s.species_id AS taxon_id, p.photo_id, p.extension, p.license, o.observer_id,
                 greatest(p.width, p.height) / least(p.width, p.height) AS ratio,
                 -- Proportions that no camera uses mean that someone cropped the picture.
                 NOT (abs(ratio - 4 / 3) < 0.01 OR abs(ratio - 3 / 2) < 0.01) AS cropped,
                 p.license IN ('CC0', 'CC-BY') AS free,
                 count(*) OVER (PARTITION BY s.species_id) AS available
          FROM '{data / "region_photos.parquet"}' p
          JOIN '{data / "region_observations.parquet"}' o USING (uuid)
          JOIN species s ON s.id = o.taxon_id
          WHERE p.license IN {LICENCES} AND least(p.width, p.height) >= 500 AND ratio < 1.6
        ), one_each AS (
          SELECT * FROM photos QUALIFY row_number() OVER (
            PARTITION BY taxon_id, observer_id ORDER BY cropped DESC, hash(photo_id)) = 1
        ), short_list AS (
          SELECT * FROM one_each QUALIFY row_number() OVER (
            PARTITION BY taxon_id ORDER BY free DESC, cropped DESC, hash(photo_id))
            <= CASE WHEN available >= {WELL_KNOWN} THEN {MANY} ELSE {FEW} END
          UNION
          SELECT * FROM photos WHERE photo_id IN {tuple(CHOICES.values())}
        )
        SELECT s.taxon_id, s.photo_id, s.extension, s.license, coalesce(nullif(w.name, ''), w.login)
        FROM short_list s LEFT JOIN {read_table(data / "observers.csv.gz")} w
          ON w.observer_id::BIGINT = s.observer_id
        ORDER BY s.photo_id
    """).fetchall()


def choose(data: Path, out: Path) -> None:
    taxa = json.loads((out / "CE.json").read_text("utf-8"))["taxa"]
    species = [i for i, rank in zip(taxa["id"], taxa["rank"]) if rank == max(taxa["rank"])]
    wanted = set(species)
    short_list = [c for c in candidates(data) if c[0] in wanted]
    print(f"rating {len(short_list):,} photos")
    best: dict[int, tuple[float, tuple]] = {}
    with ProcessPoolExecutor() as pool:
        for results in pool.map(rate_batch, batched(short_list, 400)):
            for rating, candidate in results:
                if candidate[0] not in best or rating > best[candidate[0]][0]:
                    best[candidate[0]] = (rating, candidate)
    chosen = [best[i][1] if i in best else None for i in species]
    write(out / "CE-photos.json", {
        "licences": LICENCES,
        "id": [c[1] if c else 0 for c in chosen],
        "extension": [c[2] if c else "" for c in chosen],
        "licence": [LICENCES.index(c[3]) if c else 0 for c in chosen],
        # CC0 needs no credit, so no name is published for those.
        "credit": [c[4] if c and c[3] != "CC0" else "" for c in chosen],
    })
    print(f"{len(best):,} of {len(species):,} species have a photo")


if __name__ == "__main__":
    here = Path(__file__).parent
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data", type=Path, default=here / "data")
    parser.add_argument("--out", type=Path, default=here.parent / "apps/web/public/data")
    options = parser.parse_args()
    choose(options.data, options.out)
