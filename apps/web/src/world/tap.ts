/**
 * What a tap on the map does. A finger cannot hover, so its first tap on a region selects it and the second one opens it.
 * A tap beside the regions takes the selection back, and without one it zooms out.
 */
export function tapOn(region: number | null, selected: number | null, canLeave: boolean): "select" | "open" | "clear" | "leave" | null {
  if (region !== null) return region === selected ? "open" : "select";
  if (selected !== null) return "clear";
  return canLeave ? "leave" : null;
}

/** Two taps within this many milliseconds and pixels belong together. */
const PAIR_MS = 400;
const PAIR_PIXELS = 32;

/** One tap or click, with what it did. */
export interface Tap {
  x: number;
  y: number;
  /** When it happened, which can be earlier than when a busy device gets to it. */
  time: number;
  region: number | null;
  /** "beside" is a tap that only closed the legend. */
  action: ReturnType<typeof tapOn> | "beside";
}

/** Whether a tap is the second half of a quick pair. */
export function isPair(last: Tap | null, { x, y, time }: Pick<Tap, "x" | "y" | "time">): last is Tap {
  return last !== null && time - last.time < PAIR_MS && Math.hypot(x - last.x, y - last.y) < PAIR_PIXELS;
}
