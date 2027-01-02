# Game design

## Core loop

1. **Start in the dark.** The whole tree of life is locked.
2. **Observe.** The player posts an observation with the iNaturalist app and enters their username in Umwelt once.
3. **Unlock.** A find that is identified to a species unlocks it and every group above it, up to the kingdom. It also tells the names of the other species in its genus, but they still count as not found. The species has to be on the map.
4. **Learn.** The card of a species shows photos, the player's observations with their links, its rarity and its lineage. The card of a group says what the group is.

XP, levels and season challenges are not in the game for now, see `docs/decisions/0011-only-the-basics.md`.

Only animals, plants and fungi are in play for now. Slime moulds, brown algae, diatoms, bacteria and viruses are hard to photograph. They may return in a later version. `KINGDOMS` in `pipeline/build.py` and in `apps/web/src/data/country.ts` decides which kingdoms take part.

## The area and its species

The map is Central Europe: Germany, Austria, Switzerland, Liechtenstein, Luxembourg, Czechia, Poland, Slovakia, Hungary and Slovenia. It has 123 regions, the first level below each country: German and Austrian states, Swiss cantons, Czech and Slovak regions, Polish voivodeships, Hungarian counties and the 12 statistical regions of Slovenia. Liechtenstein and Luxembourg are one region each. `pipeline/regions.csv` lists them.

A species is on the map when it has at least 35 confirmed records in this area. That makes 10,150 species: 5,802 animals, 3,156 plants and 1,192 fungi. They cover 99% of the confirmed records. Without a minimum there would be about 30,000, most of which nobody meets. The limit is `MINIMUM` in `pipeline/build.py`.

## Status from public records

The state of a game is a function of the player's public iNaturalist records and nothing else. The same username gives the same world on every device. `unlock` in `packages/game-core` is that function.

- **The whole history counts,** however old a record is.
- **On the device** are only the language, the choice of light or dark and the saved accounts, each with its username, the address of the profile picture and a copy of the records. The copies make later visits fast and can be deleted without loss.
- **The world never depends on the location of the player.** Only the page of local challenges asks for it, see below. Everywhere else only the places of the observations count: rarity uses the region in which each find was made. If iNaturalist tells only the country, the find has no rarity for a region.
- **Progress can shrink** when a record is deleted or gets another name. It then matches iNaturalist again.
- **Anyone can open anyone's world,** because the records are public.

| Record on iNaturalist | Unlocks its groups |
| --- | --- |
| Research grade | yes |
| Still needs identification | no |
| Identified only to a group, such as a genus | no |
| A species that is not on the map | no |
| Made outside Central Europe | no |
| Not wild or unidentified | no |

Only a species that the community has confirmed counts. Everything else stays out of sight. New finds are celebrated when they appear, on whatever page the player is, and closing the celebration leads back there.

All new finds share one page, which stands on the lower edge of the screen. Each species is a card in a stack, and the lower edges of the next two look out. The top card follows the finger or the mouse in any direction. Once it is let go, it moves around the stack to the bottom, so after the last card the first one comes again. What does not fit on a card scrolls inside it first. A row of hexagons above shows all cards, each in the frame for its rarity. A tap on one takes its card and all below it out of the stack and puts them on top, as if someone cuts the deck. A small number on a hexagon tells how many new observations the species has, if there are several. The arrow keys and a swipe on a trackpad work too. The card of a new find is the card that the species keeps, with the same photos, tags, levels, observations and rarity in the same order (`SpeciesStory` in `apps/web/src/game/SpeciesCard.tsx`). It only marks what the find unlocked as new: the groups, and the tags of which it is the first find. It plays when it comes to the top: a mist in shades around the colour of the species dissolves in patches and leaves the photo. Then the name and the tags appear, and the levels light up one after the other, from the kingdom down. A tap goes to the end. Everything has its place from the start, so the end of the play is what the card keeps showing. The photo is lower than on the card by itself, so that the levels can be seen with it.

