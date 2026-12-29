# 17. Zooming snaps from level to level

Date: 2026-12-29

## Decided

- Two fingers and the mouse wheel zoom the map. It snaps to the next level instead of stopping anywhere, and bounces a little.

## Starting point, open to change

- One pinch, one swipe on a trackpad or one notch of a wheel is one level. A free zoom through several levels in one pinch would need a drawing of each level on the way.
- A pinch goes to the region between the fingers. If a small one that opens is close to them, that one goes first.
- The strength of the bounce is `DAMPING` in `apps/web/src/world/spring.ts`, and `BOUNCE` in `motion.ts` is its limit. How far the fingers have to move is `SNAP` in `hands.ts`.
