import { expect, it } from "vitest";
import { spring, yielding } from "./spring";

it("arrives after a small bounce", () => {
  const way = Array.from({ length: 120 }, (_, frame) => spring(1, 0, frame / 60)[0]);
  expect(way[0]).toBe(1);
  expect(Math.min(...way)).toBeLessThan(-0.001);
  expect(Math.min(...way)).toBeGreaterThan(-0.015);
  expect(Math.abs(way.at(-1)!)).toBeLessThan(0.001);
});

it("moves the same with any number of frames", () => {
  let state: [number, number] = [1, 3];
  for (let i = 0; i < 10; i++) state = spring(...state, 0.02);
  const [left, speed] = spring(1, 3, 0.2);
  expect(state[0]).toBeCloseTo(left);
  expect(state[1]).toBeCloseTo(speed);
});

it("gives way to a pull, but only so far", () => {
  expect(yielding(0.01, 1)).toBeCloseTo(0.01);
  expect(yielding(50, 0.1)).toBeCloseTo(0.1);
  expect(yielding(-50, 0.1)).toBeCloseTo(-0.1);
});