Those that unlock most come first, and species that were known before come last. After a long absence there can be hundreds: twelve get a card of their own, and one more card lists the others. A tag, a group or a species that is opened from a card grows out of the stack and shrinks back into it, so there is never one panel on top of another. While a finger pulls it down, it gets smaller and the stack shows behind it.

Who closes the page early has not seen every card. The finds at which the player has not looked are kept with the account (`unseen` in `apps/web/src/game/accounts.ts`), also after the app was closed. As long as there are any, a dark button at the top of the list of finds shows their pictures behind their mist, and a small number stands at the name of that page. The button opens the cards that are left. A card counts as seen once its name shows, or when the player puts it away while the mist dissolves. The page only opens by itself when something new comes in. The first visit to an account shows its world without this page. See `apps/web/src/game/Reveal.tsx`, `useDeck.ts`, `over.ts`, `News.tsx` and `apps/web/src/hex/mist.ts`.

Every panel closes when a finger pulls it down while it is scrolled to its top. It follows the finger and springs back after a short pull. In the stack of new finds, a finger on a card moves the card, so the panel is pulled at the part above. It has no cross: the handle at its upper edge is the button that closes it, also with a mouse. See `apps/web/src/game/swipeDown.ts`.

The Finds page shows the species found in the group that is open on the map, and follows the map from level to level. They stand in the order of the tree: relatives together, the larger groups first. The headings are the next one or two levels, and each opens its group. On a wide screen the finds are always beside the map. While a tag is chosen, only the finds that have it show. A label then names the tag. On a phone it stands between the rank bar and the name of the group, and beside the map above the buttons for the order. Its cross brings all finds back and puts the light on the map out.

The finds can be sorted in four ways. Beside the map, four buttons above the list choose one. On a phone that is a single button beside the name of the group, which opens a menu (`apps/web/src/game/SortMenu.tsx`), so that the list gets more room. The buttons and the label of the tag stay in place, and the species scroll below them with their headings. The order is by level as described, by time, by place or by rarity. By time, a species stands once, in the month of its last observation, the last ones first. By place, it stands in every country and state where it was observed, those with the most observations first. By rarity, the headings are the tiers in Central Europe, the rarest first, and so are the species in each. As for the tiers, a species is compared with the average record of its own kingdom. In these three orders the headings say nothing about the tree, so each picture has a small icon in its corner. It is that of the group on the next level below the open one: the kingdom for all life, the phylum while a kingdom is open, and so on. See `timesOf`, `sitesOf`, `raritiesOf` and `markOf` in `apps/web/src/game/finds.ts`.

### Accounts

While the app loads, the three kingdoms of the logo come up one after the other. A new player then sees a welcome: what the game is in one sentence and three steps, and the question for the username. Whoever wants to look around first is in the practice world. See `apps/web/src/game/Welcome.tsx`. As long as an account has no finds, the Finds page explains with the same pictures how to get the first one (`FirstFind` in `apps/web/src/game/FindList.tsx`).

The account button at the top lists the accounts on the device. One belongs to the active player, and all others are friends. Their list is folded until it is asked for, and a tap on a friend makes them the active player. During a visit to the practice world the last active player keeps the place at the top. Removing the active player leads to the practice world, and no friend moves up. Adding a friend, by name or from the card of a private challenge, asks iNaturalist only who that is. Their finds are read after that, in the background (`befriend` in `apps/web/src/game/useGame.ts`). All of them are loaded when the app opens, so switching is instant. A button beside each one opens the profile on iNaturalist. Removing one deletes everything the device holds about it. A border around its picture marks the open one, red by day and light green by night. Beside them is the practice world with pretend finds, for trying the game without a username.

The practice world has a page of its own for adding finds by name, next to the map and the finds. The picked species arrive together, through the same code as new finds from iNaturalist (`news` in `apps/web/src/game/useGame.ts`).

A button on the same page unlocks every species, and locks them again. The finds that were picked are kept. See `everyFind` in `apps/web/src/game/finds.ts`.

