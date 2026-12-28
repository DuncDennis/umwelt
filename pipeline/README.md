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
.venv/bin/python nearby.py    # about a minute
.venv/bin/python outlines.py  # seconds
.venv/bin/python texts.py     # about two hours the first time, then seconds
```

`extract.py` and `texts.py` keep what they downloaded. Delete `data/region_*.parquet` before you run them on a new export, and `data/wikipedia_*.json` and `data/articles_de.json` for newer texts.

## What comes out

| File | Contents |
| --- | --- |
| `CE.json` | Taxonomy, English and German names, and records per species and area |
| `CE-photos.json` | One freely licensed photo per species, with its licence and credit |
| `CE-nearby.json` | For each cell of about 20 km, which species have a record within 100 km |
| `CE-outlines.json` | Rough outlines of the German states and the other countries, less than a kilometre off |
| `CE-texts-en.json`, `CE-texts-de.json` | A short text on each group from kingdom to genus, with the title of its Wikipedia article |

Rarity is not stored. The app works it out from the record counts with `packages/game-core/src/rarity.ts`, so there is only one formula.

`build.py` also writes two files to `pipeline/data` for judging how hard the levels are. They hold the records of real people, so they stay out of git:

| File | Contents |
| --- | --- |
| `records.parquet` | One row per record: observer (a running number), date, species, area, and whether the species is listed |
| `species.csv` | One row per listed species: records, observers, records per country and German state, and per month for Central Europe (`CE_`) and Bavaria (`BY_`) |

In `CE.json`, `taxa` is a table stored by column, with parents before children and the species last. `parent` is a row number, or -1 for a kingdom. Each of the `areas` lists its species as steps from one row to the next, counted from the first species, with the number of records beside it.

`CE-nearby.json` describes a grid: its south-west corner, the size of a cell in degrees, and the number of rows and columns. A cell's number is row × columns + column, counted from the south-west corner. `cells` lists the cells that touch Central Europe, as steps from one number to the next. `species` has one list per species, in the order of `CE.json`: how many cells in a row are not near, then how many are near, and so on. The cells after the last run are not near.

## Choices

- **Central Europe** means Germany, Austria, Switzerland, Liechtenstein, Luxembourg, Czechia, Poland, Slovakia, Hungary and Slovenia. Germany is split into its 16 states. The areas do not overlap, so their records add up.
- **Species:** animals, plants and fungi with at least 35 records in Central Europe. That gives 10,150 of the 29,909 species found there, with 98.7% of the records. The minimum is `MINIMUM` in `build.py`. It leaves out most strays and mistaken identifications, and also some species that are really rare.
- **Records:** research grade only, so escaped pets and garden plants are mostly left out, but not completely.
- **Open dataset, not the API:** iNaturalist asks for bulk use to go through its exports. The open dataset holds only records with a freely licensed photo, so the counts are lower than on the website.
- **Areas:** each record is matched to the outline of a state or country. iNaturalist blurs the coordinates of threatened species by up to about 20 km, so near a border they can land in the neighbouring area. Records at sea are left out.
- **Within 100 km:** the app looks this up on the device, so no position is sent anywhere. The distance is measured from the middle of a cell, so it is off by up to about 16 km. In seven places from Basel to Suwałki about 0.2 to 2.5% of the species came out wrong. Unlike the counts, it includes records at sea and up to 100 km outside Central Europe.
- **Subspecies** count towards their species. Hybrids are left out.
- **Photos:** about 200 of the best-known species have a photo picked by eye, listed in `photo_choices.json`. Add a taxon id and photo id there to fix a bad one. The rest are picked automatically, so some are poor. Only licences that allow a cropped copy are used. The photographer's public name is stored where the licence requires a credit.
- **Texts:** iNaturalist keeps the introduction of the Wikipedia article on each taxon. `texts.py` asks its API for them, at one request per second, and shortens them to a few sentences. Many scientific names also belong to a goddess, a town or a plant, so a text is only used when it names the group and a larger group around it, or its rank. The others are written to `data/doubtful_*.json`. Read them, and add a taxon id to `accept` in `text_choices.json` if a text is right, or to `leave_out` if a wrong or unclear one slipped through.
- **German texts:** iNaturalist finds only some German articles. For the other groups `texts.py` asks German Wikipedia itself, first for the scientific name, then for the German one. If a name has several meanings, it follows the page that lists them. The same check decides whether a text is used. Wikipedia limits how often it can be asked. The step waits as long as it is told to, and can be stopped and started again.
- **Translated texts:** For some groups that players meet often, German Wikipedia has no article of their own. `translated` in `text_choices.json` holds short German versions of the English article for these. Do not add facts that the article does not have.

## Sources

- [iNaturalist open dataset](https://github.com/inaturalist/inaturalist-open-data), export of 27 November 2026
- iNaturalist taxonomy archive, 1 December 2026
- Introductions of [Wikipedia](https://www.wikipedia.org/) articles, through the iNaturalist API and from German Wikipedia in December 2026, under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The shortened and translated versions in `CE-texts-*.json` and `text_choices.json` are under the same licence, not under MIT
- [Natural Earth](https://www.naturalearthdata.com/) outlines of states and provinces, public domain
