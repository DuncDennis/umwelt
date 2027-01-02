import { pageTop } from "../ui/scroll";
import { yielding } from "./spring";

/** A pause of this many milliseconds ends a turn of the wheel, which has no end of its own. */
const PAUSE = 160;
/** For so long after a zoom, the wheel does not go on to move the page. Whoever zooms out quickly would leave the map. */
const LINGER = 900;
/** Zoom per pixel of a wheel, and of two fingers on a trackpad, which browsers report as a wheel with the control key. */
const WHEEL = 0.0024;
const TRACKPAD = 0.012;
/** Pixels per line and page, for browsers that count a wheel in those. */
const LINES = [1, 32, 400];
/** A finger or a pressed mouse that moves this many pixels drags the map. */
const SLIP = 9;
/** The map can be dragged so far, in halves of its width, before that zooms out. */
const LOOSE = 0.3;
/** Zoom per half of the map from there on. */
const LEAVING = 0.67;
/** All life can be dragged at most this far. */
const HELD_BACK = 0.3;

/** What the map does under fingers, on the screen or on a trackpad, and under a mouse. Zooms are logarithms. */
export interface Grasp {
  /** Takes the map at a point of the page. Only two fingers and the wheel can cross more than one level. */
  take: (x: number, y: number, how: "drag" | "zoom") => void;
  /** The zoom since then, and the point where the fingers are now. A wheel moves in steps, which need to be smoothed. */
  pull: (zoom: number, x: number, y: number, stepped: boolean) => void;
  /** `pace` is the zoom per second, positive for zooming in. */
  release: (pace: number, by: "touch" | "mouse") => void;
  /** Whether there is a level outside of the one on the map. */
  canLeave: () => boolean;
  /** Set for a map without levels. Dragging then only moves it, as far as the finger goes. */
  free?: boolean;
}

/** The zoom that comes with dragging the map this far, in halves of its width. Far out it leads to the level outside. */
export const dragZoom = (far: number) => -Math.max(0, far - LOOSE) * LEAVING;

/** Decides whether a wheel moves the map or the page. That stays the same until it pauses. */
export function wheelMind() {
  let last = -Infinity;
  let zoomed = -Infinity;
  let owner: "map" | "page" = "page";
  /** `free` tells whether the page may have this turn. */
  return (now: number, free: boolean): "map" | "page" => {
    if (now - last > PAUSE) owner = free && now - zoomed > LINGER ? "page" : "map";
    last = now;
    if (owner === "map") zoomed = now;
    return owner;
  };
}

/** Safari on a Mac reports two fingers on the trackpad this way. On an iPhone it does so on top of the touches. */
interface GestureEvent extends UIEvent {
  scale: number;
  clientX: number;
  clientY: number;
}

