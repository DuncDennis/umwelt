# Game design

## Core loop

1. **Start in the dark.** The whole tree of life is locked. The player is a Wiesenkrümel, level 0.
2. **Observe.** The player posts an observation with the iNaturalist app and enters their username in Umwelt once.
3. **Unlock.** A find that is identified to a species unlocks it and every group above it, up to the kingdom, and nothing beside them.
4. **Follow the story or wander.** The story has fixed chapters. Free finds of anything alive also unlock branches, give XP and count towards goals, even those of later chapters.
5. **Learn.** Goals say how to recognise a species. Its card shows photos, the player's observations with their links, its rarity and its lineage.

Only animals, plants and fungi are in play for now. Slime moulds, brown algae, diatoms, bacteria and viruses are hard to photograph. They may return in a later version or as a reward for a high level. Their data stays in `DE.json`, and `KINGDOMS` in `apps/web/src/data/country.ts` decides which kingdoms take part, in the atlas too.

## Status from public records

The state of a game is a function of the player's public iNaturalist records and nothing else. The same username gives the same world on every device. `play` in `packages/game-core` is that function.

- **The whole history counts,** however old a record is.
- **On the device** are only the username, the home state, the language and a copy of the records. The copy makes later visits fast and can be deleted without loss.
- **The home state** decides which species the game suggests. Rarity uses the state in which each find was made, so changing the home state changes no XP.
- **Progress can shrink** when a record is deleted or gets another name. It then matches iNaturalist again.
- **Anyone can open anyone's world,** because the records are public.

| Record on iNaturalist | Unlocks its groups | XP and goals |
| --- | --- | --- |
| Research grade | yes | yes |
| Research grade, but the day is hidden | yes | yes, except for seasons |
| Still needs identification | yes | once the community confirms it |
| Identified only to a group, such as a genus | no | no |
| Not wild or unidentified | no | no |

Only a species unlocks its groups, confirmed or not. A species that is missing from `DE.json` has no hexagon and adds nothing to the number of species, but it still unlocks the groups that we know. The Finds page lists such observations, and those without a species, separately with their links. Without a username there is a practice world with pretend finds. It ends when a username is entered.

### Reading the records

`apps/web/src/game/inaturalist.ts` reads up to 200 records per request and starts at most one request per second, as iNaturalist asks. The first visit reads everything. Later visits ask only for records that changed, and then compare the total number. If it differs, something was deleted, and everything is read again. This also happens once a week. The copy holds the date, place and photo addresses of each record, as far as they are public. Where iNaturalist hides or blurs a place, Umwelt shows only what is left. The app looks for news when it is opened, and when the player returns to it after at least five minutes.

## XP and levels

- A new branch of any rank gives 10 XP. A first bird gives 70, a second one from the same genus gives 10. Variety pays more than numbers.
- Each rarity step above common gives 5 XP, for the country and for the state. That is little on purpose, so that nobody has a reason to disturb a rare animal.
- A story goal gives 20 XP, a chapter 60, a season challenge 40, a species seen again 1.
- There are ten levels, listed in `packages/game-core/src/levels.ts`. Playing only the story gives about one level per chapter.

## Story

Nine chapters in `packages/game-core/src/story.ts`: trees, small plants, fungi and lichens, first animals, birds, insects, species that are special in one state, neglected branches, and the whole world. A test checks that every goal can be reached in every state. The hints also work in winter where possible.

## Seasons

Four challenges in `packages/game-core/src/seasons.ts` have a time window and come back every year: ten bird species in winter, five early bloomers in spring, six butterflies in summer and five mushrooms in autumn. One is always open. The day of the observation decides, not the day of the upload. Every past year counts as well, and each completed one pays.

## Look

The pixels of the game are hexagons.