An account is kept in IndexedDB, because several thousand finds each are too much for `localStorage`. The profile picture is only linked, because iNaturalist does not let other sites read it. Without a connection the first letter of the name stands in. See `apps/web/src/game/accounts.ts`.

### Reading the records

`apps/web/src/game/inaturalist.ts` asks for confirmed records of species only. It reads up to 200 per request and starts at most one request per second, as iNaturalist asks. The first visit reads everything. Later visits ask only for records that changed, and then compare the total number. If it differs, something was deleted, and everything is read again. This also happens once a week. The copy holds the date, place and the addresses of photos and sound recordings of each record, as far as they are public. Where iNaturalist hides or blurs a place, Umwelt shows only what is left. The app looks for news when it is opened, and when the player returns to it after at least five minutes.

### Keeping the species data

The taxonomy, the photo list and the map plan stay on the device until they change, because every release on GitHub Pages makes a browser load all files again. The build puts a hash of each file into the code, and the app loads a file only if it has no copy with that hash. Everything else, the code included, comes from the server as before, so a new version shows at once. See `apps/web/src/data/kept.ts`.

## Look

The pixels of the game are hexagons. Only the photos of species are smooth.

- **The app looks like a forest floor:** lichen, moss and dark wood, with contour lines on the page as on a map for hiking. Headings are in Averia Serif Libre, the rest in Averia Sans Libre, whose edges are a little uneven, as in old print. The colours are at the top of `apps/web/src/game/game.css`.
- **By day and by night.** The app is light or dark as the device asks, and changes with it. The button beside the language switches between the two. From then on the choice counts, and it is kept on the device. The land has the same colours in both, and only the water around it gets darker. See `apps/web/src/ui/dark.ts` and `WATER` in `apps/web/src/world/draw.ts`.
- **Corners are slightly round.** Every hexagon has the same corners: on the map, in the icons, around photos and in the buttons with six sides. `ROUND` in `apps/web/src/hex/round.ts` sets how round. The map itself and the buttons below it are rectangles with round corners, and the map has a thin line around it.

