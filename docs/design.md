# Game design

## Core loop

1. **Start in the dark.** The whole tree of life is locked. The player is a Wiesenkrümel, level 0.
2. **Observe.** The player posts an observation with the iNaturalist app and enters their username in Umwelt once.
3. **Unlock.** A find that is identified to a species unlocks it and every group above it, up to the kingdom, and nothing beside them. The species has to be on the map.
4. **Follow the levels or wander.** Ten levels come in a fixed order. Free finds also unlock branches, give XP and count towards goals, even those of later levels.
5. **Learn.** Goals say how to recognise a species. Its card shows photos, the player's observations with their links, its rarity and its lineage.

Only animals, plants and fungi are in play for now. Slime moulds, brown algae, diatoms, bacteria and viruses are hard to photograph. They may return in a later version or as a reward for a high level. `KINGDOMS` in `pipeline/build.py` and in `apps/web/src/data/country.ts` decides which kingdoms take part, in the atlas too.

## The area and its species

The map is Central Europe: Germany, Austria, Switzerland, Liechtenstein, Luxembourg, Czechia, Poland, Slovakia, Hungary and Slovenia. It has 123 regions, the first level below each country: German and Austrian states, Swiss cantons, Czech and Slovak regions, Polish voivodeships, Hungarian counties and the 12 statistical regions of Slovenia. Liechtenstein and Luxembourg are one region each. `pipeline/regions.csv` lists them.

A species is on the map when it has at least 35 confirmed records in this area. That makes 10,150 species: 5,802 animals, 3,156 plants and 1,192 fungi. They cover 99% of the confirmed records. Without a minimum there would be about 30,000, most of which nobody meets. The limit is `MINIMUM` in `pipeline/build.py`.

## Status from public records

The state of a game is a function of the player's public iNaturalist records and nothing else. The same username gives the same world on every device. `play` in `packages/game-core` is that function.

- **The whole history counts,** however old a record is.
- **On the device** are only the username, the language and a copy of the records. The copy makes later visits fast and can be deleted without loss.
- **The game never uses the location of the player,** and does not guess it. Only the places of the observations count: rarity uses the region in which each find was made. If iNaturalist tells only the country, the find has no rarity for a region. Goals suggest species that are often reported in all of Central Europe, and none for the goal of typical species, because that depends on the region.
- **Progress can shrink** when a record is deleted or gets another name. It then matches iNaturalist again.
- **Anyone can open anyone's world,** because the records are public.

| Record on iNaturalist | Unlocks its groups | XP and goals |
| --- | --- | --- |
| Research grade | yes | yes |
| Research grade, but the day is hidden | yes | yes, except for seasons |
| Still needs identification | yes | once the community confirms it |
| Identified only to a group, such as a genus | no | no |
| A species that is not on the map | no | no |
| Made outside Central Europe | no | no |
| Not wild or unidentified | no | no |

Only a species unlocks its groups, confirmed or not. The Finds page lists observations of species that are not on the map, and those without a species, separately with their links. Observations from outside Central Europe do not show. Without a username there is a practice world with pretend finds. It ends when a username is entered.

### Reading the records

`apps/web/src/game/inaturalist.ts` reads up to 200 records per request and starts at most one request per second, as iNaturalist asks. The first visit reads everything. Later visits ask only for records that changed, and then compare the total number. If it differs, something was deleted, and everything is read again. This also happens once a week. The copy holds the date, place and photo addresses of each record, as far as they are public. Where iNaturalist hides or blurs a place, Umwelt shows only what is left. The app looks for news when it is opened, and when the player returns to it after at least five minutes.

## XP and levels

- A new branch of any rank gives 10 XP. A first bird gives 70, a second one from the same genus gives 10. Variety pays more than numbers.
- Each rarity step above common gives 5 XP, for Central Europe and for the region. That is little on purpose, so that nobody has a reason to disturb a rare animal.
- A goal gives 20 XP, a level 60, a season challenge 40, a species seen again 1.
- XP is only a score. Levels come from goals.

## Levels

Ten levels in `packages/game-core/src/levels.ts` replace the earlier story and its XP levels. Each has four goals, and any three of them complete it. They have to be completed in order, but goals of later levels already fill up in the dark.

