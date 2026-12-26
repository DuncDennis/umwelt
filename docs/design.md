# Game design

## Core loop

1. **Connect.** The player signs in with iNaturalist.
2. **Fill the index.** Past observations unlock species. Proposed: they give no XP, so everyone starts at level 1.
3. **Observe.** The player posts a new observation in iNaturalist.
4. **Catch.** The species appears as unconfirmed. XP is paid once the iNaturalist community confirms it.
5. **Learn.** The card teaches one feature to recognise the species by, its place in the taxonomy, and a similar species.

## Rarity

Raw counts show where people look, not how common a species is. Umwelt compares a species with its own group in the same area and month, and leans on the wider region where there are few records. See `packages/game-core/src/rarity.ts`.

The result measures how rarely a species is reported, not how rare it is in nature.

## Fair play

- Reward confirmed observations and variety. Repeats earn little.
- Never show locations of sensitive species, and never pay extra for threatened species or nests.
- Point players to areas, not to exact spots.
