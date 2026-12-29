import { expect, test } from "vitest";
import { outlineOf } from "./CardFrame";

test("the frame of a card is equally wide on all sides, also at the cut corners", () => {
  const [outer, inner] = [outlineOf(390, 700, 0), outlineOf(390, 700, 8)];
  outer.forEach(([x, y], i) => {
    const [toX, toY] = outer[(i + 1) % outer.length]!;
    const [inX, inY] = inner[i]!;
    const [dx, dy] = [toX - x, toY - y];
    expect(((inY - y) * dx - (inX - x) * dy) / Math.hypot(dx, dy)).toBeCloseTo(8);
  });
});
