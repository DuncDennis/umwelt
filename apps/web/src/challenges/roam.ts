import { between, keepInside, type Camera } from "../world/camera";

/** A flight takes this many seconds. */
const FLIGHT = 0.55;
/** A wheel moves in steps, and the map follows within about this many seconds. */
const SMOOTH = 0.07;
/** A map that was let go while it moved rolls out in about this many seconds. */
const ROLL = 0.32;
const ROLL_ZOOM = 0.12;
/** Slower than this, in halves of the map per second, it stops at once. */
const SLOWEST = 0.12;
/** The speed of a finger is that of its last so many milliseconds. */
const RECENT = 90;
const LONGEST_FRAME = 1 / 30;

interface Ground {
  /** All that the map can show. */
  home: () => Camera;
  /** What it shows at first. Without it, that is everything. */
  start?: Camera | null;
  /** The closest view, in kilometres from the middle to a side. */
  closest: number;
  /** The height of the map for a width of 1. */
  height: () => number;
  /** Draws a view. `resting` tells that it stays. */
  show: (seen: Camera, resting: boolean) => void;
  /** Without motion, flights arrive at once. */
  still: () => boolean;
}

/** Moves the view over a map that can be dragged and zoomed freely, with nothing to snap to. Places on the map are `left` and `top`, from its middle, in halves of its width. */
export function roamer(ground: Ground) {
  let now = ground.start ?? ground.home();
  /** The point of the map under the fingers, and the view from when they took it. */
  let held: { x: number; y: number; from: Camera } | null = null;
  /** Where the fingers are. */
  let focus = { left: 0, top: 0 };
  let goal: Camera | null = null;
  let flight: { from: Camera; to: Camera; at: number } | null = null;
  let roll: { x: number; y: number; zoom: number } | null = null;
  let track: { time: number; x: number; y: number }[] = [];
  let frame = 0;
  let last = 0;

  const fit = (camera: Camera): Camera => {
    const home = ground.home();
    return keepInside({ ...camera, reach: Math.max(Math.min(ground.closest, home.reach), camera.reach) }, home, ground.height());
  };
  /** The view that has a point of the map at a place on the screen. */
  const holding = (x: number, y: number, left: number, top: number, reach: number) => {
    const home = ground.home();
    const held = Math.min(home.reach, Math.max(Math.min(ground.closest, home.reach), reach));
    return fit({ x: x - left * held, y: y - top * held, reach: held });
  };

  const step = (seconds: number) => {
    if (flight) {
      const { from, to } = flight;
      flight.at = Math.min(1, flight.at + seconds / FLIGHT);
      const t = flight.at < 0.5 ? 4 * flight.at ** 3 : 1 - (2 - 2 * flight.at) ** 3 / 2;
      const seen = between(from, to, t);
      // On a long way it rises a little, to show where it goes.
      const way = Math.hypot(to.x - from.x, to.y - from.y) / Math.max(from.reach, to.reach);
      now = flight.at === 1 ? to : fit({ ...seen, reach: seen.reach * (1 + Math.max(0, way - 1) * 0.5 * Math.sin(Math.PI * t)) });
      if (flight.at === 1) flight = null;
    } else if (goal) {
      const share = 1 - Math.exp(-seconds / SMOOTH);
      now = between(now, goal, share);
      if (Math.abs(Math.log(now.reach / goal.reach)) < 0.002 && Math.hypot(now.x - goal.x, now.y - goal.y) < 0.002 * goal.reach) [now, goal] = [goal, null];
    } else if (roll) {
      const point = { x: now.x + focus.left * now.reach, y: now.y + focus.top * now.reach };
      const before = now;
      now = holding(point.x + roll.x * now.reach * seconds, point.y + roll.y * now.reach * seconds, focus.left, focus.top, now.reach * Math.exp(-roll.zoom * seconds));
      const [fade, calm] = [Math.exp(-seconds / ROLL), Math.exp(-seconds / ROLL_ZOOM)];
      roll = { x: roll.x * fade, y: roll.y * fade, zoom: roll.zoom * calm };
      const stuck = before.x === now.x && before.y === now.y && before.reach === now.reach;
      if (stuck || (Math.hypot(roll.x, roll.y) < SLOWEST && Math.abs(roll.zoom) < SLOWEST)) roll = null;
    }
  };
  const tick = (time: number) => {
    frame = 0;
    const seconds = last === 0 ? 1 / 60 : Math.min(LONGEST_FRAME, Math.max(0, time - last) / 1000);
    last = time;
    step(seconds);
    const moving = flight !== null || goal !== null || roll !== null;
    ground.show(now, !moving && !held);
    if (moving) wake();
    else last = 0;
  };
  const wake = () => {
    frame ||= requestAnimationFrame(tick);
  };
  const stop = () => {
    flight = goal = roll = null;
  };

  return {
    view: () => now,
    /** Flies to a view. */
    go(to: Camera) {
      stop();
      if (ground.still()) now = fit(to);
      else flight = { from: now, to: fit(to), at: 0 };
      wake();
    },
    take(left: number, top: number) {
      stop();
      focus = { left, top };
      held = { x: now.x + left * now.reach, y: now.y + top * now.reach, from: now };
      track = [];
    },
    /** `zoom` is the logarithm of how much larger everything gets since `take`. */
    pull(zoom: number, left: number, top: number, stepped: boolean) {
      if (!held) return;
      focus = { left, top };
      const to = holding(held.x, held.y, left, top, held.from.reach * Math.exp(-zoom));
      if (stepped) goal = to;
      else {
        now = to;
        const time = performance.now();
        track = [...track.filter((point) => time - point.time < RECENT), { time, x: left, y: top }];
      }
      wake();
    },
    release(pace: number) {
      if (!held) return;
      held = null;
      const time = performance.now();
      const [first, end] = [track[0], track.at(-1)];
      const seconds = first && end ? (end.time - first.time) / 1000 : 0;
      const rested = !end || time - end.time > RECENT;
      const speed = rested || seconds < 0.016 ? { x: 0, y: 0 } : { x: (first!.x - end.x) / seconds, y: (first!.y - end.y) / seconds };
      if (!goal && (Math.hypot(speed.x, speed.y) > SLOWEST || Math.abs(pace) > SLOWEST)) {
        // While two fingers zoom, their middle is not exact enough to push the map sideways.
        roll = pace === 0 ? { ...speed, zoom: 0 } : { x: 0, y: 0, zoom: Math.max(-4, Math.min(4, pace)) };
      }
      wake();
    },
    /** Draws again, such as after a change of the size. */
    refresh() {
      now = fit(now);
      ground.show(now, flight === null && goal === null && roll === null && !held);
    },
    stop() {
      stop();
      cancelAnimationFrame(frame);
    },
  };
}
export type Roamer = ReturnType<typeof roamer>;