- **The world map** is the tree of life. Each kingdom is a continent of its own, and they lie as in the logo: animals above, plants below on the left, fungi on the right. Each is made of a main land and islands. Every phylum and every class is land of its own with sea around it. The orders, families and genera are the countries, provinces and districts on it.
- **Every hexagon is exactly one species**, at every zoom level. Every group from class to genus is one connected area, so its size is its number of species. A test checks both rules.
- **Neighbours are relatives.** Inside each kingdom, down to the families, land is divided where evolution divided, so a group lies next to its closest relatives. The map does not show that animals and fungi are closer to each other than to plants. Not every pair of neighbours is closely related: a flat map cannot show a whole tree. The tree comes from the Open Tree of Life, see `pipeline/tree.py`.
- **A species keeps its place.** Zooming in moves the view closer on the same map, and what lies around the open group stays in sight as a faint shadow. During a zoom, land that leaves or joins the open group fades as a whole, up to its coast.
- **Locked regions** are dotted and have no name, only a lock. Every locked region has one, however small. Hovering tells their rank, and their card also the number of species. There are two exceptions. The names of the three kingdoms always show, and those of all species in a genus show once one of them is found. See `isNamed` in `apps/web/src/world/light.ts`.
- **Names** of unlocked regions show on hover with a mouse. A finger cannot hover, so its first tap on a region selects it: the region lights up and its name stands at the top of the map. A second tap opens it, and a tap on another region selects that one instead. A tap beside the regions, such as at sea, takes the selection back, and the next one zooms out. What pressed decides, not the size of the screen. See `apps/web/src/world/tap.ts`.
- **Zooming is one smooth way through all levels.** Two fingers go through as many of them as they like in one pinch, in and out, towards the region between them. When they let go, the map comes to rest at the closest level, and goes on to the next one after a pull of about a fifth. It ends with a hardly visible bounce, also after a tap or a button. Where nothing opens, such as at a locked region, the map gives way a little and returns, and the region lights up. See `apps/web/src/world/track.ts` for the way through the levels, `hands.ts` for the fingers and `motion.ts` for the movement. Whoever has asked their device for less motion gets no springs.
- **Names and icons belong to their level.** They grow while the map comes closer to it, have their full size there, and get smaller again beyond it while those of the next level grow.
- **One rule places every symbol**, icons and locks alike. It stands at the centre of mass of the largest piece of land of its region. If it does not fit there, because that is a bay or a narrow bridge, it goes to the closest land where it does. It grows with the region, as if that was one large hexagon: 60 percent of the width for a small one, so that the land below still shows, and less for a larger one, up to 64 pixels. In small regions it also keeps off the pictures of finds. A name only shows where it covers no other name or symbol. See `symbolWidth` and `spotOf` in `apps/web/src/world/labels.ts`.
- **Only the map and the photos zoom.** Two fingers anywhere else do not enlarge the page. The zoom of the browser menu and of the keys still works.
- **Dragging looks around.** One finger, or the mouse, moves the map to see what lies beside the open group. Let go, and it comes back. Dragged further than about a third of its width, the map shows the level around it and rests there. Where the page is longer than the screen, a single finger scrolls it up and down, and only sideways moves the map.
- **Nobody has to wait for the map.** Taps, clicks and pinches count while it still moves, for what the screen shows at that moment. A zoom that is under way then turns towards the new group from where it is. Two quick taps at one place always open the region that the first one hit. Every level is drawn once, in the background, and then only moved and faded. See `painter.ts` and `stage.ts`. All levels around the open one are kept ready, and the next one inwards is drawn as soon as its region lights up or the fingers move towards it.
- **The mouse wheel** on the map zooms too, and so do two fingers on a trackpad. The map comes to rest when they pause. The page scrolls instead on the way back up to its top, and when all life is already in view.
- **Only the content scrolls.** The page itself stands still, so an iPhone bounces the content at its ends and not the header. On a phone that is the list of species on the page of finds, what stands below the rank bar on the page of tags, and everything below the header on the page of challenges. The map does not scroll. It gets the height that everything around it leaves. On a wide screen the list of finds beside it scrolls by itself, and starts at the top again when another group opens. Only on a very low screen, such as a phone on its side, the page is longer than the screen and scrolls.
- **The colour key** is on the info page, in the section on the map. It is grey, because it holds for all kingdoms.
- **Colour** shows the hierarchy. Each kingdom has colours from nature: animals those of fur, from cream and honey to fox and bark, plants those of leaves and moss, and fungi the wine red, lilac, cream and chestnut of russulas, amethyst deceivers and boletes. Every order has one of the six colours of its kingdom, and orders that touch on the map get different ones where they can. Families and genera only make it a little lighter or darker. Phyla and classes have no colour of their own, because water already divides them. See `tintsOf` in `apps/web/src/world/light.ts`. Colour says nothing about rarity.
- **The map is only as fine as what is unlocked.** Hexagons and relief show only where the genus is unlocked. Every locked group is one flat area in the average colour of its species, however deep it lies in the open group. It is darkened by its rank: a locked phylum most, a genus hardly, a species not at all. The tone of a group therefore stays the same while zooming, until it is a region of the current level itself. A few finds give large areas with detail along their paths, and more finds make the map finer. See `patchesOf` and `darknessOf` in `apps/web/src/world/light.ts`.
- **What a region looks like** depends on the open group. An unlocked branch of it is in daylight, and a find is white. A locked branch of the open group also gets soft dots, like spores, and it is darker and paler than any unlocked land of its kingdom. Its lock is see-through. What is locked steps back, so that what the player has stands out. Dark yellow leans towards orange, because it would look olive. An unlocked class is in daylight as a whole, and its locked orders get their dots after zooming in. Everything outside the open group is one faint colour, without borders, coast or finds.
- **Small groups** are too small to tap from afar. The row of buttons below the map opens every unlocked branch, however small, and counts the locked ones. A button under the mouse lights its branch up on the map, and so does one on which a finger rests. Swiping the row lights nothing up. In a genus the species that were found come first, then the others by name.
- A find is never larger than its hexagon, at any level. As soon as families are the regions on the map, found species show their picture. Where a hexagon is too small for that, as in large orders on a phone, and everywhere higher up, finds are white. From afar a hexagon is only two or three pixels wide, so there the white fills all of it. A picture does not change what hovering or a click does: both mean the region of the current level.
- **Only the branches of the open group react** to the pointer, locked or unlocked. A mouse click anywhere else on the map zooms out one level, as the back button does.
- **The path** from the kingdom to the current group stands in small grey print below the rank bar. The name of the group always shows in full. On a phone it gets the whole width, and the number of species stands below it. A name of two lines takes the height of the second one from the map.
- **The way back:** the logo leads to the map of all life. On a phone or tablet, pressing World again while the map is open goes out one level, and pressing Finds again scrolls to the top of the list.
- **The bar at the bottom** of a phone or tablet shows each page as an icon with its name below it, both centred. The page that is open has a light hexagon behind its icon. The number of new finds stands at the corner of the leaf. See `apps/web/src/ui/TabIcon.tsx`.
- **The rank bar** shows the icons of the groups on that path, with the border of their rank as on the cards. The current one has the colour of its kingdom, and those before it are almost black. The ranks ahead are empty hexagons. The species and the line to it are dashed, because the map never opens a species: it has a card. See `apps/web/src/ui/RankBar.tsx`.
- **Hovering** must stay cheap. The lit region is one outline (`outline.ts`) instead of thousands of hexagons, and moving the pointer renders only the signpost.
- **Species pictures** are the default photos of iNaturalist, cut to a hexagon. Towards the border they go over into the colour that the species has on the map, and a smooth metal frame around that shows the rarity. See `apps/web/src/hex/portrait.ts` and `frame.ts`. Where the licence of the default photo forbids changes, the picture comes from the freely licensed photo in `CE-photos.json`.
- **Only found species have a picture.** On the map all others are dotted hexagons, with their name if their genus is unlocked.
- **The card of a species** has the frame of its rarity around it. It shows whole photos: the default one of iNaturalist first, then those of the player's observations. Their edges fade into the colour of the species on the map, except where the licence forbids changes. Each one names its author and licence. A tap opens a photo on the whole screen, see `apps/web/src/game/FullPhoto.tsx`. Two fingers or two quick taps enlarge it there, up to 5 times. A whole photo that is swiped away in any direction shrinks back into the card. Sound recordings can be played in the list of the player's observations, one at a time. They stay on the servers of iNaturalist and load only when played. A few old ones lie on SoundCloud and have no address, so only the link to the observation leads to them.
- **Links to iNaturalist** are plain `https` links, so a phone opens its app where the app accepts the address. The iPhone app accepts only pages of observations ([its list](https://www.inaturalist.org/apple-app-site-association)). Pages of species, groups, photos and people open in the browser.
- **The info text of a group** is on a card. The button with an i beside the name above the map opens the card of the group that fills it. The card says what the group is, what its rank means, and how many of its species are found. The branch on every card leads to the cards of the groups above. A group without a text of its own shows the one of the closest group above it. Locked groups have no info text. See `apps/web/src/game/GroupCard.tsx`.
- **The card on all life** opens the same way from the whole map. It explains the kingdoms, leads to the three in play and names those that are left out. See `apps/web/src/game/LifeCard.tsx`.
- **It feels like an app, not like a page.** What is pressed gives way and springs back, in place of the grey rectangle that phones draw over a tapped link or button. Panels slide in and out, and the page behind them stays still. Effects of hovering are only for a mouse, and the frame around the focus only for the keyboard. Only names and info texts can be selected, and no button or picture. See "Touch" in `apps/web/src/game/game.css`.
- **The info page** opens from the i at the top right. It introduces the game and has a section each on the login that nobody needs, the map with its colour key, the borders of the levels from kingdom to species, the choice of species, the rarity, where the tags come from, the sources, and privacy with the link to GitHub. The numbers on the choice of species belong to one export, so check them after a new run of the pipeline. See `apps/web/src/game/Info.tsx`.
- **The status bar of the iPhone** has the plain colour of the page. Without the strip in `apps/web/index.html`, iOS 26 and later blur the top of the page there. On an iPad the strip is visible and 11 pixels tall, because an invisible one did not stop the blur.
- **A tap on the status bar** of an iPhone scrolls the open page or card back to its top. An iPhone does that only for the page itself, which stands still here, so the page is one pixel taller than the screen and watches for that pixel. See `apps/web/src/ui/statusBar.ts`.
- **From a card to the map:** the button on the card of a group opens the group. On the card of a species it opens the closest group that offers a choice, and lights up the branch with the species, as if a finger had selected it. A single hexagon that is small on the screen also gets a ring. See `showOnMap` in `apps/web/src/game/Game.tsx`.
- **Icons** on the map are made of hexagons too. The kingdoms, phyla, classes and the 100 orders with the most species have woodcuts in ink, paper and the colour of their kingdom, and a locked region has a woodcut of a padlock. Smaller orders, families and genera show the icon of the closest group above them. Every unlocked region shows its icon, even where there is no room for its name. The icon stands in the middle of the region, and the name hangs below it. See `apps/web/icons/woodcut.mjs`. The border of an icon tells the rank, on the cards, on the map and on the buttons below it, see `apps/web/src/hex/rankFrame.ts`. Locks on the map have none, and neither have icons too small to show it. All icons are the same fine print, whatever their size. In small ones the rim is a little wider, so that the marks can be told apart.

### The shape of the world

`apps/web/src/world/plan.ts` grows the continents. It takes about a second, so the result is stored in `apps/web/public/data/CE-world.json`. `SEED` in that file gives another map by the same rules, `SIDE` puts the plants on the left or on the right, and `OCEAN` is the width of the water between the kingdoms. Run this after a change to the species data or to the shape, or a test fails:

```sh
npm run world -w @umwelt/web
```

## Tags

- Each species has one **role**, one or two **habitats** and any number of **badges**. The role says how it makes its living, the habitat where to look for it, and a badge marks something special, such as venom.
- **On cards** the tags stand below the name. The card of a species that was not found yet shows them as clues.
- **On the map** a small legend lies on the lower edge, apart from the branches below. Its button opens three rows of tags above it, one for each layer, and they stay open so that one tag after another can be tried. The button closes them again, and so does a tap on the map, which then does nothing else. The map can still be dragged and zoomed while they are open. Beside the button stands the chosen tag with how many are found, whether the rows are open or not. The open group with its names keeps off that edge, so that the closed legend covers nothing of it. The open rows cover the lower part of the map. A chosen tag lights its species up on a darker map: found ones bright, the others in the colour of the layer. The borders between the branches of the open group stay on top of the lights.
- **Not every tag can be chosen.** A tag without a single find is grey and has a padlock. A tag that no species of the open group has is grey too, but without the padlock. A tap on either says why. A tag that was chosen before stays on in such a group.
- **The page of tags** shows how far the player got with each in the open group, with the same rank bar and name above it as the finds. A tag opens its explanation, the finds, and the species still to find, all for that group. Where the tags come from is on the info page.
- **What is not known has no tag.** The card says "not known yet", and the species stays dark on the map. Where a tag is typical for a group, or worked out from records, the card says so. See the [pipeline](../pipeline/README.md#tags).
- A missing badge never means that a species is safe to eat or to touch. The page of the badge says so.

## Challenges

- **A challenge holds everywhere or in one place, but never for a date.** Finds from any day count if they were made where it holds. The first one is in the Vienna Forest: 8 of 12 goals, chosen so that they can be met on one day in winter.
- **The page has three parts:** the challenges that hold everywhere, the local ones with their map, and the private ones. Above the first part, all badges show at a glance, with the challenge that is closest to its next level.
- **Players make their own challenges** out of species, groups and tags. A private one is only on the device and in its link, and marked as such. It names the username of its maker and the day. The card then says “Yours”, or has a button that adds the maker to the friends. Whoever changes a copy is the maker of that one. Nobody checks the name, so a link could carry a false one. Whoever gets the link sees it first and then decides to keep it. See [challenges.md](challenges.md) for the format.
- **The form for a challenge finds every species on the map,** each with its photo, whether the player has found it or not. The name of a group or a tag also brings all species that belong to it. A tap on a species, a group or a tag opens its card, and the button beside it adds it as a goal at once. This card belongs to the form: it adds or removes the goal, and shows no observations of the player. The groups and tags on it lead to cards of the same kind, and closing one leads back to the one before.
- **Private challenges are removed as on the home screen of an iPhone.** Holding one lets all of them wiggle, and each gets a button with a minus. It asks before the challenge goes. A tap beside them, Escape or the button above them ends it. See `apps/web/src/challenges/removing.tsx`. The card of a private challenge has a button for it as well.
- **The local challenges are on a map of Central Europe.** It can be moved and zoomed freely, and never snaps to a country or a state. Their borders and names are only there to find the way. The list below the map holds the challenges whose area is in view. On a wide screen this map takes the place of the species map.
- **A challenge has one badge, in the middle of its own area,** also if that crosses a border. Badges that would cover each other merge into a number, which comes apart while the map gets closer. So no challenge has to belong to a state. Challenges with the same area stand side by side in it. The list names every state that holds at least a twentieth of the area. A challenge may also hold in whole regions instead of an area of its own.
- **A challenge opens as a card,** like a species. At its top is the land where it holds, with its badge. The frame is a dull green until the first level is done, and then bright green. Metals stay with rarity. The card of a species that was opened from it lies on top, and closing that leads back. New finds celebrate once the card is closed.
- **A tap on a number** zooms until it comes apart. A tap on a badge opens the card of the challenge. From there a button leads to its area on the map. The back button then returns to all of Central Europe. While all of it shows, one finger scrolls the page, and two fingers zoom.
- **The player's own place** shows as a dot after a press on the button on the map, which also opens the area around it. If the location was allowed before, the dot is there at once, but the map stays as it is. A typed place opens its area too.
- **Each challenge has a badge:** a drawing in a circle, from the set of the game. It is gray until the first level is done. Then it gets its colours and a tick. Dots on it count the levels. On the way to the next level the edge fills, yellow for finds that wait and green for confirmed ones. Gold, silver and bronze are not used, because they stand for rarity. How far a player is follows from the finds and is stored nowhere.
- **The location stays on the device.** It is rounded to about a kilometre and compared with the borders of the challenges there. Typed names go to the place search of iNaturalist, unless a challenge lists them itself, because that search does not know most villages.
- **A goal is a species, a whole group, such as any oak, or a tag,** such as nocturnal. A find shows as soon as it is on iNaturalist with a suggested species, because a challenge can be done in a day. The tick, and the challenge itself, need finds that the community has confirmed. The confirmed finds are on the device. Those that wait are read from iNaturalist whenever the page opens.
- **Every goal shows a photo, or the picture of its tag,** also before it is found, so that the player knows what to look for. A tap opens the photo on the whole screen, as on the card of a species.
- **A goal shows all finds of the player that count for it,** by species and the last uploaded first, each with its own photo, date and level. A tap on a find opens the observation on iNaturalist, and a tap on the name of the species its card. The card also opens while a find still waits for a confirmation. It then says that the species is not on the map yet.
- **A find needs a species.** One that has only the name of a group on iNaturalist, such as a genus, neither shows nor counts until the player or someone else suggests a species. While the suggestions disagree, iNaturalist gives the observation only the group they have in common. The find then stands under the player's own suggestion, or else the latest one, and waits. See `suggestedSpecies` in `apps/web/src/challenges/challenges.ts`.
- **A goal that is a group lists its species,** each with a photo and the level of the player's find. They are those on the map, the ones recorded most in the regions of the challenge first. Rarer species of the group count without being listed.

`apps/web/src/challenges/files` holds the public challenges, one file each. `format.ts` checks files and links, `shelf.ts` keeps the private ones, and `challenges.ts` works out the progress. `Detail.tsx` is the card of a challenge, `Stage.tsx` the land at its top, and `Builder.tsx` the form for a new one, with its search in `GoalSearch.tsx` and `search.ts` and its cards in `GoalCard.tsx`. The land has its real borders, in `land.json` beside it (`pipeline/land.py`). It has no hexagons, because those stand for species on the other map. `land.ts` works out where each challenge lies, `clusters.ts` merges badges into numbers, and `names.ts` finds room for names. `ChallengeMap.tsx` is the map. It reads fingers and the wheel with the code of the species map (`apps/web/src/world/hands.ts`), but `roam.ts` moves it, because it has no levels.

## Rarity

Rarity is worked out separately for animals, plants and fungi, in Central Europe and in each country and state. See `packages/game-core/src/rarity.ts`.

- A species with the share p of its kingdom's records in an area has the surprise I = −log₂ p, in bits.
- The reference is the average surprise of a record, which is the entropy H = Σ p · I. It rests on all records, so neither one very common species nor many very rare ones move it much. If every species were split in two, I and H would both grow by 1 bit, and nothing would change.
- The tier follows from I − H. A tier is 2 bits wide (`BITS_PER_TIER`), so each one is 4 times rarer than the one before.

| Tier | I − H in bits | Compared with the average | Frame |
| --- | --- | --- | --- |
| Common | up to 0 | as often or more often | bronze |
| Uncommon | 0 to 2 | up to 4 times rarer | silver |
| Rare | 2 to 4 | 4 to 16 times rarer | gold |
| Epic | 4 to 6 | 16 to 64 times rarer | diamond |
| Legendary | above 6 | over 64 times rarer | cosmic: a night sky with stars |

The pictures in the list of finds have a frame for the tier in Central Europe, which is the main one. So has every species on the map once a genus is open, whether it was found or only its name is known. See `apps/web/src/hex/frame.ts`. The metals differ in lightness as well as in colour, and the name of the tier is in the tooltip, for screen readers and on the card of the species. The info page explains the tiers and frames. On the card of a species, each place has one dot in the metal of its tier there.

So a tier does not hold a fixed number of species, and it can be empty: no fungus is legendary in Central Europe, because the minimum of 35 records ends the list before. The rarest species of the region, such as lost migrants, are not on the map at all.

Every species has two tiers: one for Central Europe and one for the region of the find. The two often differ. A species card always shows the first one. It adds the rarity in every country and state where the player's own observations of the species were made, each once, those with the most observations first. A species is **typical** of a region when it makes up at least twice as much of its kingdom's records there as in all of Central Europe, with at least 20 records. White-tailed eagles in Mecklenburg-Vorpommern are an example.

The result measures how rarely a species is reported, not how rare it is in nature. That is intended. Species that few people can tell apart, such as many flies and mosses, therefore come out rarer than birds and trees.

In a region with few records, such as Zasavska with 640, the tiers are rough. An area uses only its own records and does not lean on Central Europe. Where a kingdom has few records, even a single one is not surprising enough for the highest tiers. Liechtenstein, for example, has no epic or legendary species.

## Fair play

- Reward confirmed observations and variety.
- Never show locations of sensitive species, and never pay extra for threatened species or nests.
- Point players to areas, not to exact spots.

## Languages

The whole app is in English and German. It starts in the language of the browser, and the button at the top right switches and remembers the choice.

- Texts are in `apps/web/src/text/`, one file per language. The German file has the type of the English one, so a missing text does not compile. The game rules in `packages/game-core` hold no texts.
- Info texts on groups come from Wikipedia in each language, see `pipeline/README.md`. The explanations of the ranks are our own.
- Names of species and groups come from iNaturalist and are never translated by us. Where the chosen language has no name, the scientific one is shown.
