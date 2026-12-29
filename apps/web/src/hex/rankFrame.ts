/** What marks a rank on the border of an icon: points on the corners, more of them on the sides, and lines that join them. */
export interface RankFrame {
  /** Points for each side, with one of its corners. */
  points: number;
  lines: number;
}

/** From the kingdom to the genus. Each rank adds one thing to the one above it. A species has its picture and needs no mark. */
const FRAMES: readonly RankFrame[] = [
  { points: 0, lines: 0 },
  { points: 1, lines: 0 },
  { points: 1, lines: 1 },
  { points: 1, lines: 2 },
  { points: 2, lines: 2 },
  { points: 3, lines: 2 },
];

export const rankFrame = (rank: number): RankFrame => FRAMES[rank] ?? FRAMES[0]!;

type Point = readonly [x: number, y: number];

/** The corners of a hexagon with a point at the top, clockwise. */
export const cornersOf = (radius: number): Point[] =>
  [0, 1, 2, 3, 4, 5].map((i) => [radius * Math.sin((Math.PI / 3) * i), -radius * Math.cos((Math.PI / 3) * i)]);

/** Points at equal distances along the border of a hexagon. Those on its corners are large. */
export function pointsOn(radius: number, perSide: number): { x: number; y: number; large: boolean }[] {
  const corners = cornersOf(radius);
  return corners.flatMap(([x, y], i) => {
    const [toX, toY] = corners[(i + 1) % 6]!;
    return Array.from({ length: perSide }, (_, k) => ({ x: x + ((toX - x) * k) / perSide, y: y + ((toY - y) * k) / perSide, large: k === 0 }));
  });
}
