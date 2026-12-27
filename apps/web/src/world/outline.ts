import { CORNERS } from "../hex/grid";
import { STEPS, X, Y } from "./grid";

/** Corners lie on a lattice of half widths and half heights, so they have exact numbers. */
const cornerOf = (cell: number, i: number) =>
  Math.round((X[cell]! + CORNERS[i]![0]) / (Math.sqrt(3) / 2)) * 4096 + Math.round((Y[cell]! + CORNERS[i]![1]) * 2);

/**
 * The outline of an area as closed loops of corners, x and y in turn. Coasts, islands and lakes are a loop each.
 * One outline is far faster to draw than the thousands of hexagons inside it.
 */
export function outlineOf(area: ReadonlySet<number>): number[][] {
  // Three cells meet at a corner, so an outline passes each corner only once.
  const sides = new Map<number, { to: number; x: number; y: number }>();
  for (const cell of area) {
    for (let i = 0; i < 6; i++) {
      if (area.has(cell + STEPS[i]!)) continue;
      const [dx, dy] = CORNERS[i]!;
      sides.set(cornerOf(cell, i), { to: cornerOf(cell, (i + 1) % 6), x: X[cell]! + dx, y: Y[cell]! + dy });
    }
  }
  const loops: number[][] = [];
  for (const start of sides.keys()) {
    const loop: number[] = [];
    let side = sides.get(start);
    for (let at = start; side; side = sides.get(at)) {
      loop.push(side.x, side.y);
      sides.delete(at);
      at = side.to;
    }
    loops.push(loop);
  }
  return loops;
}