/** Listens to the fingers, the mouse and the wheel on an element. Returns a function that stops it. */
export function watchHands(target: HTMLElement, grasp: Grasp): () => void {
  const stopping = new AbortController();
  const options = { signal: stopping.signal, passive: false } as const;

  /** What holds the map now. */
  let grip: { how: "drag" | "zoom"; x: number; y: number; from: number; zoom: number; pace: number; time: number } | null = null;
  const take = (how: "drag" | "zoom", from: number, x: number, y: number, time: number) => {
    grip = { how, x, y, from, zoom: 0, pace: 0, time };
    grasp.take(x, y, how);
  };
  const pull = (zoom: number, x: number, y: number, time: number) => {
    const seconds = (time - grip!.time) / 1000;
    // Touches are not exact, so the pace is a running average.
    if (seconds > 0) grip = { ...grip!, zoom, pace: grip!.pace * 0.6 + (0.4 * (zoom - grip!.zoom)) / seconds, time };
    grasp.pull(zoom, x, y, false);
  };
  const release = (time: number, by: "touch" | "mouse") => {
    if (!grip) return;
    // Fingers that rested before they let go have no pace.
    const pace = time - grip.time > 80 ? 0 : grip.pace;
    grip = null;
    grasp.release(pace, by);
  };
  /** One finger or the mouse has moved the map. */
  const drag = (x: number, y: number, time: number) => {
    if (grasp.free) return pull(0, x, y, time);
    const half = target.clientWidth / 2;
    const [dx, dy] = [(x - grip!.x) / half, (y - grip!.y) / half];
    if (grasp.canLeave()) return pull(dragZoom(Math.hypot(dx, dy)), x, y, time);
    pull(0, grip!.x + yielding(dx, HELD_BACK) * half, grip!.y + yielding(dy, HELD_BACK) * half, time);
  };

  /** Where a finger or the mouse went down, until it is clear what it does. */
  let down: { x: number; y: number } | null = null;
  const slipped = (x: number, y: number) => down !== null && Math.hypot(x - down.x, y - down.y) > SLIP;

  let touching = false;
  const touch = (event: TouchEvent) => {
    const [a, b] = event.targetTouches;
    const time = event.timeStamp;
    touching = event.touches.length > 0;
    if (event.type === "touchcancel" || !a) {
      down = null;
      return release(time, "touch");
    }
    if (b) {
      down = null;
      // The page would scroll or zoom otherwise.
      if (event.cancelable) event.preventDefault();
      const size = Math.log(Math.max(24, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)));
      const [x, y] = [(a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2];
      if (grip?.how === "zoom") pull(size - grip.from, x, y, time);
      else take("zoom", size, x, y, time);
      return;
    }
    // One of two fingers has left.
    if (grip?.how === "zoom") {
      // The other one can go on to drag a map without levels.
      if (grasp.free) down = { x: a.clientX, y: a.clientY };
      return release(time, "touch");
    }
    const { clientX: x, clientY: y } = a;
    if (event.type === "touchstart") down = { x, y };
    if (grip) {
      if (event.cancelable) event.preventDefault();
      return drag(x, y, time);
    }
    if (!slipped(x, y)) return;
    // Up and down, a single finger scrolls the page, unless that has nothing to scroll. The style sheet knows. Once it drags the map, it can go anywhere.
    const free = getComputedStyle(target).touchAction === "none";
    if ((free || Math.abs(x - down!.x) > Math.abs(y - down!.y)) && event.cancelable) {
      event.preventDefault();
      take("drag", 0, x, y, time);
    }
    down = null;
  };
  for (const name of ["touchstart", "touchmove", "touchend", "touchcancel"] as const) target.addEventListener(name, touch, options);

  target.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "mouse" && event.button === 0) down = { x: event.clientX, y: event.clientY };
  }, options);
  // The mouse may leave the map while it drags it.
  addEventListener("pointermove", ({ pointerType, buttons, clientX: x, clientY: y, timeStamp }) => {
    if (pointerType !== "mouse" || (!down && grip?.how !== "drag")) return;
    if (!(buttons & 1)) {
      down = null;
      release(timeStamp, "mouse");
    } else if (grip) drag(x, y, timeStamp);
    else if (slipped(x, y)) take("drag", 0, x, y, timeStamp);
  }, options);
  addEventListener("pointerup", ({ pointerType, timeStamp }) => {
    if (pointerType !== "mouse") return;
    down = null;
    if (grip?.how !== "drag") return;
    release(timeStamp, "mouse");
    // The click that follows belongs to the drag. It comes at once, or not at all.
    const swallow = (event: Event) => event.stopPropagation();
    addEventListener("click", swallow, { capture: true, once: true });
    setTimeout(() => removeEventListener("click", swallow, true));
  }, options);

  const gesture = (event: Event) => {
    event.preventDefault();
    if (touching) return;
    const { scale, clientX, clientY, timeStamp } = event as GestureEvent;
    if (event.type === "gestureend") release(timeStamp, "mouse");
    else if (grip) pull(Math.log(scale), clientX, clientY, timeStamp);
    else take("zoom", 0, clientX, clientY, timeStamp);
  };
  for (const name of ["gesturestart", "gesturechange", "gestureend"]) target.addEventListener(name, gesture, options);

  const mind = wheelMind();
  let turned: number | null = null;
  let pause = 0;
  target.addEventListener("wheel", (event) => {
    const { deltaX, deltaY, deltaMode, ctrlKey, clientX, clientY, timeStamp } = event;
    if (grip || (!ctrlKey && Math.abs(deltaX) > Math.abs(deltaY))) return;
    const delta = deltaY * LINES[deltaMode]!;
    // The page can be scrolled as well. It comes first on the way back up, and where the map has nothing left to show.
    const free = !ctrlKey && (delta < 0 ? scrollY > pageTop() || (target.closest("main")?.scrollTop ?? 0) > 0 : !grasp.canLeave());
    if (mind(timeStamp, free) === "page") return;
    event.preventDefault();
    if (turned === null) {
      grasp.take(clientX, clientY, "zoom");
      turned = 0;
    }
    turned -= delta * (ctrlKey ? TRACKPAD : WHEEL);
    grasp.pull(turned, clientX, clientY, true);
    clearTimeout(pause);
    // After a long frame, turns that came in meanwhile are heard before the end.
    const own = (pause = window.setTimeout(() => requestAnimationFrame(() => {
      if (own !== pause || turned === null) return;
      turned = null;
      grasp.release(0, "mouse");
    }), PAUSE));
  }, options);

  return () => {
    stopping.abort();
    clearTimeout(pause);
    pause = 0;
  };
}
