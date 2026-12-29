import { TIERS } from "@umwelt/game-core";
import { expect, test } from "vitest";
import { labOf, lch, type Rgb } from "./color";
import { cornerAt, insideFrame, metalInk } from "./frame";
import { clearAt, photoSizeFor } from "./portrait";

test("a portrait is clear in the middle and has only the colour of its group at the border", () => {
  for (const flat of [true, false]) {
    expect(clearAt(0, 0, flat)).toBe(1);
    expect(clearAt(0.5, 0.3, flat)).toBe(1);
    for (let i = 0; i < 6; i++) {
      const [[ax, ay], [bx, by]] = [cornerAt(1, i, flat), cornerAt(1, i + 1, flat)];
      expect(clearAt(ax, ay, flat)).toBe(0);
      expect(clearAt((ax + bx) / 2, (ay + by) / 2, flat)).toBeCloseTo(0);
      // Halfway to the middle nothing of the colour is left.
      expect(clearAt((ax + bx) / 4, (ay + by) / 4, flat)).toBe(1);
    }
  }
});

test("an icon loads no larger photo than it needs", () => {
  expect([54, 100, 180, 280, 660].map(photoSizeFor)).toEqual(["square", "square", "small", "small", "medium"]);
});

test("small frames are thicker, and every frame leaves most of the room to the photo", () => {
  const sizes = [10, 20, 30, 56, 145].map(insideFrame);
  expect(sizes).toEqual([...sizes].sort((a, b) => a - b));
  expect(sizes[0]).toBeGreaterThan(0.8);
});

test("the metals from bronze to diamond get lighter, and the night sky is darkest", () => {
  const light = TIERS.map((tier) => labOf(metalInk(tier, 0).match(/\d+/g)!.map(Number) as unknown as Rgb)[0]);
  expect(light.slice(0, 4)).toEqual([...light.slice(0, 4)].sort((a, b) => a - b));
  expect(light[4]).toBeLessThan(light[0]!);
});

test("a colour stays the same on its way through OKLab", () => {
  const [light, a, b] = labOf([255, 197, 58]);
  expect(lch(light, Math.hypot(a, b), (Math.atan2(b, a) * 180) / Math.PI)).toBe("rgb(255 197 58)");
});
