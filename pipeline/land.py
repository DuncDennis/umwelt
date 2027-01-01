"""The land of Central Europe as hexagons, for the map of local challenges.

Each hexagon is four kilometres wide and belongs to the region that its middle lies in. Run it after a change of
regions.csv. It writes apps/web/src/challenges/land.json, see land.ts beside it.
"""

import json
from pathlib import Path

import numpy as np
import shapefile
import shapely
from shapely.geometry import shape

from build import load_areas, locate

HERE = Path(__file__).parent
OUTLINES = HERE / "data" / "ne_10m_admin_1_states_provinces.zip"
TARGET = HERE.parent / "apps" / "web" / "src" / "challenges" / "land.json"

KM = 4
"""The width of a hexagon."""
MIDDLE = (50.4, 14.6)
"""Latitude and longitude of the middle of the map."""
EARTH_KM = 6371.0
AROUND_KM = 420
"""So much of the countries around shows."""
SEA, AROUND = -1, -2


def flat(lat: np.ndarray, lon: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """Places on the map in kilometres, to the east and the south. An equal-area projection, as `project` in land.ts."""
    lat0, lat, turn = np.radians(MIDDLE[0]), np.radians(lat), np.radians(lon - MIDDLE[1])
    k = EARTH_KM * np.sqrt(2 / (1 + np.sin(lat0) * np.sin(lat) + np.cos(lat0) * np.cos(lat) * np.cos(turn)))
    east = k * np.cos(lat) * np.sin(turn)
    north = k * (np.cos(lat0) * np.sin(lat) - np.sin(lat0) * np.cos(lat) * np.cos(turn))
    return east, -north


def round_earth(x: np.ndarray, y: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """The way back: latitude and longitude of places on the map."""
    lat0, y = np.radians(MIDDLE[0]), -y
    far = np.maximum(np.hypot(x, y), 1e-9)
    c = 2 * np.arcsin(far / (2 * EARTH_KM))
    lat = np.arcsin(np.cos(c) * np.sin(lat0) + y * np.sin(c) * np.cos(lat0) / far)
    lon = np.arctan2(x * np.sin(c), far * np.cos(lat0) * np.cos(c) - y * np.sin(lat0) * np.sin(c))
    return np.degrees(lat), MIDDLE[1] + np.degrees(lon)


def all_land(west: float, south: float, east: float, north: float) -> shapely.Geometry:
    parts = []
    with shapefile.Reader(str(OUTLINES), encoding="utf-8") as reader:
        for item in reader.iterShapes(bbox=[west, south, east, north]):
            parts.append(shapely.make_valid(shape(item.__geo_interface__)))
    return shapely.union_all(parts)


def main() -> None:
    areas = load_areas(OUTLINES)
    corners = np.concatenate([shapely.get_coordinates(area.outline) for area in areas])
    x, y = flat(corners[:, 1], corners[:, 0])
    unit = KM / np.sqrt(3)
    rows = np.arange(int((y.min() - AROUND_KM) / unit / 1.5), int((y.max() + AROUND_KM) / unit / 1.5) + 1)
    columns = np.arange(int((x.min() - AROUND_KM) / KM), int((x.max() + AROUND_KM) / KM) + 1)
    # Every other row is moved by half a hexagon.
    column, row = np.meshgrid(columns, rows)
    lat, lon = round_earth((column + (row % 2) / 2) * KM, row * 1.5 * unit)
    region = locate(lon.ravel(), lat.ravel(), [area.outline for area in areas]).astype(int).reshape(row.shape)
    land = all_land(lon.min(), lat.min(), lon.max(), lat.max())
    shapely.prepare(land)
    region[(region < 0) & shapely.contains_xy(land, lon, lat)] = AROUND

    sizes = {area.id: int((region == index).sum()) for index, area in enumerate(areas)}
    print("smallest:", sorted(sizes.items(), key=lambda item: item[1])[:8], "all:", sum(sizes.values()))
    if min(sizes.values()) == 0:
        raise ValueError("a region without a hexagon")

    lines = []
    for line in region:
        starts = np.flatnonzero(np.diff(line, prepend=line[0] - 1))
        lengths = np.diff(starts, append=len(line))
        # A row is pairs of a region and a number of hexagons.
        lines.append([int(value) for pair in zip(line[starts], lengths) for value in pair])
    file = {"km": KM, "middle": MIDDLE, "row": int(rows[0]), "column": int(columns[0]), "regions": [area.id for area in areas]}
    TARGET.write_text(json.dumps(file)[:-1] + ', "rows": [\n' + ",\n".join(json.dumps(line, separators=(",", ":")) for line in lines) + "\n]}\n", encoding="utf-8")
    print(TARGET, TARGET.stat().st_size // 1024, "KB")


if __name__ == "__main__":
    main()
