import { expect, test } from "vitest";
import { labOf } from "./color";
import { mistColours, thicknessAt } from "./mist";

test("the mist covers everything at first and is gone in the end", () => {
  for (const order of [0, 0.3, 0.7, 1]) {
    expect(thicknessAt(order, 0)).toBe(1);
    expect(thicknessAt(order, 1)).toBeCloseTo(0);
  }
});

test("the mist only gets thinner, and in some places before others", () => {
  for (const order of [0, 0.5, 1]) {
    const thick = Array.from({ length: 21 }, (_, i) => thicknessAt(order, i / 20));
    expect(thick).toEqual([...thick].sort((a, b) => b - a));
  }
  expect(thicknessAt(0.1, 0.4)).toBeLessThan(thicknessAt(0.8, 0.4));
});

test("the colours of the mist are neighbours of the one it is for", () => {
  const hueOf = ([, a, b]: readonly number[]) => (Math.atan2(b!, a!) * 180) / Math.PI;
  const ink = [255, 197, 58] as const;
  for (const colour of mistColours("rgb(255 197 58)")) {
    const apart = Math.abs(hueOf(labOf(colour)) - hueOf(labOf(ink)));
    expect(Math.min(apart, 360 - apart)).toBeLessThan(40);
  }
});
