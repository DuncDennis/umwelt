# Art

Original artwork in this folder is under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), unless `credits.csv` says otherwise.

- Add a row to `credits.csv` for every file, including any reference photo you worked from.
- Only use reference photos whose licence allows adaptation. CC0 and CC BY are the simplest choices.
- Photos marked "no derivatives" or "all rights reserved" cannot be used as a base.
- Do not copy the characters, sprites or logos of other games.

The app draws species from photos, as hexagons in 31 fixed inks (`apps/web/src/hex`). Hand-drawn sprites and taxonomy frames are still to be decided. Agree on them before drawing in bulk.

## Icons in the app

The kingdoms, the phyla, the classes, the lock and the logo are original woodcuts under CC BY 4.0. The drawings are in `apps/web/icons/woodcut`, and `npm run woodcuts -w @umwelt/web` prints them.

For orders the app shows icons, redrawn as hexagons in the game, from [game-icons.net](https://game-icons.net) by Lorc, Delapouite and contributors under [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). `apps/web/icons/taxa.json` says which group has which icon. The icons in `apps/web/icons/own` are original and under CC BY 4.0.
