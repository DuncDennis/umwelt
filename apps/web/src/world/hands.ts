/** From this zoom on, the map goes on to the next level by itself. It is a logarithm: the fingers have to spread by a fifth. */
export const SNAP = 0.2;
/** The map also goes on after a quick flick that would have come this far in a moment, in seconds. */
const FORESIGHT = 0.12;
/** A pause of this many milliseconds ends a turn of the wheel, which has no end of its own. */
const PAUSE = 160;
/** While the wheel keeps turning, a level lasts at least this long. */
const NEXT = 450;
/** For so long after a level, the wheel does not go on to move the page. Whoever zooms out quickly would leave the map. */
const LINGER = 900;
/** On a busy device a rolling trackpad pauses, but never for this long. */
const GAP = 400;
/** Zoom per pixel of a wheel, and of two fingers on a trackpad, which browsers report as a wheel with the control key. */
const WHEEL = 0.0024;
const TRACKPAD = 0.012;
/** Pixels per line and page, for browsers that count a wheel in those. */
const LINES = [1, 32, 400];

/** What the map does under two fingers, on the screen or on a trackpad, and under a wheel. Zooms are logarithms. */
export interface Grasp {
  /** Whether the map can be moved now. */
  begin: (x: number, y: number) => boolean;
  /** Both fingers together, as a point on the page and the zoom since they began. A wheel moves in steps, which need to be smoothed. */
  pull: (zoom: number, x: number, y: number, stepped: boolean) => void;
  /** `on` tells whether to go on to the next level. `pace` is the zoom per second, positive for zooming in. */
  end: (on: boolean, pace: number, by: "touch" | "mouse") => void;
  /** Whether there is a level outside of the open one. */
  canLeave: () => boolean;
}

/** Whether fingers that let go have pulled far enough, or are quick enough. */
export function goesOn(zoom: number, pace: number): boolean {
  const ahead = zoom + pace * FORESIGHT;
  return Math.abs(ahead) >= SNAP && ahead * zoom > 0;
}

/** Decides what a wheel does: it moves the map, moves the page, or nothing until it pauses. */
export function wheelMind() {
  let last = -Infinity;
  let snapped = -Infinity;
  let size = 0;
  let owner: "map" | "page" = "page";
  let done = false;
  return {
    /** `free` tells whether the page may have this turn. */
    turn(now: number, delta: number, free: boolean): "map" | "page" | "wait" {
      const pace = Math.abs(delta);
      const rolling = done && now - last < GAP && pace <= Math.min(40, size);
      if (now - last > PAUSE && !rolling) [owner, done] = [free && now - snapped > LINGER ? "page" : "map", false];
      // A trackpad rolls on more and more slowly. If it gets faster, or a wheel turns on as before, that is for another level.
      else if (done && now - snapped > NEXT && (pace > size * 1.3 + 2 || pace >= Math.max(40, size))) done = false;
      [last, size] = [now, pace];
      if (owner === "page") return "page";
      return done ? "wait" : "map";
    },
    snap(now: number) {
      [done, snapped] = [true, now];
    },
  };
}

/** Safari on a Mac reports two fingers on the trackpad this way. On an iPhone it does so on top of the touches. */
interface GestureEvent extends UIEvent {
  scale: number;
  clientX: number;
  clientY: number;
}

/** Listens to the fingers and the wheel on an element. Returns a function that stops it. */
export function watchHands(target: HTMLElement, grasp: Grasp): () => void {
  const stopping = new AbortController();
  const options = { signal: stopping.signal, passive: false } as const;

  /** The gesture of two fingers that is under way. `from` is where the zoom counts from. */
  let grip: { from: number; zoom: number; pace: number; time: number } | null = null;
  /** `size` is the logarithm of how far apart the fingers are. */
  const pull = (size: number, x: number, y: number, time: number) => {
    if (!grip) {
      if (grasp.begin(x, y)) grip = { from: size, zoom: 0, pace: 0, time };
      return;
    }
    const zoom = size - grip.from;
    const seconds = (time - grip.time) / 1000;
    // Touches are not exact, so the pace is a running average.
    if (seconds > 0) grip = { ...grip, zoom, pace: grip.pace * 0.6 + (0.4 * (zoom - grip.zoom)) / seconds, time };
    grasp.pull(zoom, x, y, false);
  };
  const release = (time: number, by: "touch" | "mouse") => {
    if (!grip) return;
    const { zoom } = grip;
    // Fingers that rested before they let go have no pace.
    const pace = time - grip.time > 80 ? 0 : grip.pace;
    grip = null;
    grasp.end(goesOn(zoom, pace), pace, by);
  };

  let touching = false;
  const touch = (event: TouchEvent) => {
    const [a, b] = event.targetTouches;
    touching = event.touches.length > 0;
    if (!a || !b) return release(event.timeStamp, "touch");
    // The page would scroll or zoom otherwise.
    if (event.cancelable) event.preventDefault();
    const size = Math.log(Math.max(24, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)));
    pull(size, (a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2, event.timeStamp);
  };
  for (const name of ["touchstart", "touchmove", "touchend", "touchcancel"] as const) target.addEventListener(name, touch, options);

  const gesture = (event: Event) => {
    event.preventDefault();
    if (touching) return;
    const { scale, clientX, clientY, timeStamp } = event as GestureEvent;
    if (event.type === "gestureend") release(timeStamp, "mouse");
    else pull(Math.log(scale), clientX, clientY, timeStamp);
  };
  for (const name of ["gesturestart", "gesturechange", "gestureend"]) target.addEventListener(name, gesture, options);

  const mind = wheelMind();
  let turned: number | null = null;
  let pause = 0;
  const rest = (on: boolean) => {
    if (turned === null) return;
    turned = null;
    grasp.end(on, 0, "mouse");
  };
  target.addEventListener("wheel", (event) => {
    const { deltaX, deltaY, deltaMode, ctrlKey, clientX, clientY, timeStamp } = event;
    if (!ctrlKey && Math.abs(deltaX) > Math.abs(deltaY)) return;
    const delta = deltaY * LINES[deltaMode]!;
    // The page can be scrolled as well. It comes first on the way back up, and where the map has nothing left to show.
    const free = !ctrlKey && (delta < 0 ? scrollY > 0 : !grasp.canLeave());
    const does = mind.turn(timeStamp, delta, free);
    if (does === "page") return;
    event.preventDefault();
    if (does === "wait") return;
    if (turned === null) {
      if (!grasp.begin(clientX, clientY)) return;
      turned = 0;
    }
    turned -= delta * (ctrlKey ? TRACKPAD : WHEEL);
    grasp.pull(turned, clientX, clientY, true);
    clearTimeout(pause);
    if (Math.abs(turned) >= SNAP) {
      mind.snap(timeStamp);
      return rest(true);
    }
    // After a long frame, turns that came in meanwhile are heard before the next one.
    const own = (pause = window.setTimeout(() => requestAnimationFrame(() => own === pause && rest(false)), PAUSE));
  }, options);

  return () => {
    stopping.abort();
    clearTimeout(pause);
  };
}
