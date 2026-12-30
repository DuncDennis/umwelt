# 24. Borders of the ranks on the map, and fainter locks

Date: 2026-12-29

## Decided

- The icons of groups on the map and on the buttons below it have the border of their rank from decision 18.
- Locks on the map have no such border.
- Locks and locked regions are fainter, so that what the player has stands out.
- Finds stay white from afar, even once a whole group is found. The borders between the regions of the open group lie on top of them, and those of smaller groups below them (30 December 2026).

## Starting point, open to change

- An icon narrower than 18 pixels has no border, because it would only be a blur. That is `BORDER_FROM` in `apps/web/src/world/Names.tsx`.
- Only the locked branches of the open group got darker and paler. Locked groups deeper inside an unlocked branch look as before, because the branch itself is unlocked. See `shade` and `darknessOf` in `apps/web/src/world/light.ts`.
