import { X, Y } from "./grid";

/** The part of the world that fills the map: a rectangle around x, y, `reach` wide to each side. */
export interface Camera {
  x: number;
  y: number;
  reach: number;
}

/** Closest view. Smaller groups are shown with their neighbours around them. */
const CLOSEST = 4.6;
const MARGIN = 1.07;

/** A view that holds all these cells on a map with this height for a width of 1. */
export function frame(members: Iterable<number>, height: number): Camera {
  let [left, right, top, bottom] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const cell of members) {
    const [x, y] = [X[cell]!, Y[cell]!];
    [left, right, top, bottom] = [Math.min(left, x), Math.max(right, x), Math.min(top, y), Math.max(bottom, y)];
  }
  const half = Math.max((right - left) / 2 + 1, ((bottom - top) / 2 + 1) / height);
  return { x: (left + right) / 2, y: (top + bottom) / 2, reach: Math.max(CLOSEST, half * MARGIN) };
}

/** A view on the way between two others. The point that both have in common stays in place. */
export function between(from: Camera, to: Camera, t: number): Camera {
  const reach = from.reach * (to.reach / from.reach) ** t;
  const share = Math.abs(to.reach - from.reach) < 1e-6 ? t : (reach - from.reach) / (to.reach - from.reach);
  return { x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share, reach };
}

/** The cell closest to the middle of an area. */
export function middleOf(members: readonly number[]): number {
  let [x, y] = [0, 0];
  for (const cell of members) {
    x += X[cell]! / members.length;
    y += Y[cell]! / members.length;
  }
  const off = (cell: number) => (X[cell]! - x) ** 2 + (Y[cell]! - y) ** 2;
  return members.reduce((best, cell) => (off(cell) < off(best) ? cell : best), members[0]!);
}
