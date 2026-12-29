import { between, distance, drifted, driftOf, keepInside, type Camera, type Drift } from "./camera";
import type { Layout } from "./layout";
import { spring, yielding } from "./spring";
import { drawShot, drawWave, freshFind, halfway, passage, type Passage, type Shot } from "./transition";

const WAVE_MS = 1100;
/** So far may a zoom swing past its end, in zoom levels of a factor e. */
const BOUNCE = 0.02;
/** So far does the map give way where no level follows. */
const GIVE = 0.13;
/** A pull over the whole way to the next level feels like a zoom by at least and at most this much. */
const SHORTEST = 0.4;
const LONGEST = 1.6;
/** What is left of a drift after a second. It is gone within a few frames. */
const DRIFT_LEFT = 1e-6;
/** A slow frame must not make the zoom jump. */
const LONGEST_FRAME = 1 / 30;
const FASTEST = 9;

const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const clamp = (value: number) => Math.min(1, Math.max(0, value));
const STILL: Drift = { x: 0, y: 0, zoom: 0 };

/** A point of the world that fingers hold, and where on the map they are, in halves of its width from the middle. */
export interface Hold {
  x: number;
  y: number;
  left: number;
  top: number;
}

/**
 * Moves the map between the levels. It rests only where a group fills it. Fingers pull it towards the next level, and
 * once they let go a spring takes it there or back. `onView` hears every new view, `onMoving` when the map starts and stops.
 */
