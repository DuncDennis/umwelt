import type { Layout } from "./layout";

/** The part of the map that fills the eye: a circle around x, y. */
export interface Camera {
  x: number;
  y: number;
  reach: number;
}

/** Closest view. Smaller groups are shown with their neighbours around them. */
const CLOSEST = 4.4;
const MARGIN = 1.05;

/** A view that holds all these cells. */
export function frame({ cells }: Layout, members: readonly number[]): Camera {
  let [left, right, top, bottom] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const i of members) {
    const { x, y } = cells[i]!;
    [left, right, top, bottom] = [Math.min(left, x), Math.max(right, x), Math.min(top, y), Math.max(bottom, y)];
  }
  const [x, y] = [(left + right) / 2, (top + bottom) / 2];
  const far = Math.max(...members.map((i) => Math.hypot(cells[i]!.x - x, cells[i]!.y - y)));
  return { x, y, reach: Math.max(CLOSEST, (far + 1) * MARGIN) };
}

/** A view on the way between two others. The point that both have in common stays in place. */
export function between(from: Camera, to: Camera, t: number): Camera {
  const reach = from.reach * (to.reach / from.reach) ** t;
  const share = Math.abs(to.reach - from.reach) < 1e-6 ? t : (reach - from.reach) / (to.reach - from.reach);
  return { x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share, reach };
}

/** The cell closest to the middle of an area. */
export function middleOf({ cells }: Layout, members: readonly number[]): number {
  let [x, y] = [0, 0];
  for (const i of members) {
    x += cells[i]!.x / members.length;
    y += cells[i]!.y / members.length;
  }
  const off = (i: number) => (cells[i]!.x - x) ** 2 + (cells[i]!.y - y) ** 2;
  return members.reduce((best, i) => (off(i) < off(best) ? i : best), members[0]!);
}