| Level | Teaches | Goals |
| --- | --- | --- |
| 1 The ones that stand still | Trees are a way of life, not a branch | 1 broadleaf tree, 1 conifer, 1 shrub or climber, 3 woody genera |
| 2 At your feet | Families of plants have a face | 2 composites, 1 mint, 1 moss or fern, 4 families |
| 3 Feathers | Orders of birds | songbirds of 2 families, 1 water bird, 3 orders, 5 species |
| 4 Neither plant nor animal | Fungi and lichens | 1 lichen, 1 bracket, 1 mushroom, 3 families |
| 5 Under the log | Life without a backbone | 2 spiders, 1 snail, 1 with many legs, 3 classes |
| 6 Six legs | Orders of insects | beetles of 4 families, 12 butterflies and moths, 6 wasps, bees and ants, 7 orders |
| 7 At the water's edge | A habitat | 2 dragonflies, 1 amphibian, 3 waterside plants, 5 water birds |
| 8 Who lives on whom | Partners and parasites | 3 bees, 3 hoverflies, 2 plant parasites, 2 ladybirds |
| 9 Old residents and newcomers | What is typical of a place | 7 newcomers, 25 species typical of a region, 50 uncommon ones, 4 mammals |
| 10 The whole world | Breadth | 300 species, 140 families, 65 orders, 16 classes |

How the numbers were set:

- They were compared with the confirmed records of about 97,000 observers in Central Europe. Of the people with 160 to 320 species, who never aimed at any goal, most already meet each of the levels 1 to 5. That drops to a third for the levels 8 and 9, and to 4% for level 10.
- No goal hangs on a single species, and no level needs a rare or threatened one.
- Levels 1 to 5 can be done in every month. Dragonflies, bees, hoverflies and amphibians need spring to autumn, so the levels 7 and 8 wait for them.
- A test checks that every level can be completed in 120 of the 123 regions, using only species recorded there. Appenzell Innerrhoden, Koroška and Zasavska have too few records for some levels, so players there need finds from a neighbouring region as well. Every season can be completed in every country.

## Seasons

Four challenges in `packages/game-core/src/seasons.ts` have a time window and come back every year: ten bird species in winter, five early bloomers in spring, six butterflies in summer and five mushrooms in autumn. One is always open. The day of the observation decides, not the day of the upload. Every past year counts as well, and each completed one pays.

## Look

The pixels of the game are hexagons.

- **The world map** is the tree of life. Plants are one continent, animals and fungi share another. Each is made of a main land and islands. Every phylum and every class is land of its own with sea around it. The orders, families and genera are the countries, provinces and districts on it.
- **Every hexagon is exactly one species**, at every zoom level. Every group from class to genus is one connected area, so its size is its number of species. A test checks both rules.
- **Neighbours are relatives.** From the kingdoms down to the families, land is divided where evolution divided, so a group lies next to its closest relatives. Animals and fungi share a continent, because they are closer to each other than to plants. Not every pair of neighbours is closely related: a flat map cannot show a whole tree. The tree comes from the Open Tree of Life, see `pipeline/tree.py`.
- **A species keeps its place.** Zooming in moves the view closer on the same map, and what lies around the open group stays in sight as a faint shadow.
- **Locked regions** are striped and have no name, only a lock. Hovering tells their rank, and their card also the number of species. The three kingdoms are the exception: their names always show. See `isNamed` in `apps/web/src/world/light.ts`.
- **Names** of unlocked regions show on hover with a mouse. On a touch screen the first tap shows the name and the second tap opens the region.
- **Colour** shows the hierarchy. Plants are green, animals orange-yellow and fungi brown. Every class, order, family and genus varies the colour of the group above it, with smaller steps from rank to rank. Siblings that touch on the map get clearly different steps. See `tintsOf` in `apps/web/src/world/light.ts`. Colour says nothing about rarity.
- **The map is only as fine as what is unlocked** (on trial). Hexagons and relief show only where the genus is unlocked. Every locked group is one flat area in the average colour of its species, however deep it lies in the open group. It is darkened by its rank: a locked phylum most, a genus hardly, a species not at all. The tone of a group therefore stays the same while zooming, until it is a region of the current level itself. A few finds give large areas with detail along their paths, and more finds make the map finer. See `patchesOf` and `darknessOf` in `apps/web/src/world/light.ts`.
- **What a region looks like** depends on the open group. An unlocked branch of it is in daylight, and a find is white. A locked branch of the open group also gets soft diagonal stripes and is darker than any unlocked land of its kingdom. Dark yellow leans towards orange, because it would look olive. An unlocked class is in daylight as a whole, and its locked orders get their stripes after zooming in. Everything outside the open group is one faint colour, without borders, coast or finds.
- **Small groups** are too small to tap from afar. The row of buttons below the map opens every unlocked branch, however small, and counts the locked ones.
- From afar a hexagon is only two or three pixels wide on a phone, so finds are drawn larger there, like towns on a map. As soon as families are the regions on the map, found species show their picture. In large orders the hexagons are too small for that, so pictures cover their surroundings, and a find without room stays a dot. Higher up, all finds are white dots. A picture does not change what hovering or a click does: both mean the region of the current level.
- **Only the branches of the open group react** to the pointer, locked or unlocked. A click anywhere else on the map zooms out one level, as the back button does.
- **The path** from the kingdom to the current group stands in small grey print below the rank bar.
- **Hovering** must stay cheap. The lit region is one outline (`outline.ts`) instead of thousands of hexagons, and moving the pointer renders only the signpost.
- **Species pictures** are the default photos of iNaturalist, redrawn as hexagons in 31 fixed inks. This gives every species pixel art without drawing 10,000 pictures. Where the licence of the default photo forbids changes, the picture comes from the freely licensed photo in `CE-photos.json`.
- **Only found species have a picture.** On the map all others are striped hexagons with a question mark. In the levels and the challenges they are dark hexagons with the icon of their group. An observation that iNaturalist has not confirmed yet is enough.
- **The card of a species** shows ordinary photos: the default one of iNaturalist first, then those of the player's observations. Each one names its author and licence.
- **The info text of a group** starts below the map, for the group that fills it, and opens a card. The card says what the group is, what its rank means, and how many of its species are found. The branch on every card leads to the cards of the groups above. A group without a text of its own shows the one of the closest group above it. Locked groups have no info text. See `apps/web/src/game/GroupCard.tsx`.
- **Icons and lettering** for level names are made of hexagons too. Running text is not, so that it stays readable outdoors.

