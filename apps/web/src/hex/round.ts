import { CORNERS } from "./grid";

/** How round the corners of every hexagon are: 0 is sharp, and 1 bends each side up to its middle. */
export const ROUND = 0.3;

type Point = readonly [x: number, y: number];

/** The outline of a hexagon with round corners as points, in the order of its `corners`. There are `each` of them on every bend. */
export function rounded(corners: readonly Point[], each = 6): Point[] {
  const reach = ROUND / 2;
  return corners.flatMap(([x, y], i) => {
    const [[ax, ay], [bx, by]] = [corners[(i + corners.length - 1) % corners.length]!, corners[(i + 1) % corners.length]!];
    return bent([x + (ax - x) * reach, y + (ay - y) * reach], [x, y], [x + (bx - x) * reach, y + (by - y) * reach], each);
  });
}

/** Points on the bend of a corner that starts and ends on its two sides. */
export function bent([ax, ay]: Point, [x, y]: Point, [bx, by]: Point, count: number): Point[] {
  return Array.from({ length: count }, (_, k): Point => {
    const at = k / (count - 1);
    const [p, q, r] = [(1 - at) ** 2, 2 * at * (1 - at), at ** 2];
    return [ax * p + x * q + bx * r, ay * p + y * q + by * r];
  });
}

/** How far a corner of the round outline is from the middle, with 1 for the sharp corner. */
export const CORNER = 1 - ROUND / 8;

/** Adds the border of an area on the map to a path. Its sides are 1 long, and `loop` holds x and y of its corners in turn. */
export function traceLoop(path: Path2D, loop: readonly number[]) {
  const count = loop.length / 2;
  const at = (i: number): Point => [loop[((i + count) % count) * 2]!, loop[((i + count) % count) * 2 + 1]!];
  const reach = ROUND / 2;
  for (let i = 0; i < count; i++) {
    const [[ax, ay], [x, y], [bx, by]] = [at(i - 1), at(i), at(i + 1)];
    if (i === 0) path.moveTo(x + (ax - x) * reach, y + (ay - y) * reach);
    else path.lineTo(x + (ax - x) * reach, y + (ay - y) * reach);
    path.quadraticCurveTo(x, y, x + (bx - x) * reach, y + (by - y) * reach);
  }
  path.closePath();
}

/** Points as the attribute of a polygon in an SVG. */
export const pointsOf = (points: readonly Point[]) => points.map((point) => point.map((value) => value.toFixed(2)).join(" ")).join(",");

/** The path of a round hexagon that stands on a corner, for an SVG. */
export const hexagonPath = (x: number, y: number, radius: number) =>
  `M${pointsOf(rounded(CORNERS.map(([dx, dy]) => [x + dx * radius, y + dy * radius] as const))).replaceAll(",", "L")}Z`;
