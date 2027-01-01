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
curl -O https://files.opentreeoflife.org/synthesis/opentree16.1/opentree16.1_tree.tgz
curl -O https://files.opentreeoflife.org/ott/ott3.7.3/ott3.7.3.tgz
curl -O https://naturalearth.s3.amazonaws.com/10m_cultural/ne_10m_admin_1_states_provinces.zip

cd ..
.venv/bin/python extract.py   # about 10 minutes, once per export
.venv/bin/python build.py     # seconds
.venv/bin/python photos.py    # about 6 minutes
.venv/bin/python texts.py     # about two hours the first time, then seconds
.venv/bin/python tree.py      # seconds
.venv/bin/python tag_sources.py  # about an hour the first time
.venv/bin/python tag_places.py   # about 5 minutes, loads 3 GB of maps
.venv/bin/python tags.py         # about a minute
.venv/bin/python land.py         # seconds, only when the regions change
```

`extract.py` and `texts.py` keep what they downloaded. Delete `data/region_*.parquet` before you run them on a new export, and `data/wikipedia_*.json` and `data/articles_*.json` for newer texts.

## What comes out

| File | Contents |
| --- | --- |
| `CE.json` | Taxonomy, English and German names, and records per species and area |
| `CE-photos.json` | One freely licensed photo per species, with its licence and credit |
| `CE-texts-en.json`, `CE-texts-de.json` | A short text on all life, on what a kingdom is, and on each group from kingdom to genus, with the title of its Wikipedia article |
| `CE-tags.json` | The role, habitats and badges of each species, and what each rests on |

`tree.py` writes `apps/web/src/world/tree.json`: how the groups on the map are related, down to the families. Run `npm run world -w @umwelt/web` after it.

`land.py` writes `apps/web/src/challenges/land.json`: the borders of the regions of Central Europe, each line once with the region on either side, for the map of local challenges. It needs only the outlines of Natural Earth.

Rarity is not stored. The app works it out from the record counts with `packages/game-core/src/rarity.ts`, so there is only one formula.

`build.py` also writes two files to `pipeline/data` for judging how often people meet a species. They hold the records of real people, so they stay out of git:

| File | Contents |
| --- | --- |
| `records.parquet` | One row per record: observer (a running number), date, species, area, and whether the species is listed |
| `species.csv` | One row per listed species: records, observers, records per country and region, and per month for Central Europe (`CE_`) and Bavaria (`BY_`) |

In `CE.json`, `taxa` is a table stored by column, with parents before children and the species last. `parent` is a row number, or -1 for a kingdom. Each of the `areas` lists its species as steps from one row to the next, counted from the first species, with the number of records beside it.

## Choices

- **Central Europe** means Germany, Austria, Switzerland, Liechtenstein, Luxembourg, Czechia, Poland, Slovakia, Hungary and Slovenia. It is split into 123 regions that do not overlap, so their records add up. They are the first level below the country: the German and Austrian states, Swiss cantons, Czech and Slovak regions, Polish voivodeships, and Hungarian counties with Budapest. Slovenia has its 12 statistical regions, because its municipalities are tiny. Liechtenstein and Luxembourg stay whole.
- **`regions.csv`** lists them: id, English and German name, the place id at iNaturalist, and the outlines of Natural Earth that make it up, if that is not the one with the same ISO code. The part of the id before the dash is the country. The app keeps the same place ids in `apps/web/src/data/place-ids.json`.
- **Species:** animals, plants and fungi with at least 35 records in Central Europe. That gives 10,150 of the 29,909 species found there, with 98.7% of the records. The minimum is `MINIMUM` in `build.py`. It leaves out most strays and mistaken identifications, and also some species that are really rare.
- **Records:** research grade only, so escaped pets and garden plants are mostly left out, but not completely.
- **Open dataset, not the API:** iNaturalist asks for bulk use to go through its exports. The open dataset holds only records with a freely licensed photo, so the counts are lower than on the website.
- **Areas:** each record is matched to the outline of a region. The outlines are up to a few kilometres off. In a sample of 3 million records, 96% fell into the same region as with the outlines of iNaturalist. Small regions at a border differ most, above all Basel-Stadt, Schaffhausen, Appenzell Ausserrhoden and Pomurska. iNaturalist blurs the coordinates of threatened species by up to about 20 km, so near a border they can land in the neighbouring area. Records at sea are left out.
- **Subspecies** count towards their species. Hybrids are left out.
- **Photos:** about 200 of the best-known species have a photo picked by eye, listed in `photo_choices.json`. Add a taxon id and photo id there to fix a bad one. The rest are picked automatically, so some are poor. Only licences that allow a cropped copy are used. The photographer's public name is stored where the licence requires a credit.
- **Texts:** iNaturalist keeps the introduction of the Wikipedia article on each taxon. `texts.py` asks its API for them, at one request per second, and shortens them to a few sentences. Many scientific names also belong to a goddess, a town or a plant, so a text is only used when it names the group and a larger group around it, or its rank. The others are written to `data/doubtful_*.json`. Read them, and add a taxon id to `accept` in `text_choices.json` if a text is right, or to `leave_out` if a wrong or unclear one slipped through.
- **German texts:** iNaturalist finds only some German articles. For the other groups `texts.py` asks German Wikipedia itself, first for the scientific name, then for the German one. If a name has several meanings, it follows the page that lists them. The same check decides whether a text is used. Wikipedia limits how often it can be asked. The step waits as long as it is told to, and can be stopped and started again.
- **Translated texts:** For some groups that players meet often, German Wikipedia has no article of their own. `translated` in `text_choices.json` holds short German versions of the English article for these. Do not add facts that the article does not have.
- **Relatives:** the tree is the synthetic tree of the Open Tree of Life, which joins about 2,000 published trees and fills gaps with taxonomy. Species are found by name, 9,886 of the 10,150. Ranks and names stay those of iNaturalist. A group that is not a single branch of the tree stands where most of its species are, so reptiles lie beside the birds although birds branch off within them. Below the families the map follows the taxonomy alone, because only a quarter of the animals and a sixth of the fungi are in a published tree themselves.

## Tags

`tags.py` gives each species one role, up to two habitats and any number of badges. Data for the species itself come first. Then comes its group, if the members are alike, and the card names that group. What is still open has no tag, and the card says "not known yet".

| | Itself | Group | Records | Not known |
| --- | --- | --- | --- | --- |
| Role | 360 | 9,597 | | 193 (2%) |
| Habitat | 6,189 | 217 | 1,700 | 2,044 (20%) |

Habitats are known for 95% of the plants, 87% of the fungi and 70% of the animals. 2,600 species have a badge.

- **Roles:** `tags/roles.txt` has a rule for each group of animals and for the plants that are parasites. The closest name wins. Fungi come from FungalTraits by genus, birds from AVONET by species. In insects with different young and adults the tag is for the young, which do most of the eating. Blood suckers are the exception.
- **Habitats:** `tag_text.py` counts the words for habitats in the English and German Wikipedia article. Plants also have the classes of vegetation that experts found them typical for, and birds the habitat of AVONET. `tags/habitats.txt` has groups that all live in one place, such as dragonflies in fresh water.
- **Habitats from records:** where there is none of that, a model looks at the land around the records: what covers it within 50 metres, how high it is and how far from the sea. It learned from the species with an article. It decides only when it is at least 65% sure. Against 6,143 species that it had not seen, 93% of its habitats were then mentioned by the article or the experts. Species without an article may be harder.
- **Badges:** `tags/badges.txt` lists what was read species by species in the articles: poisonous, venomous, pollinator, nocturnal, migratory and carnivorous. Poisonous fungi come from the marks in Wikipedia, birds that migrate from AVONET, and other moths of the night from their articles. Threatened means vulnerable, endangered or critically endangered worldwide on the Red List. Only about 1,640 species have been assessed. Introduced means that iNaturalist lists the species as introduced in the countries of Central Europe, and hardly anywhere as native.
- **Poisonous** means harmful to people when eaten or touched, and **venomous** a bite or sting with venom that people feel. Both need a source for the species or a group that is known for it. A missing badge never means that something is safe, and the app says so.
- **Checks:** in a random sample of about 130 species, read by eye, three tags were plainly wrong. They are corrected.

## Sources

- [iNaturalist open dataset](https://github.com/inaturalist/inaturalist-open-data), export of 27 November 2026
- iNaturalist taxonomy archive, 1 December 2026
- Introductions of [Wikipedia](https://www.wikipedia.org/) articles, through the iNaturalist API and from Wikipedia itself in December 2026, under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The shortened and translated versions in `CE-texts-*.json` and `text_choices.json` are under the same licence, not under MIT
- [Open Tree of Life](https://tree.opentreeoflife.org/), synthetic tree 16.1 and taxonomy 3.7.3
- [Natural Earth](https://www.naturalearthdata.com/) outlines of states and provinces, public domain
- [EuroVegChecklist](https://doi.org/10.1111/avsc.12257), Mucina et al. 2016, and an Austrian list of species, in the copies of [vegsoup-standards](https://github.com/kardinal-eros/vegsoup-standards)
- [FungalTraits](https://doi.org/10.1007/s13225-020-00466-2) 1.2, Põlme et al. 2020
- [AVONET](https://doi.org/10.1111/ele.13898), Tobias et al. 2022, under CC BY 4.0
- [ESA WorldCover](https://esa-worldcover.org/) 2021, under CC BY 4.0. Contains modified Copernicus Sentinel data (2021) processed by the ESA WorldCover consortium
- Copernicus DEM GLO-90, produced using Copernicus WorldDEM-90 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018, provided under COPERNICUS by the European Union and ESA, all rights reserved
- Coastlines of Natural Earth, in the copy of [world-atlas](https://github.com/topojson/world-atlas)
- Red List status of the IUCN, and where species are native or introduced, through the iNaturalist API
