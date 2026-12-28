"""Step 4: which species have a record within 100 km of each part of Central Europe.

Writes CE-nearby.json, so that the app can answer this on the device and nobody
has to send a position anywhere. The map is divided into cells of about 20 km.
Distances are measured from the middle of a cell to the records, also those
outside Central Europe and at sea.
"""

import argparse
import json
import math
from pathlib import Path

import duckdb
import numpy as np
import shapely
from scipy.spatial import cKDTree

from build import load_areas, load_records, write

RADIUS = 100
EARTH = 6371
SOUTH, WEST, HEIGHT, WIDTH, ROWS, COLUMNS = 45.4, 5.8, 0.2, 0.3, 49, 62


def to_space(lat: np.ndarray, lon: np.ndarray) -> np.ndarray:
    """Points in km from the middle of the earth, so that near points are near in a straight line."""
    lat, lon = np.radians(lat), np.radians(lon)
    return EARTH * np.stack([np.cos(lat) * np.cos(lon), np.cos(lat) * np.sin(lon), np.sin(lat)], axis=1)


def steps(numbers: np.ndarray) -> list[int]:
    return np.diff(numbers, prepend=0).tolist()


def runs(near: np.ndarray) -> list[int]:
    """Lengths of the stretches that are not near, near, not near and so on, up to the last near cell."""
    edges = np.diff(np.concatenate([[0], near.astype(np.int8), [0]]))
    return steps(np.flatnonzero(edges))


def find_nearby(data: Path, out: Path) -> None:
    taxa = json.loads((out / "CE.json").read_text("utf-8"))["taxa"]
    species = np.array(taxa["id"][taxa["rank"].index(max(taxa["rank"])):])

    row, column = np.divmod(np.arange(ROWS * COLUMNS), COLUMNS)
    south, west = SOUTH + row * HEIGHT, WEST + column * WIDTH
    region = shapely.union_all([area.outline for area in load_areas(data / "ne_10m_admin_1_states_provinces.zip")])
    shapely.prepare(region)
    cells = np.flatnonzero(shapely.intersects(region, shapely.box(west, south, west + WIDTH, south + HEIGHT)))
    middles = to_space(south[cells] + HEIGHT / 2, west[cells] + WIDTH / 2)

    db = duckdb.connect()
    load_records(db, data)
    db.register("listed", {"id": species, "position": np.arange(len(species))})
    records = db.execute("""
        SELECT position, lat, lon FROM records JOIN listed ON id = species_id ORDER BY position
    """).fetchnumpy()
    points = to_space(records["lat"], records["lon"])
    starts = np.searchsorted(records["position"], np.arange(len(species) + 1))
    # The straight line through the earth is a little shorter than the way along the surface.
    limit = 2 * EARTH * math.sin(RADIUS / (2 * EARTH))
    near = np.array([
        np.isfinite(cKDTree(points[start:end]).query(middles, distance_upper_bound=limit)[0])
        for start, end in zip(starts, starts[1:])
    ])
    write(out / "CE-nearby.json", {
        "radius": RADIUS,
        "south": SOUTH, "west": WEST, "height": HEIGHT, "width": WIDTH, "rows": ROWS, "columns": COLUMNS,
        "cells": steps(cells),
        "species": [runs(line) for line in near],
    })
    counts = near.sum(axis=0)
    print(f"{len(cells):,} cells with {counts.min():,} to {counts.max():,} species near them")


if __name__ == "__main__":
    here = Path(__file__).parent
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data", type=Path, default=here / "data")
    parser.add_argument("--out", type=Path, default=here.parent / "apps/web/public/data")
    options = parser.parse_args()
    find_nearby(options.data, options.out)
