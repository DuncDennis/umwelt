import { expect, test } from "vitest";
import { clearOf, leaves, lieOf, placeOf } from "./useDeck";

const WIDTH = 350;
const HEIGHT = 600;
const lowerEdge = (place: number) => {
  const { y, scale } = lieOf(place, HEIGHT);
  return y + (HEIGHT / 2) * scale - HEIGHT / 2;
};

test("after the last card comes the first", () => {
  expect([0, 1, 2, 3].map((card) => placeOf(card, 0, 4))).toEqual([0, 1, 2, 3]);
  expect([0, 1, 2, 3].map((card) => placeOf(card, 3, 4))).toEqual([1, 2, 3, 0]);
});

test("the top card fills its place, and the lower edges of the next two look out", () => {
  expect(lieOf(0, HEIGHT)).toEqual({ y: 0, scale: 1, shade: 0 });
  expect(lowerEdge(1)).toBeCloseTo(10);
  expect(lowerEdge(2)).toBeCloseTo(18);
  expect(lieOf(7, HEIGHT)).toEqual(lieOf(2, HEIGHT));
});

test("a card leaves in every direction, if it was moved far or thrown", () => {
  const still = { x: 0, y: 0 };
  for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, -0.7]] as const) {
    expect(leaves({ x: 120 * x, y: 120 * y }, still, WIDTH)).toBe(true);
    expect(leaves({ x: 40 * x, y: 40 * y }, still, WIDTH)).toBe(false);
    expect(leaves({ x: 40 * x, y: 40 * y }, { x, y }, WIDTH)).toBe(true);
    expect(leaves({ x: 120 * x, y: 120 * y }, { x: -x, y: -y }, WIDTH)).toBe(false);
  }
});

test("beside the stack, a card no longer lies on it", () => {
  for (const way of [{ x: 1, y: 0 }, { x: 0, y: -3 }, { x: -20, y: 90 }]) {
    const out = clearOf(way, WIDTH, HEIGHT);
    expect(Math.abs(out.x) >= WIDTH * 0.94 - 1e-6 || Math.abs(out.y) >= HEIGHT * 0.94 - 1e-6).toBe(true);
    expect(out.x * way.y).toBeCloseTo(out.y * way.x);
  }
});
