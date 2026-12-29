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

/** Whether the first view shows all that the second one does, on a map with this height for a width of 1. */
export function covers(outer: Camera, inner: Camera, height: number): boolean {
  const spare = outer.reach - inner.reach + 1e-6;
  return Math.abs(outer.x - inner.x) <= spare && Math.abs(outer.y - inner.y) <= spare * height;
}

/** The closest view that shows all that both of these do. */
export function around(a: Camera, b: Camera, height: number): Camera {
  const side = (axis: "x" | "y", size: number) => {
    const low = Math.min(a[axis] - a.reach * size, b[axis] - b.reach * size);
    const high = Math.max(a[axis] + a.reach * size, b[axis] + b.reach * size);
    return { middle: (low + high) / 2, half: (high - low) / 2 };
  };
  const [x, y] = [side("x", 1), side("y", height)];
  return { x: x.middle, y: y.middle, reach: Math.max(x.half, y.half / height) };
}

/** The cell closest to the middle of an area. That is the area itself, or one around it. */
export function middleOf(members: readonly number[], area = members): number {
  let [x, y] = [0, 0];
  for (const cell of area) {
    x += X[cell]! / area.length;
    y += Y[cell]! / area.length;
  }
  const off = (cell: number) => (X[cell]! - x) ** 2 + (Y[cell]! - y) ** 2;
  return members.reduce((best, cell) => (off(cell) < off(best) ? cell : best), members[0]!);
}

/** The same middle with this many times the reach. */
export function widen({ x, y, reach }: Camera, factor: number): Camera {
  return { x, y, reach: reach * factor };
}

/** The view closest to `camera` that lies inside `outer`, on a map with this height for a width of 1. */
export function keepInside(camera: Camera, outer: Camera, height: number): Camera {
  const reach = Math.min(camera.reach, outer.reach);
  const spare = outer.reach - reach;
  const hold = (at: number, middle: number, most: number) => Math.min(middle + most, Math.max(middle - most, at));
  return { x: hold(camera.x, outer.x, spare), y: hold(camera.y, outer.y, spare * height), reach };
}

/** How far a view is from another one: sideways in reaches of that one, and the logarithm of how much more it shows. */
export interface Drift {
  x: number;
  y: number;
  zoom: number;
}

export function driftOf(seen: Camera, from: Camera): Drift {
  return { x: (seen.x - from.x) / from.reach, y: (seen.y - from.y) / from.reach, zoom: Math.log(seen.reach / from.reach) };
}

export function drifted(from: Camera, { x, y, zoom }: Drift): Camera {
  return { x: from.x + x * from.reach, y: from.y + y * from.reach, reach: from.reach * Math.exp(zoom) };
}

/** How long the way between two views is, in zoom levels of a factor e. A way to the side counts by how many views it crosses. */
export function distance(a: Camera, b: Camera): number {
  const reach = Math.max(a.reach, b.reach);
  return Math.max(Math.abs(Math.log(a.reach / b.reach)), Math.hypot(a.x - b.x, a.y - b.y) / reach);
}
