import { expect, it } from "vitest";
import { isPair, tapOn } from "./tap";

it("selects a region with the first tap and opens it with the second", () => {
  expect(tapOn(5, null, true)).toBe("select");
  expect(tapOn(5, 5, true)).toBe("open");
  expect(tapOn(7, 5, true)).toBe("select");
});

it("takes the selection back beside the regions, and then zooms out", () => {
  expect(tapOn(null, 5, true)).toBe("clear");
  expect(tapOn(null, null, true)).toBe("leave");
  expect(tapOn(null, 5, false)).toBe("clear");
  expect(tapOn(null, null, false)).toBe(null);
});

it("takes two quick taps at one place as a pair", () => {
  const first = { x: 100, y: 100, time: 1000, region: 5, action: "select" } as const;
  expect(isPair(first, { x: 110, y: 95, time: 1090 })).toBe(true);
  expect(isPair(first, { x: 110, y: 95, time: 1600 })).toBe(false);
  expect(isPair(first, { x: 180, y: 95, time: 1090 })).toBe(false);
  expect(isPair(null, { x: 100, y: 100, time: 1000 })).toBe(false);
});
