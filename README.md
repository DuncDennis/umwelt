# Umwelt

<img src="art/logo.png" alt="The Umwelt logo: a stag, a tree and a fly agaric as woodcuts in three hexagons" width="240">

Umwelt is a playful, educational game built around your iNaturalist account. Every species you observe unlocks its branch of the tree of life, drawn as a map of hexagons.

An animal's *Umwelt* is the world as that animal perceives it, a term from the biologist Jakob von Uexküll.

**Status:** beta. Enter your iNaturalist username, and the map shows everything you have found so far. There is no sign-up and no database: your public observations alone decide what is unlocked. The first region is Central Europe: Germany, Austria, Switzerland, Liechtenstein, Luxembourg, Czechia, Poland, Slovakia, Hungary and Slovenia.

Umwelt is a non-commercial project. It is not affiliated with or endorsed by iNaturalist.

## Run it

You need Node.js 22.12 or newer.

```sh
npm install
npm run dev      # start the web app
npm run check    # type check, tests and build
```

## Publish it

The site is on GitHub Pages. The [Publish workflow](.github/workflows/publish.yml) puts the current `main` online. It only runs when someone starts it under Actions.

The version is in `apps/web/package.json`. Below 1.0.0, the site is marked as a beta.

The privacy notice is behind the info button. To show a legal notice above it, put its lines into the repository secret `OPERATOR` and publish again. The site then shows them, but they stay out of the history of the repository.

## Layout

| Folder | Contents |
| --- | --- |
| `apps/web` | The web app, which players can install on their phone |
| `packages/game-core` | Game rules such as rarity, with tests and no user interface |
| `pipeline` | Python jobs that turn public species data into the files the app loads |
| `art` | Sprites, style guide and image credits |
| `docs` | Game design and decisions |

Inside `apps/web/src`:

| Folder | Contents |
| --- | --- |
| `game` | The game around the map: accounts and finds from iNaturalist, the cards, and practice mode |
| `challenges` | Challenges for one place, the map that shows them, and finding out where the player is |
| `world` | The map: where each species lies, its colours and names, zooming and pointing |
| `data` | The species data, photos and info texts, and what is worked out from them |
| `hex` | Hexagons: geometry, round corners, colours, icons and pictures |
| `ui` | Parts that several of the others share |
| `text` | All texts in English and German |

## Take part

Read [CONTRIBUTING.md](CONTRIBUTING.md). Ideas are welcome as issues, using the Idea form.

## Licence

The code is under the [MIT licence](LICENSE). Artwork is covered in [art/README.md](art/README.md). Species data and photos keep the licences of their sources. The texts on groups, in `apps/web/public/data/CE-texts-*.json` and `pipeline/text_choices.json`, are adapted from Wikipedia and under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
