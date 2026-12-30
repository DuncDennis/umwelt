import { expect, test } from "vitest";
import { CORNERS } from "./grid";
import { CORNER, ROUND, rounded } from "./round";

const outline = rounded(CORNERS);

test("a round corner takes the same share of every side and leaves the rest of it straight", () => {
  const reach = outline.map(([x, y]) => Math.hypot(x, y));
  expect(Math.max(...reach)).toBeLessThan(1);
  // The sides stay where they were, so neighbours on the map still share a gap of even width.
  const side = Math.max(...outline.map(([x]) => x));
  expect(side).toBeCloseTo(Math.sqrt(3) / 2);
  const straight = outline.filter(([x]) => Math.abs(x - side) < 1e-9).map(([, y]) => y);
  expect(Math.max(...straight) - Math.min(...straight)).toBeCloseTo(1 - ROUND);
});

test("the tip of a round corner is where the marks of the icons expect it", () => {
  const top = Math.max(...outline.map(([, y]) => y));
  expect(top).toBeCloseTo(CORNER);
});
