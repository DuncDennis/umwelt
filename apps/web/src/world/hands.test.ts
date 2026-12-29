import { expect, it } from "vitest";
import { SNAP, goesOn, wheelMind } from "./hands";

it("goes on to the next level after a wide or a quick spread, and not against it", () => {
  expect(goesOn(SNAP * 1.1, 0)).toBe(true);
  expect(goesOn(SNAP * 0.6, 0)).toBe(false);
  expect(goesOn(SNAP * 0.6, 2)).toBe(true);
  expect(goesOn(-SNAP * 0.6, -2)).toBe(true);
  expect(goesOn(SNAP * 1.1, -3)).toBe(false);
});

/** Counts the levels that a wheel moves the map by, when every event adds this much to the way to the next one. */
function levels(events: readonly (readonly [time: number, delta: number])[], perPixel = 0.0024) {
  const mind = wheelMind();
  let [count, turned] = [0, 0];
  for (const [time, delta] of events) {
    if (mind.turn(time, delta, false) !== "map") continue;
    turned += delta * perPixel;
    if (Math.abs(turned) < SNAP) continue;
    mind.snap(time);
    [count, turned] = [count + 1, 0];
  }
  return count;
}
const swipe = (start: number, gap = 16) => Array.from({ length: 70 }, (_, i) => [start + i * gap, (i < 6 ? 5 + 7 * i : 40 * 0.94 ** (i - 6))] as const);

it("moves by one level per swipe on a trackpad, however long that rolls on", () => {
  expect(levels(swipe(0))).toBe(1);
  expect(levels(swipe(0, 50))).toBe(1);
  // The next swipe starts while the first one still rolls.
  expect(levels([...swipe(0).slice(0, 40), ...swipe(700)])).toBe(2);
});

it("moves by one level per notch of a wheel, and pauses at each level while it spins", () => {
  expect(levels([[0, 100], [500, 100], [1000, 100]])).toBe(3);
  expect(levels(Array.from({ length: 20 }, (_, i) => [i * 50, 100] as const))).toBe(2);
});

it("leaves the wheel to the page where the map has nothing to show, but not right after a zoom", () => {
  const mind = wheelMind();
  expect(mind.turn(0, 100, true)).toBe("page");
  expect(mind.turn(50, 100, false)).toBe("page");
  expect(mind.turn(1000, 100, false)).toBe("map");
  mind.snap(1000);
  expect(mind.turn(1600, 100, true)).toBe("map");
  expect(mind.turn(2600, 100, true)).toBe("page");
});
