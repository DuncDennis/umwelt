# Game design

## Core loop

1. **Connect.** The player signs in with iNaturalist.
2. **Fill the index.** Past observations unlock species. Proposed: they give no XP, so everyone starts at level 1.
3. **Observe.** The player posts a new observation in iNaturalist.
4. **Catch.** The species appears as unconfirmed. XP is paid once the iNaturalist community confirms it.
5. **Learn.** The card teaches one feature to recognise the species by, its place in the taxonomy, and a similar species.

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

The result measures how rarely a species is reported, not how rare it is in nature.

## Fair play

- Reward confirmed observations and variety. Repeats earn little.
- Never show locations of sensitive species, and never pay extra for threatened species or nests.
- Point players to areas, not to exact spots.

## Exploring the tree

The first screen that works without an account. The player picks a region and climbs a tree by tapping its branches.

- Every leaf is a species, or a fixed number of species where there are too many to draw. Its shape and colour show the tier.
- Common leaves sit near the picture in the middle of a branch and rare ones at its edge.
- Ranks with only one branch are skipped, so every tap offers a choice.
- A state's tiers come from that state's records, so the same species can be common in one and epic in another.
