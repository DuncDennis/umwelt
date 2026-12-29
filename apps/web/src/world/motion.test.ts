import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Camera } from "./camera";
import { mover } from "./motion";

/** All life is 0. It holds 1 and 2, and 1 holds 11, which holds 111. What starts with the same digits lies inside. */
const VIEWS: Record<number, Camera> = {
  0: { x: 0, y: 0, reach: 100 }, 1: { x: -40, y: 0, reach: 50 }, 2: { x: 40, y: 0, reach: 50 }, 11: { x: -50, y: 5, reach: 20 }, 111: { x: -52, y: 6, reach: 6 },
};
const pathTo = (group: number) => [0, 1, 11, 111, 2].filter((outer) => outer === 0 || String(group).startsWith(String(outer)));

let frames: (() => void)[] = [];
let now = 0;
let seen: Camera[] = [];
let calm = false;

beforeEach(() => {
  [frames, now, seen, calm] = [[], 0, [], false];
  vi.stubGlobal("requestAnimationFrame", (run: (now: number) => void) => frames.push(() => run(now)));
  vi.stubGlobal("cancelAnimationFrame", () => (frames = []));
  vi.stubGlobal("matchMedia", () => ({ matches: calm }));
});
afterEach(() => vi.unstubAllGlobals());

const run = (count: number) => {
  for (let i = 0; i < count; i++) {
    now += 1000 / 60;
    for (const frame of frames.splice(0)) frame();
  }
};
const start = (first: number) => mover(first, {
  cameraOf: (group) => VIEWS[group]!,
  pathTo,
  // Everything on the left opens, and nothing on the right.
  inside: (group, x) => (x > 0 ? null : ({ 0: 1, 1: 11, 11: 111 }[group] ?? null)),
  height: () => 1,
  show: (moment) => {
    seen.push(moment.seen);
    return false;
  },
});
/** Spreads two fingers at a place on the map, or closes them. */
const pinch = (map: ReturnType<typeof start>, left: number, zoom: number, most = Infinity) => {
  map.take(left, 0, most);
  for (let i = 1; i <= 20; i++) {
    map.pull((zoom * i) / 20, left, 0, false);
    run(1);
  }
  return map.release(0);
};
/** How far the view moves from one frame to the next, at most. */
const leap = () => Math.max(...seen.slice(1).map((view, i) => Math.hypot(view.x - seen[i]!.x, view.y - seen[i]!.y) / view.reach + Math.abs(Math.log(view.reach / seen[i]!.reach))));

it("goes through all levels in one pinch, and out again in another", () => {
  const map = start(0);
  expect(pinch(map, -0.5, 3)).toEqual({ group: 111, blocked: false });
  run(120);
  expect(map.moving()).toBe(false);
  expect(map.view()).toEqual(VIEWS[111]);
  expect(pinch(map, 0, -3).group).toBe(0);
  run(120);
  expect(map.view()).toEqual(VIEWS[0]);
  expect(leap()).toBeLessThan(0.3);
});

it("gives way where nothing opens, and returns", () => {
  const map = start(0);
  expect(pinch(map, 0.5, 1)).toEqual({ group: 0, blocked: true });
  expect(Math.min(...seen.map(({ reach }) => reach))).toBeGreaterThan(80);
  run(120);
  expect(map.view()).toEqual(VIEWS[0]);
});

it("leaves at most one level when a finger drags the map away", () => {
  const map = start(111);
  expect(pinch(map, 0, -3, 1).group).toBe(11);
});

it("goes to another branch over the level that both have in common", () => {
  const map = start(11);
  map.go(2);
  expect(map.group()).toBe(2);
  run(180);
  expect(map.view()).toEqual(VIEWS[2]);
  expect(Math.max(...seen.map(({ reach }) => reach))).toBeGreaterThan(60);
  expect(leap()).toBeLessThan(0.3);
});

it("can be caught and sent elsewhere while it moves, without a jump", () => {
  const map = start(0);
  map.go(1);
  run(6);
  map.go(0);
  run(4);
  map.take(-0.4, 0, Infinity);
  map.pull(0.6, -0.4, 0, true);
  run(10);
  const { group } = map.release(0);
  run(180);
  expect(map.view()).toEqual(VIEWS[group]);
  expect(leap()).toBeLessThan(0.3);
});

it("arrives at once for whoever wants less motion", () => {
  calm = true;
  const map = start(0);
  map.go(11);
  expect(map.moving()).toBe(false);
  expect(map.view()).toEqual(VIEWS[11]);
});
