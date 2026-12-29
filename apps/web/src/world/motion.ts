import { driftOf, drifted, type Camera, type Drift } from "./camera";
import { spring } from "./spring";
import type { Moment } from "./stage";
import { advance, heldAt, spanAt, stopAfter, viewAt, type Hold } from "./track";

/** A slow frame must not make the zoom jump. */
const LONGEST_FRAME = 1 / 30;
/** A flick crosses at most so many levels per second. */
const FASTEST = 9;
/** On the way to another branch, the map turns this close to the level that both have in common. */
const TURN = 0.3;
/** A wheel moves in steps. After this many seconds, a third of a step is left. */
const STEP = 0.05;

const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const STILL: Drift = { x: 0, y: 0, zoom: 0 };

/** What moves the map, see World.tsx. */
export interface Ground {
  /** The view of a group that fills the map. */
  cameraOf: (group: number) => Camera;
  /** The groups to zoom through from all life to this one, both included. */
  pathTo: (group: number) => number[];
  /** The group that a zoom at this point of the world leads to from another one, or null where none opens. */
  inside: (group: number, x: number, y: number) => number | null;
  /** The height of the map for a width of 1. */
  height: () => number;
  /**
   * Shows the map for a new view. `path` holds the groups on the way, and `at` is the place on it. `seconds` have passed
   * since the last one, or 0 once the map rests. Returns whether something still fades in, so that the map cannot rest yet.
   */
  show: (moment: Moment, seconds: number) => boolean;
}

/**
 * Moves the map through the levels. Fingers take it through as many as they like, in one go. Once they let go, a spring
 * takes it to the closest level. It can be caught or sent elsewhere at any time, and goes on from where it is.
 */
export function mover(first: number, { cameraOf, pathTo, inside, height, show }: Ground) {
  let path: number[] = pathTo(first);
  let track = path.map(cameraOf);
  /** The place on the way. */
  let at = path.length - 1;
  let speed = 0;
  let goal = at;
  /** Where the way goes on, if it first has to go back to a level that both have in common. */
  let then: number[] | null = null;
  /** `from` is the place where the fingers took the map, `zoom` what they did since, and `to` the place that they want. */
  let hold: (Hold & { from: number; start: number; zoom: number; to: number; most: number }) | null = null;
  /** How far the view is from the usual one for this place, and how fast that changes. It fades once nothing holds the map. */
  let drift = STILL;
  let drifting = STILL;
  let seen = track[at]!;
  let running = 0;
  let before = 0;

  const planned = () => (hold ? heldAt(track, at, hold, height()) : viewAt(track, at));
  const setPath = (next: number[]) => {
    path = next;
    track = next.map(cameraOf);
  };
  /** Changes the state without a jump on the screen. */
  const smoothly = (change: () => void) => {
    change();
    [drift, drifting] = [driftOf(seen, planned()), STILL];
  };
  const stop = () => {
    cancelAnimationFrame(running);
    running = 0;
  };
  const settle = () => {
    stop();
    if (then) setPath(then);
    if (then) goal = path.length - 1;
    [at, speed, then, drift, drifting] = [goal, 0, null, STILL, STILL];
    seen = track[at]!;
    show({ seen, path, at }, 0);
  };

  const step = (now: number) => {
    const seconds = Math.min(LONGEST_FRAME, before ? (now - before) / 1000 : 1 / 60);
    before = now;
    running = requestAnimationFrame(step);
    if (hold) at = hold.to + (at - hold.to) * Math.exp(-seconds / STEP);
    else {
      const [left, pace] = spring(at - goal, speed, seconds);
      [at, speed] = [goal + left, pace];
      if (then && at < goal + TURN) {
        const next = then;
        then = null;
        // The speed stays, so the map swings around the common level.
        smoothly(() => setPath(next));
        goal = next.length - 1;
      }
    }
    for (const part of ["x", "y", "zoom"] as const) {
      const [left, pace] = spring(drift[part], drifting[part], seconds);
      drift = { ...drift, [part]: left };
      drifting = { ...drifting, [part]: pace };
    }
    const still = !hold && !then && Math.abs(at - goal) < 0.001 && Math.abs(speed) < 0.02 && Math.hypot(drift.x, drift.y, drift.zoom) < 0.001;
    if (calm() && !hold) return settle();
    seen = drifted(planned(), drift);
    const fading = show({ seen, path, at }, seconds);
    if (still && !fading) settle();
  };
  const run = () => {
    if (running) return;
    before = 0;
    running = requestAnimationFrame(step);
  };

  return {
    /** The group that the map shows or goes to. */
    group: () => (then ? then.at(-1)! : path[goal]!),
    view: () => seen,
    moving: () => running !== 0,

    /** Goes to a group, over the level that it has in common with the place on the map. */
    go(group: number) {
      const next = pathTo(group);
      let common = 0;
      while (common + 1 < Math.min(next.length, path.length) && next[common + 1] === path[common + 1]) common++;
      if (hold) smoothly(() => (hold = null));
      then = null;
      if (common === next.length - 1) goal = common;
      else if (at > common + TURN && common < path.length - 1) [goal, then] = [common, next];
      else {
        smoothly(() => setPath(next));
        goal = next.length - 1;
      }
      if (calm()) return settle();
      run();
    },

    /** Fingers take the map at a point, wherever it is. They can go up to `most` levels away. */
    take(left: number, top: number, most: number) {
      const point = { x: seen.x + left * seen.reach, y: seen.y + top * seen.reach };
      const start = then ? Math.round(at) : goal;
      then = null;
      smoothly(() => {
        // What lies further inside depends on where the fingers are.
        setPath(path.slice(0, Math.max(start, Math.ceil(at)) + 1));
        hold = { ...point, left, top, from: at, start: Math.min(start, path.length - 1), zoom: 0, to: at, most };
      });
      speed = 0;
      run();
    },

    /** The fingers are there now, and have zoomed this much since they took the map. `stepped` movements get smoothed. */
    pull(zoom: number, left: number, top: number, stepped: boolean) {
      if (!hold) return;
      let to = advance(track, hold.from, zoom);
      // The next level is known a little ahead, so that its drawing can be ready.
      while (to > path.length - 1.6 && zoom > 0) {
        const next = inside(path.at(-1)!, hold.x, hold.y);
        if (next === null) break;
        setPath([...path, next]);
        to = advance(track, hold.from, zoom);
      }
      hold = { ...hold, left, top, zoom, to: Math.max(hold.start - hold.most, to) };
      if (!stepped) at = hold.to;
      run();
    },

    /** The fingers let go. `pace` is their zoom per second. Returns the group that the map goes to, and whether the fingers met an end. */
    release(pace: number): { group: number; blocked: boolean } {
      if (!hold) return { group: path[goal]!, blocked: false };
      const { to, start, zoom, most } = hold;
      const last = path.length - 1;
      speed = Math.max(-FASTEST, Math.min(FASTEST, pace / spanAt(track, to)));
      goal = Math.max(start - most, stopAfter({ at: to, pace: speed, start, zoom, last }));
      const blocked = goal === start && to > last;
      smoothly(() => (hold = null));
      if (calm()) settle();
      else run();
      return { group: path[goal]!, blocked };
    },

    /** Shows the map again after its views have changed, for example with its size. */
    refresh() {
      if (then) setPath(then);
      if (then) goal = path.length - 1;
      setPath([...path]);
      hold = null;
      settle();
    },
    /** Goes on for as long as something fades in, such as a drawing that just arrived. */
    wake: run,
    stop,
  };
}
