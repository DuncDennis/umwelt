import { expect, test } from "vitest";
import { closes } from "./swipeDown";

test("a short pull springs back", () => {
  expect(closes(60, 780, 0.1)).toBe(false);
});

test("a long pull closes, unless the finger goes back up", () => {
  expect(closes(300, 780, 0)).toBe(true);
  expect(closes(300, 780, -0.6)).toBe(false);
});

test("a quick flick closes even if it is short, but a tap that slips does not", () => {
  expect(closes(40, 780, 1)).toBe(true);
  expect(closes(15, 780, 1)).toBe(false);
});
