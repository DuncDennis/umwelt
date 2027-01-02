import { expect, test } from "vitest";
import { isTap } from "./statusBar";

test("a tap on the status bar takes the resting page to its very top", () => {
  expect(isTap(1, 0, 1, 5000)).toBe(true);
  // The iPhone may report the way there as well.
  expect(isTap(1, 0.33, 1, 5000)).toBe(true);
  expect(isTap(0.33, 0, 1, 5000)).toBe(false);
});

test("other movements of the page are no tap", () => {
  // The page goes back to its place.
  expect(isTap(0, 1, 1, 5000)).toBe(false);
  // The keyboard had moved the page.
  expect(isTap(47, 0, 1, 5000)).toBe(false);
  // A finger has just been on the screen.
  expect(isTap(1, 0, 1, 50)).toBe(false);
  // The page scrolls as a whole, as on a phone on its side.
  expect(isTap(0, 0, 0, 5000)).toBe(false);
});
