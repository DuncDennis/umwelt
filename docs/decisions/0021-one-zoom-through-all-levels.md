# 21. One zoom through all levels

Date: 2026-12-29

## Decided

- One pinch goes smoothly through as many levels as the fingers want, in and out, and does not stop at the next one. The map still comes to rest at a level.
- Names and icons grow towards their level and get smaller again beyond it.
- The map can be dragged. Dragged too far out, it goes one level up.

## Starting point, open to change

- A single finger drags the map only when it starts sideways. Up and down it scrolls the page, because the map fills most of a phone.
- However far a drag goes, it leaves one level. How far that takes is `LOOSE` and `LEAVING` in `apps/web/src/world/hands.ts`.
- Between two levels, the fingers move by at least `SHORTEST` and at most `LONGEST` in `track.ts`. A phylum can be nearly as large as its kingdom, and a genus is tiny in its family.
- Each level is one drawing, made in a web worker. The browser only moves and fades it, so a zoom stays smooth on a phone. Browsers without canvases in workers draw on the page itself, and a level may then appear a moment late.
