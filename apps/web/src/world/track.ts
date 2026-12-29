import { between, keepInside, widen, type Camera } from "./camera";
import { yielding } from "./spring";

/** The views of the open group and those around and inside it, from all life inwards. A place on it is a number: 1.5 is halfway from the second to the third. */
export type Track = readonly Camera[];

/** Fingers cross a level with at least and at most this much zoom, as a logarithm. Some levels are hardly larger than the next, and others many times. */
const SHORTEST = 0.45;
const LONGEST = 1.2;
/** So far does the map give way beyond the first and last level. */
const GIVE = 0.13;
/** So far beyond its edges can a level be seen, as a factor. */
const ROOM = 1.15;
/** Around all life there is only the sea, and the fingers can drag it further. */
const SEA_ROOM = 1.4;
/** From this share of the way on, fingers that let go have reached the next level. */
const REACHED = 0.25;
/** Or after this much zoom, however far the next level is. The fingers have to spread by a fifth. */
export const SNAP = 0.2;
/** Fingers that let go would have gone on for so many seconds. */
const FORESIGHT = 0.18;
/** Levels per second, from where on the direction of the fingers counts. */
const PACE = 0.6;

const spanOf = (outer: Camera, inner: Camera) => Math.min(LONGEST, Math.max(SHORTEST, Math.log(outer.reach / inner.reach)));

/** The zoom that leads from one place to the next level inwards, per level. */
export function spanAt(track: Track, at: number): number {
  const i = Math.min(track.length - 2, Math.max(0, Math.floor(at)));
  return track.length < 2 ? 1 : spanOf(track[i]!, track[i + 1]!);
}

/** The place after some zoom, inwards if it is positive. Beyond the ends, the place counts the zoom itself. */
export function advance(track: Track, at: number, zoom: number): number {
  const last = track.length - 1;
  while (zoom !== 0) {
    const inwards = zoom > 0;
    if (inwards ? at >= last : at <= 0) return at + zoom;
    const next = inwards ? (at < 0 ? 0 : Math.floor(at) + 1) : at > last ? last : Math.ceil(at) - 1;
    const span = at < 0 || at > last ? 1 : spanAt(track, Math.min(at, next));
    const room = (next - at) * span;
    if (Math.abs(zoom) < Math.abs(room)) return at + zoom / span;
    at = next;
    zoom -= room;
  }
  return at;
}

/** The view at a place, with the groups in the middle of the map. */
export function viewAt(track: Track, at: number): Camera {
  const last = track.length - 1;
  if (at <= 0) return { ...track[0]!, reach: track[0]!.reach * Math.exp(yielding(-at, GIVE)) };
  if (at >= last) return { ...track[last]!, reach: track[last]!.reach * Math.exp(-yielding(at - last, GIVE)) };
  const i = Math.floor(at);
  return between(track[i]!, track[i + 1]!, at - i);
}

/** All that can be seen of a level while fingers move it. Around it there is the view of the level outside of it. */
export function coverOf(track: Track, i: number): Camera {
  return i === 0 ? widen(track[0]!, SEA_ROOM) : widen(track[i - 1]!, ROOM);
}

/** A point of the world that fingers hold, and where on the map they are, in halves of its width from the middle. */
export interface Hold {
  x: number;
  y: number;
  left: number;
  top: number;
}

/** The view at a place with the held point under the fingers, as far as there is something to see. `height` is for a width of 1. */
export function heldAt(track: Track, at: number, { x, y, left, top }: Hold, height: number): Camera {
  const { reach } = viewAt(track, at);
  const free = { x: x - left * reach, y: y - top * reach, reach };
  const i = Math.min(track.length - 1, Math.max(0, Math.floor(at)));
  const outer = keepInside(free, coverOf(track, i), height);
  if (i === track.length - 1 || at <= i) return outer;
  // Closer to the next level, its limits take over.
  const inner = keepInside(free, coverOf(track, i + 1), height);
  const share = at - i;
  return { x: outer.x + (inner.x - outer.x) * share, y: outer.y + (inner.y - outer.y) * share, reach };
}

/** The level where the map comes to rest after the fingers let go. `pace` is in levels per second, and `zoom` all they did since `start`. */
export function stopAfter({ at, pace, start, zoom, last }: { at: number; pace: number; start: number; zoom: number; last: number }): number {
  // Fingers that only caught the map let it go on.
  if (Math.abs(zoom) < 0.03) return start;
  const ahead = at + pace * FORESIGHT;
  const inwards = Math.abs(pace) > PACE ? pace > 0 : ahead >= start;
  let stop = inwards ? Math.ceil(ahead - REACHED) : Math.floor(ahead + REACHED);
  if (stop === start && Math.abs(zoom) >= SNAP && (ahead - start) * zoom > 0) stop += Math.sign(zoom);
  // A flick back leads at most to where they started.
  stop = zoom > 0 ? Math.max(start, stop) : Math.min(start, stop);
  return Math.min(last, Math.max(0, stop));
}

/** How much of the drawing of level `i` covers the one of the level outside of it. */
export function showing(i: number, at: number): number {
  const share = Math.min(1, Math.max(0, (at - i + 1 - 0.05) / 0.65));
  return i === 0 ? 1 : share * share * (3 - 2 * share);
}

/** The names and icons of level `i`: they grow until the map is there and get smaller again beyond it. */
export function nameAt(i: number, at: number, last: number): { size: number; opacity: number } {
  // Beyond the ends the place counts zoom, and no other level takes over.
  const near = Math.max(0, 1 - Math.abs(Math.min(last, Math.max(0, at)) - i) * 2);
  return { size: 0.4 + 0.6 * near, opacity: Math.min(1, near * 1.6) };
}
