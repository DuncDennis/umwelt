"""Works out what the land looks like where each species was recorded.

Takes up to 300 exact records per species, at most one per person and square of about two kilometres, and looks up the
land cover within 50 metres, the altitude and the distance to the sea. The records are those of real people, so nothing
but the averages per species leaves this script.

Needs observations.csv.gz and taxa.csv.gz in pipeline/data, and loads about 3 GB of maps into pipeline/data/maps.
"""

import json
import math
import tarfile
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import duckdb
import numpy as np
import rasterio
from scipy.spatial import cKDTree

from extract import CENTRAL_EUROPE, read_table

DATA = Path(__file__).parent / "data"
MAPS = DATA / "maps"
CE = Path(__file__).parents[1] / "apps/web/public/data/CE.json"
WORLD_COVER = "https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_N{:02d}E{:03d}_Map.tif"
ALTITUDE = "https://copernicus-dem-90m.s3.eu-central-1.amazonaws.com/{0}/{0}.tif"
LAND = "https://registry.npmjs.org/world-atlas/-/world-atlas-2.0.2.tgz"

#: The classes of ESA WorldCover that each column of the result counts.
COVER = {
    "tree": [10], "grass": [20, 30], "crop": [40], "built": [50], "bare": [60, 70, 100], "water": [80], "marsh": [90, 95],
}
COLUMNS = [*COVER, "above1500", "above1000", "sea", "beside_water"]
#: Kilometres from the sea that count as the coast.
COAST = 1.5
#: Metres. Records that are less exact say little about the land.
EXACT = 250
MOST = 300


def fetch(url: str) -> Path | None:
    """Tiles that hold nothing but sea do not exist."""
    file = MAPS / url.rsplit("/", 1)[1]
    if not file.exists():
        try:
            file.write_bytes(urllib.request.urlopen(url, timeout=600).read())
        except urllib.error.HTTPError as error:
            if error.code == 404:
                return None
            raise
    return file


def sample() -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    west, south, east, north = CENTRAL_EUROPE
    taxa = json.loads(CE.read_text())["taxa"]
    species = taxa["id"][taxa["rank"].index(6):]
    db = duckdb.connect()
    db.execute("CREATE TABLE listed AS SELECT unnest(?::INTEGER[]) AS species", [species])
    # Subspecies count towards their species.
    db.execute(f"""
        CREATE TABLE member AS SELECT DISTINCT id, species FROM (
          SELECT taxon_id::INTEGER AS id, unnest(str_split(coalesce(ancestry, '') || '/' || taxon_id, '/')) AS above
          FROM {read_table(DATA / "taxa.csv.gz")} WHERE rank_level::DOUBLE <= 10
        ) JOIN listed ON try_cast(above AS INTEGER) = species
    """)
    rows = db.execute(f"""
        WITH record AS (
          SELECT species, latitude::DOUBLE AS lat, longitude::DOUBLE AS lon, observer_id, positional_accuracy::DOUBLE AS accuracy
          FROM {read_table(DATA / "observations.csv.gz")} JOIN member ON taxon_id::INTEGER = id
          WHERE quality_grade = 'research' AND TRY_CAST(positional_accuracy AS DOUBLE) <= {EXACT}
            AND TRY_CAST(latitude AS DOUBLE) BETWEEN {south} AND {north} AND TRY_CAST(longitude AS DOUBLE) BETWEEN {west} AND {east}
        ), spread AS (
          SELECT *, row_number() OVER (PARTITION BY species, observer_id, round(lat * 50), round(lon * 30) ORDER BY accuracy) AS visit FROM record
        )
        SELECT species, lat, lon FROM spread WHERE visit = 1
        QUALIFY row_number() OVER (PARTITION BY species ORDER BY hash(lat, lon, observer_id)) <= {MOST}
        ORDER BY species
    """).fetchnumpy()
    return rows["species"], rows["lat"], rows["lon"]


