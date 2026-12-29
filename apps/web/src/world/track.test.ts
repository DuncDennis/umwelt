import { expect, it } from "vitest";
import { covers, type Camera } from "./camera";
import { advance, coverOf, heldAt, nameAt, showing, spanAt, stopAfter, viewAt, type Track } from "./track";

const track: Track = [{ x: 0, y: 0, reach: 140 }, { x: 10, y: -5, reach: 120 }, { x: 30, y: 20, reach: 40 }, { x: 35, y: 22, reach: 5 }];

it("leads through several levels in one zoom, and back again", () => {
  const all = [0, 1, 2].reduce((sum, i) => sum + spanAt(track, i), 0);
  expect(advance(track, 0, all)).toBeCloseTo(3);
  expect(advance(track, 0, all * 0.9)).toBeGreaterThan(2);
  for (const zoom of [0.1, 0.7, 1.9]) expect(advance(track, advance(track, 0.3, zoom), -zoom)).toBeCloseTo(0.3);
  // Beyond the ends it goes on, for the map to give way.
  expect(advance(track, 3, 0.4)).toBeCloseTo(3.4);
  expect(advance(track, 3.4, -0.4)).toBeCloseTo(3);
});

it("shows every level on the way without a jump", () => {
  track.forEach((camera, i) => expect(viewAt(track, i)).toMatchObject({ x: expect.closeTo(camera.x), y: expect.closeTo(camera.y), reach: expect.closeTo(camera.reach) }));
  for (let at = -0.5; at < 3.5; at += 0.01) {
    const [a, b] = [viewAt(track, at), viewAt(track, at + 0.01)];
    expect(Math.abs(Math.log(a.reach / b.reach))).toBeLessThan(0.05);
    expect(Math.hypot(a.x - b.x, a.y - b.y) / a.reach).toBeLessThan(0.05);
  }
  expect(viewAt(track, 9).reach).toBeGreaterThan(5 * 0.85);
});

it("keeps the held point under the fingers, and never shows more than there is", () => {
  const seen = heldAt(track, 1.5, { x: 30, y: 20, left: 0.1, top: 0 }, 1.2);
  expect((30 - seen.x) / seen.reach).toBeCloseTo(0.1);
  for (const at of [0, 0.4, 1, 1.7, 2, 3]) {
    for (const left of [-3, 0, 3]) {
      const inside: Camera = heldAt(track, at, { x: 30, y: 20, left, top: left }, 1.2);
      expect(covers(coverOf(track, Math.floor(at)), inside, 1.2)).toBe(true);
    }
  }
});

it("comes to rest at the closest level, and at the next one after a clear pull", () => {
  const stop = (at: number, zoom: number, pace = 0) => stopAfter({ at, pace, start: 1, zoom, last: 3 });
  expect(stop(1.1, 0.05)).toBe(1);
  // Only caught on the way
  expect(stop(0.4, 0)).toBe(1);
  expect(stop(1.2, 0.24)).toBe(2);
  expect(stop(0.8, -0.24)).toBe(0);
  expect(stop(2.9, 1.8)).toBe(3);
  // A flick goes on by itself, and one back returns.
  expect(stop(1.15, 0.1, 5)).toBe(2);
  expect(stop(1.4, 0.4, -5)).toBe(1);
  expect(stop(3.4, 2, 9)).toBe(3);
});

it("lets names grow towards their level and shrink beyond it", () => {
  const sizes = [0.6, 0.8, 1, 1.2, 1.4].map((at) => nameAt(1, at, 3).size);
  expect(sizes[2]).toBe(1);
  expect(sizes[0]).toBeLessThan(sizes[1]!);
  expect(sizes[1]).toBeLessThan(sizes[2]!);
  expect(sizes[3]).toBeCloseTo(sizes[1]!);
  expect(sizes[4]).toBeCloseTo(sizes[0]!);
  expect(nameAt(1, 1.5, 3).opacity).toBe(0);
  expect(nameAt(1, 1, 3).opacity).toBe(1);
  // Where the way ends, no other level takes over.
  expect(nameAt(3, 3.4, 3)).toEqual({ size: 1, opacity: 1 });
  expect([showing(1, 0), showing(1, 1), showing(0, 0)]).toEqual([0, 1, 1]);
});
