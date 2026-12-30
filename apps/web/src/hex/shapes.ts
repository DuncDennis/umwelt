import { CORNERS } from "./grid";
import { ROUND, rounded } from "./round";

/** A distance that is part pixels, part share of the box. */
type Length = readonly [px: number, share: number];
type Spot = readonly [x: Length, y: Length];

const css = ([px, share]: Length) => {
  const [a, b] = [Math.round(px * 100) / 100, Math.round(share * 10000) / 100];
  return a === 0 ? `${b}%` : b === 0 ? `${a}px` : `calc(${b}% ${a < 0 ? "-" : "+"} ${Math.abs(a)}px)`;
};
const between = (a: Spot, b: Spot, share: number): Spot =>
  [0, 1].map((axis) => [0, 1].map((part) => a[axis as 0]![part as 0]! * (1 - share) + b[axis as 0]![part as 0]! * share)) as unknown as Spot;

/** Rounds a corner between two points on its sides. */
function bend(from: Spot, corner: Spot, to: Spot, steps = 5): Spot[] {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const at = i / steps;
    return between(between(from, corner, at), between(corner, to, at), at);
  });
}
const polygon = (spots: readonly Spot[]) => `polygon(${spots.map(([x, y]) => `${css(x)} ${css(y)}`).join(",")})`;

/** Mirrors the upper left quarter of an outline, which goes clockwise, to the whole of it. */
function mirrored(quarter: readonly Spot[]): Spot[] {
  const flip = ([px, share]: Length): Length => [-px, 1 - share];
  const top = [...quarter, ...quarter.toReversed().map(([x, y]): Spot => [flip(x), y])];
  return [...top, ...top.toReversed().map(([x, y]): Spot => [x, flip(y)])];
}

/** A button with six sides: its short ends are points that reach `cut` pixels inwards. */
function long(cut: number): string {
  const share = ROUND / 2;
  const [tip, top]: [Spot, Spot] = [[[0, 0], [0, 0.5]], [[cut, 0], [0, 0]]];
  // The tip is bent between its two sides, so half of the bend belongs to the upper left quarter.
  const lower = between(tip, [[cut, 0], [0, 1]], share);
  const nose = bend(lower, tip, between(tip, top, share)).slice(3);
  const shoulder = bend(between(top, tip, share), top, [[cut + 2 * cut * share, 0], [0, 0]]);
  return polygon(mirrored([...nose, ...shoulder]));
}

/** The two corners of a cut corner at the upper left, each bent along `soft` pixels. */
function cutCorner(x: number, y: number, soft: number): Spot[] {
  const slope = Math.hypot(x, y);
  const [left, top]: [Spot, Spot] = [[[0, 0], [y, 0]], [[x, 0], [0, 0]]];
  const share = Math.min(0.5, soft / slope);
  return [
    ...bend([[0, 0], [y + soft, 0]], left, between(left, top, share)),
    ...bend(between(left, top, 1 - share), top, [[x + soft, 0], [0, 0]]),
  ];
}

/** The cut corners of a panel are bent along so many pixels. */
export const SOFT = 6;

/** The outlines for the style sheet, all with the same round corners as the hexagons. */
function shapes(): Record<string, string> {
  const box = (corners: readonly (readonly [number, number])[], wide: number, high: number) =>
    polygon(rounded(corners).map(([x, y]): Spot => [[0, 0.5 + x / wide], [0, 0.5 + y / high]]));
  const flat = [0, 1, 2, 3, 4, 5].map((i) => [Math.cos((Math.PI / 3) * i), Math.sin((Math.PI / 3) * i)] as const);
  const soft = SOFT;
  const sheet = cutCorner(26, 15, soft);
  const mirror = (spots: readonly Spot[]) => spots.toReversed().map(([[px, share], y]): Spot => [[-px, 1 - share], y]);
  return {
    "--hexagon": box(CORNERS, Math.sqrt(3), 2),
    /** A hexagon that lies on a side, in a square. */
    "--hexagon-flat": box(flat, 2, 2),
    ...Object.fromEntries([3, 6, 7, 9, 12, 14].map((cut) => [`--long-${cut}`, long(cut)])),
    "--sheet-cut": polygon([...sheet, ...mirror(sheet), [[0, 1], [0, 1]], [[0, 0], [0, 1]]]),
    "--panel-cut": polygon(mirrored(sheet)),
    "--card-cut": polygon(mirrored(cutCorner(20, 11.5, soft * 0.8))),
  };
}

/** Makes the outlines known to the style sheet, such as `clip-path: var(--hexagon)`. */
export function putShapes() {
  for (const [name, shape] of Object.entries(shapes())) document.documentElement.style.setProperty(name, shape);
}
