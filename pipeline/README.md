# Pipeline

Turns public species data into the files in `apps/web/public/data`. Run it again when iNaturalist publishes a new monthly export.

## Run it

You need Python 3.12 or newer and about 40 GB of free disk space. The downloads and `pipeline/data` stay out of git.

```sh
cd pipeline
python -m venv .venv && .venv/bin/pip install -r requirements.txt
mkdir -p data && cd data

for table in taxa observers observations photos; do
  curl -O "https://inaturalist-open-data.s3.amazonaws.com/$table.csv.gz"
done
curl -O https://www.inaturalist.org/taxa/inaturalist-taxonomy.dwca.zip
curl -O https://naturalearth.s3.amazonaws.com/10m_cultural/ne_10m_admin_1_states_provinces.zip

cd ..
.venv/bin/python extract.py   # about 10 minutes, once per export
.venv/bin/python build.py     # seconds
.venv/bin/python photos.py    # about 6 minutes
```

`extract.py` keeps its results. Delete `data/region_*.parquet` before you run it on a new export.

## What comes out

| File | Contents |
| --- | --- |
| `DE.json` | Taxonomy, English and German names, and records per species and state |
| `DE-photos.json` | One freely licensed photo per species, with its licence and credit |

Rarity is not stored. The app works it out from the record counts with `packages/game-core/src/rarity.ts`, so there is only one formula.

## Choices

- **Records:** research grade only, so escaped pets and garden plants are mostly left out, but not completely.
- **Open dataset, not the API:** iNaturalist asks for bulk use to go through its exports. The open dataset holds only records with a freely licensed photo, so the counts are lower than on the website.
- **States:** each record is matched to a state outline. iNaturalist blurs the coordinates of threatened species by up to about 20 km, so near a border they can land in the neighbouring state. Records at sea are left out.
- **Subspecies** count towards their species. Hybrids are left out.
- **Photos:** about 200 of the best-known species have a photo picked by eye, listed in `photo_choices.json`. Add a taxon id and photo id there to fix a bad one. The rest are picked automatically, so some are poor. Only licences that allow a cropped copy are used. The photographer's public name is stored where the licence requires a credit.

## Sources

- [iNaturalist open dataset](https://github.com/inaturalist/inaturalist-open-data), export of 27 November 2026
- iNaturalist taxonomy archive, 1 December 2026
- [Natural Earth](https://www.naturalearthdata.com/) state outlines, public domain
