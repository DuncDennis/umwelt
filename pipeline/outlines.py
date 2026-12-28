"""Step 5: rough outlines of the regions, so that the app can tell on the device which one a place is in.

Writes CE-outlines.json with the rings of each region, holes included. The numbers
of a ring are thousandths of a degree: longitude and latitude of the first corner,
then the steps to the next ones.
"""

import argparse
from pathlib import Path

import numpy as np
import shapely

from build import load_areas, write

# Degrees. Borders move by less than a kilometre.
TOLERANCE = 0.008


def rings(outline: shapely.Geometry) -> list[list[int]]:
    packed = []
    for polygon in shapely.get_parts(outline):
        for ring in (polygon.exterior, *polygon.interiors):
            # The last corner repeats the first one.
            corners = np.rint(shapely.get_coordinates(ring)[:-1] * 1000).astype(int)
            packed.append(np.diff(corners, axis=0, prepend=np.zeros((1, 2), int)).ravel().tolist())
    return packed


def outline(data: Path, out: Path) -> None:
    areas = load_areas(data / "ne_10m_admin_1_states_provinces.zip")
    # Neighbours are simplified together, so that they keep sharing their border.
    simple = shapely.coverage_simplify([area.outline for area in areas], TOLERANCE)
    write(out / "CE-outlines.json", {area.id: rings(shape) for area, shape in zip(areas, simple)})


if __name__ == "__main__":
    here = Path(__file__).parent
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data", type=Path, default=here / "data")
    parser.add_argument("--out", type=Path, default=here.parent / "apps/web/public/data")
    options = parser.parse_args()
    outline(options.data, options.out)
