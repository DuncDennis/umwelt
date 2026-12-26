# Pipeline

Planned: a monthly Python job that turns public species data into small tables for the game.

- **Input:** the [iNaturalist open dataset](https://github.com/inaturalist/inaturalist-open-data) and GBIF exports.
- **Output:** expected species, rarity and taxonomy for each area in Germany.
- **Rule:** the formula in `packages/game-core/src/rarity.ts` is the reference.

Do not use the iNaturalist API for bulk downloads. Keep downloaded files in `pipeline/data`, which git ignores.
