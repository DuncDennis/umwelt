# 27. Kingdoms as in the logo, in colours from nature

Date: 2026-12-29

## Decided

- The map keeps its islands in water. Geometrical layouts, a black background and none at all were tried and not taken.
- Every kingdom is a continent of its own, placed as in the logo: animals above, plants on the left, fungi on the right. Before, animals and fungi shared one, because they are each other's closest relatives, and the map was found confusing. Inside a kingdom nothing changes: land is still divided along the tree of evolution.
- The coasts keep their style. Out of six maps by the same rules, the one with the seed 4000 was chosen.
- Animals, plants and fungi have colours from nature: fur, leaves, and the caps of russulas.

## Starting point, open to change

- `SIDE` in `apps/web/src/world/plan.ts` swaps plants and fungi. Run `npm run world -w @umwelt/web` afterwards.
- Six colours for the orders of each kingdom, see `COUNTRIES` in `apps/web/src/world/light.ts`.
- Locked land differs less in lightness than before. The new colours reach from pale to dark, and locked land still has to be darker than any unlocked land of its kingdom.