def cover_at(lat: np.ndarray, lon: np.ndarray) -> np.ndarray:
    """The share of each class among 25 points within about 50 metres."""
    lookup = np.full(256, 255, np.uint8)
    for column, classes in enumerate(COVER.values()):
        lookup[classes] = column
    counts = np.zeros((len(lat), len(COVER)))

    def tile(corner: tuple[int, int]) -> None:
        south, west = corner
        inside = np.nonzero((lat >= south) & (lat < south + 3) & (lon >= west) & (lon < west + 3))[0]
        file = fetch(WORLD_COVER.format(south, west)) if len(inside) else None
        if not file:
            return
        with rasterio.open(file) as source:
            pixels = source.read(1)
        rows = ((south + 3 - lat[inside]) * pixels.shape[0] / 3).astype(int)
        columns = ((lon[inside] - west) * pixels.shape[1] / 3).astype(int)
        # A degree of longitude is shorter than one of latitude.
        stretch = 1 / math.cos(math.radians(south + 1.5))
        for down in (-4, -2, 0, 2, 4):
            for right in (-4, -2, 0, 2, 4):
                found = lookup[pixels[
                    np.clip(rows + down, 0, pixels.shape[0] - 1), np.clip(columns + round(right * stretch), 0, pixels.shape[1] - 1)
                ]]
                known = found < 255
                counts[inside[known], found[known]] += 1

    with ThreadPoolExecutor(3) as pool:
        list(pool.map(tile, [(south, west) for south in range(45, 55, 3) for west in range(3, 25, 3)]))
    return counts / np.maximum(counts.sum(1, keepdims=True), 1)


def altitude_at(lat: np.ndarray, lon: np.ndarray) -> np.ndarray:
    metres = np.zeros(len(lat))
    for south in range(45, 56):
        for west in range(5, 25):
            inside = np.nonzero((lat >= south) & (lat < south + 1) & (lon >= west) & (lon < west + 1))[0]
            file = fetch(ALTITUDE.format(f"Copernicus_DSM_COG_30_N{south}_00_E{west:03d}_00_DEM")) if len(inside) else None
            if not file:
                continue
            with rasterio.open(file) as source:
                pixels = source.read(1)
            rows = np.clip(((south + 1 - lat[inside]) * pixels.shape[0]).astype(int), 0, pixels.shape[0] - 1)
            metres[inside] = pixels[rows, np.clip(((lon[inside] - west) * pixels.shape[1]).astype(int), 0, pixels.shape[1] - 1)]
    return metres


def kilometres_to_sea(lat: np.ndarray, lon: np.ndarray) -> np.ndarray:
    """From the coastline of Natural Earth. Far from it the numbers are only roughly right."""
    with tarfile.open(fetch(LAND)) as archive:
        land = json.load(archive.extractfile("package/land-10m.json"))
    scale, shift = land["transform"]["scale"], land["transform"]["translate"]
    points = []
    for arc in land["arcs"]:
        line = np.cumsum(np.array(arc), 0) * scale + shift
        if line[:, 0].max() < 4 or line[:, 0].min() > 26 or line[:, 1].max() < 44 or line[:, 1].min() > 57:
            continue
        for start, end in zip(line[:-1], line[1:]):
            steps = max(1, int(np.hypot(*(end - start)) / 0.005))
            points.append(start + (end - start) * np.arange(steps)[:, None] / steps)
    coast = np.concatenate(points)
    flat = lambda x, y: np.c_[x * np.cos(np.radians(y)) * 111.2, y * 111.2]
    return cKDTree(flat(coast[:, 0], coast[:, 1])).query(flat(lon, lat))[0]


if __name__ == "__main__":
    MAPS.mkdir(parents=True, exist_ok=True)
    species, lat, lon = sample()
    cover, metres = cover_at(lat, lon), altitude_at(lat, lon)
    seen = np.c_[cover, metres > 1500, metres > 1000, kilometres_to_sea(lat, lon) < COAST, cover[:, list(COVER).index("water")] > 0]
    ids, first = np.unique(species, return_index=True)
    records = np.diff(np.append(first, len(species)))
    sums = np.add.reduceat(seen, first, axis=0)
    np.savez_compressed(DATA / "tag_places.npz", species=ids, records=records, sums=sums, columns=COLUMNS)
    print(f"{len(species)} records of {len(ids)} species")
