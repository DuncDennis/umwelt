# Umwelt

Umwelt is a playful, educational game built around your iNaturalist account. Your observations become catches in a pixel-art species index, and challenges for your area teach you what to look for next.

An animal's *Umwelt* is the world as that animal perceives it, a term from the biologist Jakob von Uexküll.

**Status:** you can explore the tree of life for Germany and its 16 states and see which species are common or rare. The game itself is not playable yet.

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
| `supabase` | Database schema and server functions (planned) |
| `art` | Sprites, style guide and image credits |
| `docs` | Game design and decisions |

## Take part

Read [CONTRIBUTING.md](CONTRIBUTING.md). Ideas are welcome as issues, using the Idea form.

## Licence

The code is under the [MIT licence](LICENSE). Artwork is covered in [art/README.md](art/README.md). Species data and photos keep the licences of their sources.
