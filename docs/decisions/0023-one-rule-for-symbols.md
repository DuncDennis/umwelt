# 23. One rule for the place and size of symbols

Date: 2026-12-29

## Decided

- A symbol stands at the centre of mass of its region. If that is not on the region, it moves back onto it.
- Its size depends on the size of the region. The hexagon below it always shows, even if the region is a single one.

## Starting point, open to change

- Only the largest piece of land counts. The centre of mass of several islands can lie in the sea between them.
- The symbol moves to the closest land where all of it fits, not to the closest land. On a narrow bridge it would cover the sea or the neighbours.
- In a region with fewer than seven hexagons, or one that is small on the screen, the symbol keeps off the pictures of finds. In larger ones the middle counts more.
- The numbers are in `symbolWidth` in `apps/web/src/world/labels.ts`.