export function mover(context: CanvasRenderingContext2D, layout: Layout, onView: (camera: Camera) => void, onMoving: (moving: boolean) => void) {
  /** Where the map rests, or where the zoom began. */
  let rest: Shot | null = null;
  /** The way to another level. Without one the map only gives way. */
  let way: (Passage & { to: Shot | null }) | null = null;
  /** The share of the way that is done, or without another level how far the map gave way. */
  let at = 0;
  let speed = 0;
  let goal = 0;
  let hold: Hold | null = null;
  /** What is left of a jump, for example when the fingers let go. It fades, so that nothing jumps on the screen. */
  let drift = STILL;
  let seen: Camera | null = null;
  /** How fast the view grows, as a logarithm per second. */
  let flow = 0;
  let wave: { last: Shot; cell: number; time: number } | null = null;
  let running = 0;
  let before = 0;
  let moving = false;

  const setMoving = (now: boolean) => {
    if (now !== moving) onMoving((moving = now));
  };
  const height = () => context.canvas.height / context.canvas.width;

  /** The view for the current state, before any drift. */
  const planned = (): Camera => {
    const { camera } = rest!;
    const to = way?.to?.camera;
    let rail: Camera;
    if (to) {
      const far = Math.max(distance(camera, to), 1e-3);
      const over = at < 0 ? at : Math.max(0, at - 1);
      rail = between(camera, to, clamp(at) + yielding(over * far, BOUNCE) / far);
    } else rail = { ...camera, reach: camera.reach * Math.exp(-at) };
    if (!hold) return rail;
    // At first the held point stays under the fingers. Closer to the next level, the group moves to the middle.
    const share = to ? clamp(at) : 0;
    const [x, y] = [hold.x - hold.left * rail.reach, hold.y - hold.top * rail.reach];
    return { x: x + (rail.x - x) * share, y: y + (rail.y - y) * share, reach: rail.reach };
  };

  const draw = () => {
    if (!way) return;
    seen = keepInside(drifted(planned(), drift), way.all, height());
    way.draw(seen, way.to ? at : 0);
    onView(seen);
  };
  /** Changes the state without a jump on the screen. */
  const smoothly = (change: () => void) => {
    const old = seen;
    change();
    drift = old && !calm() ? driftOf(old, planned()) : STILL;
  };

  const stop = () => {
    cancelAnimationFrame(running);
    running = 0;
  };
  /** Rests on a drawing. */
  const settle = (shot: Shot) => {
    stop();
    [rest, way, wave, hold, drift, at, speed, flow] = [shot, null, null, null, STILL, 0, 0, 0];
    seen = shot.camera;
    drawShot(context, shot);
    onView(seen);
    setMoving(false);
  };

  const step = (now: number) => {
    const seconds = Math.min(LONGEST_FRAME, before ? (now - before) / 1000 : 1 / 60);
    before = now;
    running = requestAnimationFrame(step);
    if (wave) {
      wave.time += seconds * 1000;
      if (wave.time >= WAVE_MS) return settle(rest!);
      return drawWave(context, wave.cell, wave.last, rest!, wave.time / WAVE_MS);
    }
    drift = { x: drift.x * DRIFT_LEFT ** seconds, y: drift.y * DRIFT_LEFT ** seconds, zoom: drift.zoom * DRIFT_LEFT ** seconds };
    if (!hold) {
      const [left, now] = spring(at - goal, speed, seconds);
      [at, speed] = [goal + left, now];
      const still = Math.abs(left) < 0.002 && Math.abs(speed) < 0.02 && Math.hypot(drift.x, drift.y, drift.zoom) < 0.002;
      if (still || calm()) return settle(goal === 1 ? way!.to! : rest!);
    }
    const old = seen!.reach;
    draw();
    flow = Math.log(seen!.reach / old) / seconds;
  };
  const run = () => {
    setMoving(true);
    if (running) return;
    before = 0;
    running = requestAnimationFrame(step);
  };
  const pass = (to: Shot | null) => {
    // The map can give way in both directions, and on the way back a spring goes a little too far.
    way = { ...passage(context, rest!, to, Math.exp(to ? BOUNCE : GIVE) + 0.01), to };
    [at, speed, goal] = [0, 0, 0];
  };

  return {
    /** Leads to the drawing of the open group: by a zoom if another group was open, and by a wave of light if there is a new find. */
    show(next: Shot) {
      if (!rest || calm()) return settle(next);
      const { to = null } = way ?? {};
      if (to === next) {
        // The fingers led here already.
        if (hold) smoothly(() => (hold = null));
        goal = 1;
        return run();
      }
      if (way && next === rest && to) {
        // Back before the zoom was over.
        const from = rest;
        smoothly(() => {
          rest = to;
          const [done, pace] = [at, speed];
          pass(from);
          [at, speed, goal, hold] = [1 - done, -pace, 1, null];
        });
        return run();
      }
      if (next.focus === (goal === 1 && to ? to : rest).focus) {
        const same = next.camera.x === rest.camera.x && next.camera.y === rest.camera.y && next.camera.reach === rest.camera.reach;
        const fresh = way || wave || !same ? -1 : freshFind(layout, rest, next);
        if (fresh < 0) return settle(next);
        wave = { last: rest, cell: layout.cellOf[fresh]!, time: 0 };
        rest = next;
        return run();
      }
      // In the middle of a zoom the map turns from where it is, and keeps its speed if it goes on in the same direction.
      if (way) rest = halfway(context, seen!, goal === 1 && to ? to : rest);
      [wave, hold, drift] = [null, null, STILL];
      const further = Math.log(next.camera.reach / rest.camera.reach);
      const pace = Math.abs(further) > 0.1 ? Math.min(FASTEST, Math.max(0, flow / further)) : 0;
      pass(next);
      [speed, goal] = [pace, 1];
      run();
    },

    /** Whether fingers may take the map. At the end of a zoom they can, while it still swings. */
    ready: () => rest !== null && !wave && (!way || goal === 0 || at > 0.9),

    /** The fingers move the map towards a drawing, or towards none. `zoom` is the logarithm of their zoom. */
    pull(to: Shot | null, zoom: number, held: Hold, soft: boolean) {
      if (!rest || wave) return;
      const change = () => {
        if (goal === 1 && way?.to) [rest, way] = [way.to, null];
        if (!way || way.to !== to) pass(to);
        hold = held;
        const span = to ? Math.min(LONGEST, Math.max(SHORTEST, distance(rest!.camera, to.camera))) : 1;
        at = to ? Math.min(1.3, Math.abs(zoom) / span) : yielding(zoom / 2, GIVE);
      };
      if (soft || !hold) smoothly(change);
      else change();
      run();
    },

    /** The fingers let go. A spring goes on to the drawing they led to, or back. `pace` is their speed, as zoom per second. */
    release(on: boolean, pace: number) {
      if (!way || !hold) return;
      const { to } = way;
      smoothly(() => (hold = null));
      goal = on && to ? 1 : 0;
      const span = to ? Math.max(SHORTEST, distance(rest!.camera, to.camera)) : 1;
      speed = to ? Math.max(-FASTEST, Math.min(FASTEST, pace / span)) : 0;
      run();
    },

    view: () => seen,
    stop,
  };
}
