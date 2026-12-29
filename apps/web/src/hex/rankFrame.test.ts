import { RANKS } from "@umwelt/game-core";
import { expect, it } from "vitest";
import { pointsOn, rankFrame } from "./rankFrame";

it("tells every rank above the species apart, and leaves kingdoms and species plain", () => {
  const looks = RANKS.slice(0, -1).map((_, rank) => JSON.stringify(rankFrame(rank)));
  expect(new Set(looks).size).toBe(RANKS.length - 1);
  expect(rankFrame(0)).toEqual({ points: 0, lines: 0 });
  expect(rankFrame(RANKS.indexOf("species"))).toEqual({ points: 0, lines: 0 });
});

it("puts a large point on each corner and the others between them", () => {
  const points = pointsOn(10, 3);
  expect(points).toHaveLength(18);
  expect(points.filter(({ large }) => large).every(({ x, y }) => Math.abs(Math.hypot(x, y) - 10) < 1e-9)).toBe(true);
});
