# 25. Photos in the icons of species, in smooth metal frames

Date: 2026-12-29

## Decided

- The icon of a species shows its real photo. This replaces the photo made of hexagonal pixels from decision 6.
- The frame for the rarity is on the outside. Inside it, the colour that the species has on the map goes over smoothly into the photo. It reaches in only a little.
- The frames are smooth metal instead of small hexagons: bronze, silver, gold, diamond and a night sky with stars, as in decision 12.
- Both hold for the finds, the cards, new finds, the map, and the buttons of found species below the map.

## Starting point, open to change

- How far the colour reaches is `GLOW` in `apps/web/src/hex/portrait.ts`.
- A new find starts under a mist in shades around the colour, which dissolves and leaves the photo. Its frame shows from the start.
- An icon loads the smallest of three sizes of the photo that is sharp enough. In the list of finds that is about 40 KB for a photo instead of 9 KB.
- Photos whose licence forbids changes are still not used for icons, because cutting and recolouring is a change.
