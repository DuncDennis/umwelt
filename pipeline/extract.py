"""Step 1: cut the worldwide iNaturalist open dataset down to one bounding box.

Reads the downloaded tables from pipeline/data and writes two small parquet files
beside them. Reading the full tables takes several minutes, so this step is
separate from build.py, which can be run again in seconds.
"""

import argparse
from pathlib import Path

import duckdb

# west, south, east, north. More than 100 km wider than the region itself, for nearby.py.
CENTRAL_EUROPE = (4.0, 44.3, 26.0, 56.2)


def read_table(path: Path) -> str:
    """The tables are tab-separated and unquoted, so quotes in names are plain text."""
    return (
        f"read_csv('{path}', delim='\t', header=true, quote='', escape='', "
        "all_varchar=true, null_padding=false)"
    )


def extract(data: Path, bbox: tuple[float, float, float, float]) -> None:
    west, south, east, north = bbox
    db = duckdb.connect()
    db.execute("SET preserve_insertion_order=false")
    observations = data / "region_observations.parquet"
    if not observations.exists():
        db.execute(f"""
            COPY (
              SELECT observation_uuid::UUID AS uuid, observer_id::BIGINT AS observer_id,
                     latitude::DOUBLE AS lat, longitude::DOUBLE AS lon,
                     taxon_id::INTEGER AS taxon_id, quality_grade,
                     TRY_CAST(observed_on AS DATE) AS observed_on
              FROM {read_table(data / "observations.csv.gz")}
              WHERE TRY_CAST(latitude AS DOUBLE) BETWEEN {south} AND {north}
                AND TRY_CAST(longitude AS DOUBLE) BETWEEN {west} AND {east}
                AND taxon_id IS NOT NULL
            ) TO '{observations}' (FORMAT parquet)
        """)
    photos = data / "region_photos.parquet"
    if not photos.exists():
        db.execute(f"""
            COPY (
              SELECT p.observation_uuid::UUID AS uuid, photo_id::BIGINT AS photo_id,
                     p.observer_id::BIGINT AS observer_id, extension, license,
                     width::INTEGER AS width, height::INTEGER AS height
              FROM {read_table(data / "photos.csv.gz")} p
              WHERE position = '0' AND p.observation_uuid::UUID IN (
                SELECT uuid FROM '{observations}' WHERE quality_grade = 'research')
            ) TO '{photos}' (FORMAT parquet)
        """)
    for path in (observations, photos):
        print(path.name, db.execute(f"SELECT count(*) FROM '{path}'").fetchone()[0])


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data", type=Path, default=Path(__file__).parent / "data")
    extract(parser.parse_args().data, CENTRAL_EUROPE)
