# Umwelt

Umwelt is a playful, educational game built around your iNaturalist account. Your observations become catches in a pixel-art species index, and challenges for your area teach you what to look for next.

An animal's *Umwelt* is the world as that animal perceives it, a term from the biologist Jakob von Uexküll.

**Status:** playable prototype. Enter your iNaturalist username, and every species you ever identified unlocks its branch of the tree of life. There is no account and no database: your public observations alone decide how far you are. The first region is Central Europe: Germany, Austria, Switzerland, Liechtenstein, Luxembourg, Czechia, Poland, Slovakia, Hungary and Slovenia.

Umwelt is a non-commercial project. It is not affiliated with or endorsed by iNaturalist.

## Run it

You need Node.js 22.12 or newer.

```sh
npm install
npm run dev      # start the web app
npm run check    # type check, tests and build
```

## Layout

| Folder | Contents |
| --- | --- |
| `apps/web` | The web app, which players can install on their phone |
| `packages/game-core` | Game rules such as rarity, with tests and no user interface |
| `pipeline` | Python jobs that turn public species data into the files the app loads |
| `supabase` | Empty. The game needs no database for now, see `docs/decisions/0005-status-from-records.md` |
| `art` | Sprites, style guide and image credits |
| `docs` | Game design and decisions |

## Take part

Read [CONTRIBUTING.md](CONTRIBUTING.md). Ideas are welcome as issues, using the Idea form.

## Licence

The code is under the [MIT licence](LICENSE). Artwork is covered in [art/README.md](art/README.md). Species data and photos keep the licences of their sources. The texts on groups, in `apps/web/public/data/CE-texts-*.json` and `pipeline/text_choices.json`, are adapted from Wikipedia and under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