### The shape of the world

`apps/web/src/world/plan.ts` grows the continents. It takes about a second, so the result is stored in `apps/web/public/data/CE-world.json`. Run this after a change to the species data or to the shape, or a test fails:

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

So a tier does not hold a fixed number of species. The rarest species of the region, such as lost migrants, are not on the map at all.

Every species has two tiers: one for Central Europe and one for the region of the find. The two often differ. A species card always shows the first one. It adds the rarity in every country and state where the player's own observations of the species were made, each once, those with the most observations first. A species is **typical** of a region when it makes up at least twice as much of its group's records there as in all of Central Europe, with at least 20 records. White-tailed eagles in Mecklenburg-Vorpommern are an example.

The result measures how rarely a species is reported, not how rare it is in nature. That is intended. In a region with few records, such as Zasavska with 640, the tiers are rough.

## Fair play

- Reward confirmed observations and variety. Repeats earn little.
- Never show locations of sensitive species, and never pay extra for threatened species or nests.
- Point players to areas, not to exact spots.

## Exploring the tree

The atlas at `#CE-0` shows everything without locks. It is linked from the Finds page. The player picks a region and zooms through the tree of life by tapping circles.

- Every circle is a branch, and the circles inside it are its next level. At most eight show at once. The smaller branches wait behind a "more" circle.
- A bigger circle has more species. A species circle is bigger when it is recorded more often.
- The higher levels have icons. Branches without one show a photo.
- The outline of the large circle shows how its species are spread over the tiers.
- A bar with the seven ranks shows the current level.
- Ranks with only one branch are skipped, so every tap offers a choice.
- The menu holds each country and its regions. An area's tiers come from its own records, so the same species can be common in one and epic in another.
- The look is neutral on purpose. A theme for the levels is still to be chosen.

## Testing the map

With `npm run dev` the world page has a button above the rank bar that unlocks every region and every species, to look at the map, the info texts and the cards. White dots still mean real finds. The map loads pictures only for species in view, a few at a time, and takes them from `CE-photos.json` without asking the API of iNaturalist. The button changes no finds, XP or saved data, ends with a second press or a reload, and is missing from the built app.

## Languages

The whole app is in English and German. It starts in the language of the browser, and the button at the top right switches and remembers the choice.

- Texts are in `apps/web/src/text/`, one file per language. The German file has the type of the English one, so a missing text does not compile. The game rules in `packages/game-core` hold no texts except the names of the levels, which stay German.
- Info texts on groups come from Wikipedia in each language, see `pipeline/README.md`. The explanations of the ranks are our own.
- Names of species and groups come from iNaturalist and are never translated by us. Where the chosen language has no name, the scientific one is shown.