- **The world map** is the tree of life. Animals, plants and fungi are one continent each, made of a main land and islands. Every phylum and every class is land of its own with sea around it. The orders, families and genera are the countries, provinces and districts on it.
- **Every hexagon is exactly one species**, at every zoom level. Every group from class to genus is one connected area, so its size is its number of species. A test checks both rules.
- **A species keeps its place.** Zooming in moves the view closer on the same map, and the neighbours of a group stay visible around it.
- **Locked regions** are dark and have no name, only a lock. Hovering tells their rank, and their card also the number of species. The three kingdoms are the exception: their names always show. See `isNamed` in `apps/web/src/world/light.ts`.
- **Names** of unlocked regions show on hover with a mouse. On a touch screen the first tap shows the name and the second tap opens the region.
- **Colour** shows the hierarchy. Plants are green, animals orange-yellow and fungi brown. Every class, order, family and genus varies the colour of the group above it, with smaller steps from rank to rank. Siblings that touch on the map get clearly different steps. See `tintsOf` in `apps/web/src/world/light.ts`. Colour says nothing about rarity.
- **Brightness** has three steps: a locked region is dark, an unlocked one is in daylight, and a find is white. The regions are those of the current level, so an unlocked class is bright as a whole, and its locked orders turn dark after zooming in. A locked region has one colour, so that it does not show the groups inside.
- **Small groups** are too small to tap from afar. The row of buttons below the map opens every unlocked branch, however small, and counts the locked ones.
- From afar a hexagon is only two or three pixels wide on a phone, so finds are drawn larger there, like towns on a map. As soon as families are the regions on the map, found species show their picture. In large orders the hexagons are too small for that, so pictures cover their surroundings, and a find without room stays a dot. Higher up, all finds are white dots. A picture does not change what hovering or a click does: both mean the region of the current level.
- **Hovering** must stay cheap. The lit region is one outline (`outline.ts`) instead of thousands of hexagons, and moving the pointer renders only the signpost.
- **Species pictures** are the default photos of iNaturalist, redrawn as hexagons in 31 fixed inks. This gives every species pixel art without drawing 21,000 pictures. Where the licence of the default photo forbids changes, the picture comes from the freely licensed photo in `DE-photos.json`.
- **Only found species have a picture.** On the map all others are dark hexagons with a question mark. In the story and the challenges they are dark hexagons with the icon of their group. An observation that iNaturalist has not confirmed yet is enough.
- **The card of a species** shows ordinary photos: the default one of iNaturalist first, then those of the player's observations. Each one names its author and licence.
- **The info text of a group** starts above the map, for the group that fills it, and opens a card. The card says what the group is, what its rank means, and how many of its species are found. The branch on every card leads to the cards of the groups above. A group without a text of its own shows the one of the closest group above it. Locked groups have no info text. See `apps/web/src/game/GroupCard.tsx`.
- **Icons and lettering** for level names are made of hexagons too. Running text is not, so that it stays readable outdoors.

### The shape of the world

`apps/web/src/world/plan.ts` grows the continents. It takes about a second, so the result is stored in `apps/web/public/data/DE-world.json`. Run this after a change to the species data or to the shape, or a test fails:

```sh
npm run world -w @umwelt/web
```

## Rarity

Raw counts show where people look, not how common a species is. Umwelt compares a species with its own group in the same area and month, and leans on the wider region where there are few records. See `packages/game-core/src/rarity.ts`.

A tier is a chance of encounter. Within each group, such as birds or plants:

| Tier | Share of the group's records |
| --- | --- |
| Common | the most recorded species, about 80% of records |
| Uncommon | the next 15% |
| Rare | the next 4% |
| Epic | the next 0.9% |
| Legendary | the last 0.1% |

So a tier does not hold a fixed number of species. Of the birds recorded in Germany, two in five have fewer than 25 records each, and many of those are lost migrants or escaped pets.

Every species has two tiers: one for Germany and one for the state. For a third to over half of the species recorded in a state, depending on the state, the two differ. A species is **typical** of a state when it makes up at least twice as much of its group's records there as in the whole country, with at least 20 records. White-tailed eagles in Mecklenburg-Vorpommern are an example.

The result measures how rarely a species is reported, not how rare it is in nature. That is intended.

## Fair play

- Reward confirmed observations and variety. Repeats earn little.
- Never show locations of sensitive species, and never pay extra for threatened species or nests.
- Point players to areas, not to exact spots.

## Exploring the tree

The atlas at `#DE-0` shows everything without locks. It is linked from the Finds page. The player picks a region and zooms through the tree of life by tapping circles.

- Every circle is a branch, and the circles inside it are its next level. At most eight show at once. The smaller branches wait behind a "more" circle.
- A bigger circle has more species. A species circle is bigger when it is recorded more often.
- The higher levels have icons. Branches without one show a photo.
- The outline of the large circle shows how its species are spread over the tiers.
- A bar with the seven ranks shows the current level.
- Ranks with only one branch are skipped, so every tap offers a choice.
- A state's tiers come from that state's records, so the same species can be common in one and epic in another.
- The look is neutral on purpose. A theme for the levels is still to be chosen.

## Testing the map

With `npm run dev` the world page has a button above the rank bar that unlocks every region and every species, to look at the map, the info texts and the cards. White dots still mean real finds. The map loads pictures only for species in view, a few at a time, and takes them from `DE-photos.json` without asking the API of iNaturalist. The button changes no finds, XP or saved data, ends with a second press or a reload, and is missing from the built app.

## Languages

The whole app is in English and German. It starts in the language of the browser, and the button at the top right switches and remembers the choice.

- Texts are in `apps/web/src/text/`, one file per language. The German file has the type of the English one, so a missing text does not compile. The game rules in `packages/game-core` hold no texts except the names of the levels, which stay German.
- Info texts on groups come from Wikipedia in each language, see `pipeline/README.md`. The explanations of the ranks are our own.
- Names of species and groups come from iNaturalist and are never translated by us. Where the chosen language has no name, the scientific one is shown.
