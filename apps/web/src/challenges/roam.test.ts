import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Camera } from "../world/camera";
import { roamer } from "./roam";

const HOME: Camera = { x: 0, y: 0, reach: 600 };
let views: Camera[] = [];
let resting = false;
const start = (still = false) => roamer({
  home: () => HOME, closest: 5, height: () => 1, still: () => still,
  show: (seen, rests) => {
    views.push(seen);
    resting = rests;
  },
});

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance"] });
  vi.stubGlobal("requestAnimationFrame", (draw: FrameRequestCallback) => setTimeout(() => draw(performance.now()), 16));
  vi.stubGlobal("cancelAnimationFrame", clearTimeout);
  [views, resting] = [[], false];
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it("zooms to any scale and keeps the point between the fingers", () => {
  const map = start();
  map.take(0.5, -0.25);
  map.pull(1.3, 0.5, -0.25, false);
  const seen = map.view();
  expect(seen.reach).toBeCloseTo(600 * Math.exp(-1.3));
  expect(seen.x + 0.5 * seen.reach).toBeCloseTo(300);
  expect(seen.y - 0.25 * seen.reach).toBeCloseTo(-150);
  vi.advanceTimersByTime(500);
  map.release(0);
  vi.advanceTimersByTime(2000);
  // Nothing pulls it to another scale afterwards.
  expect(map.view()).toEqual(seen);
  expect(resting).toBe(true);
});
it("goes no further than all of it, and no closer than the closest view", () => {
  const map = start();
  map.take(0, 0);
  map.pull(-2, 0.4, 0.4, false);
  expect(map.view()).toEqual(HOME);
  map.pull(20, 0, 0, false);
  expect(map.view().reach).toBe(5);
  map.pull(1, 5, 0, false);
  expect(map.view().x - map.view().reach).toBeGreaterThanOrEqual(-600);
});
it("rolls on when it is let go in motion, and stops", () => {
  const map = start(true);
  map.go({ x: 0, y: 0, reach: 100 });
  map.take(0, 0);
  for (let i = 1; i <= 6; i++) {
    vi.advanceTimersByTime(16);
    map.pull(0, -0.05 * i, 0, false);
  }
  const { x } = map.view();
  expect(x).toBeCloseTo(30);
  map.release(0);
  vi.advanceTimersByTime(3000);
  expect(map.view().x).toBeGreaterThan(x + 10);
  expect(map.view().reach).toBeCloseTo(100);
  expect(resting).toBe(true);
});
it("flies to a view, and can be caught on the way", () => {
  const map = start();
  map.go({ x: 200, y: 100, reach: 20 });
  vi.advanceTimersByTime(200);
  const caught = map.view();
  expect(caught.reach).toBeGreaterThan(20);
  map.take(0, 0);
  vi.advanceTimersByTime(1000);
  expect(map.view()).toEqual(caught);
  map.release(0);
  map.go({ x: 200, y: 100, reach: 20 });
  vi.advanceTimersByTime(1500);
  expect(map.view()).toEqual({ x: 200, y: 100, reach: 20 });
  expect(resting).toBe(true);
});

it("starts where it was before", () => {
  const before = { x: 100, y: -50, reach: 80 };
  const map = roamer({ home: () => HOME, start: before, closest: 5, height: () => 1, still: () => true, show: (seen) => views.push(seen) });
  map.refresh();
  expect(views).toEqual([before]);
});
