"""The outlines of the regions of Central Europe, for the map of local challenges.

Neighbours share their borders: the file holds each line between two regions once, with the region on either side. Run it
after a change of regions.csv. It writes apps/web/src/challenges/land.json, see land.ts beside it.
"""

import json
from pathlib import Path

import numpy as np
import shapefile
import shapely
from shapely.geometry import shape

from build import load_areas

HERE = Path(__file__).parent
OUTLINES = HERE / "data" / "ne_10m_admin_1_states_provinces.zip"
TARGET = HERE.parent / "apps" / "web" / "src" / "challenges" / "land.json"

MIDDLE = (50.4, 14.6)
"""Latitude and longitude of the middle of the map."""
EARTH_KM = 6371.0
AROUND_KM = 420
"""So much of the countries around shows."""
FINEST_KM = 0.6
"""Details smaller than about this are left out."""
FINEST_AROUND_KM = 2.5
"""The same for the coasts of other countries."""
SPECK_KM2 = 3
"""Islands smaller than this are left out, unless a region has no larger part."""
STEP_KM = 0.1
"""Corners are rounded to this."""
SEA, AROUND = -1, -2


def flat(corners: np.ndarray) -> np.ndarray:
    """Longitudes and latitudes as places on the map in kilometres, to the east and the south. An equal-area projection, as `project` in land.ts."""
    lat0, lat, turn = np.radians(MIDDLE[0]), np.radians(corners[:, 1]), np.radians(corners[:, 0] - MIDDLE[1])
    k = EARTH_KM * np.sqrt(2 / (1 + np.sin(lat0) * np.sin(lat) + np.cos(lat0) * np.cos(lat) * np.cos(turn)))
    east = k * np.cos(lat) * np.sin(turn)
    north = k * (np.cos(lat0) * np.sin(lat) - np.sin(lat0) * np.cos(lat) * np.cos(turn))
    return np.column_stack([east, -north])


def land_around(region: shapely.Geometry) -> shapely.Geometry:
    """All other countries nearby."""
    west, south, east, north = region.bounds
    parts = []
    with shapefile.Reader(str(OUTLINES), encoding="utf-8") as reader:
        for item in reader.iterShapes(bbox=[west - 9, south - 6, east + 9, north + 6]):
            parts.append(shapely.make_valid(shape(item.__geo_interface__)))
    return shapely.difference(shapely.union_all(parts), region)


def without_specks(outline: shapely.Geometry) -> shapely.Geometry:
    parts = [part for part in shapely.get_parts(outline) if part.geom_type == "Polygon"]
    largest = max(part.area for part in parts)
    return shapely.multipolygons([part for part in parts if part.area >= min(SPECK_KM2, largest)])


def main() -> None:
    areas = load_areas(OUTLINES)
    regions = [area.outline for area in areas]
    around = land_around(shapely.union_all(regions))
    outlines = [shapely.make_valid(shapely.transform(outline, flat)) for outline in [*regions, around]]
    west, north, east, south = shapely.union_all(outlines[:-1]).bounds
    outlines[-1] = shapely.clip_by_rect(outlines[-1], west - AROUND_KM, north - AROUND_KM, east + AROUND_KM, south + AROUND_KM)
    outlines = [without_specks(outline) for outline in outlines]
    # Neighbours keep a common border, without gaps.
    outlines = list(shapely.coverage_simplify(outlines, FINEST_KM))
    outlines = [shapely.set_precision(outline, STEP_KM, mode="pointwise") for outline in outlines]

    # Each side between two corners, and the regions beside it
    sides: dict[tuple, list[int]] = {}
    for index, outline in enumerate(outlines):
        for ring in shapely.get_rings(shapely.get_parts(outline)):
            corners = [tuple(corner) for corner in np.round(shapely.get_coordinates(ring) / STEP_KM).astype(int).tolist()]
            for a, b in zip(corners, corners[1:]):
                if a != b:
                    sides.setdefault((min(a, b), max(a, b)), []).append(index if index < len(areas) else AROUND)
    between: dict[tuple, list] = {}
    for side, beside in sides.items():
        # A side that is twice in the same region encloses nothing.
        if len(beside) > 2 or (len(beside) == 2 and beside[0] == beside[1]):
            print("dropped", side, beside)
            continue
        between.setdefault(tuple(sorted([*beside, SEA][:2], reverse=True)), []).append(side)

    lines = []
    for (one, other), parts in sorted(between.items(), reverse=True):
        merged = shapely.line_merge(shapely.multilinestrings([np.array(side, dtype=float) for side in parts]))
        if one < 0:
            merged = shapely.simplify(merged, FINEST_AROUND_KM / STEP_KM)
        for line in shapely.get_parts(merged):
            corners = shapely.get_coordinates(line).astype(int)
            steps = np.diff(corners, axis=0, prepend=[[0, 0]])
            lines.append([one, other, *steps.ravel().tolist()])
    print(len(lines), "lines with", sum(len(line) // 2 - 1 for line in lines), "corners")

    file = {"middle": MIDDLE, "step": STEP_KM, "regions": [area.id for area in areas]}
    TARGET.write_text(json.dumps(file)[:-1] + ', "lines": [\n' + ",\n".join(json.dumps(line, separators=(",", ":")) for line in lines) + "\n]}\n", encoding="utf-8")
    print(TARGET, TARGET.stat().st_size // 1024, "KB")


if __name__ == "__main__":
    main()
