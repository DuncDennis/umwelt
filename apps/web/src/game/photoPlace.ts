import { yielding } from "../world/spring";

export interface Point { x: number; y: number }
export interface Size { width: number; height: number }
/** Where a photo lies: how far its middle is from the middle of the screen, and how many times it is enlarged. */
export interface Place extends Point { scale: number }

export const REST: Place = { x: 0, y: 0, scale: 1 };
/** A tap enlarges a photo this many times, and two fingers up to the most. */
export const CLOSER = 2.5;
export const MOST = 5;
/** Two fingers can make a photo this small. It springs back when they let go. */
const LEAST = 0.6;
/** A photo gives way by at most this many pixels beyond its edge. */
const GIVE = 70;

/** The size of a whole photo that is as large as the screen allows. */
export function fitted(photo: Size, screen: Size): Size {
  const share = Math.min(screen.width / photo.width, screen.height / photo.height);
  return { width: photo.width * share, height: photo.height * share };
}

/** The place after the photo grew `by` times, with what was at `from` now at `to`. */
export function resized({ x, y, scale }: Place, by: number, from: Point, to: Point = from): Place {
  const next = Math.min(MOST, Math.max(LEAST, scale * by));
  const share = next / scale;
  return { x: to.x - (from.x - x) * share, y: to.y - (from.y - y) * share, scale: next };
}

/** How far the middle may move until an edge of the photo comes into the screen. */
const reach = (photo: number, screen: number, scale: number) => Math.max(0, (photo * scale - screen) / 2);

/** The closest place without a gap that need not be. A photo that is smaller than the screen in one direction stays in its middle there. */
export function settled({ x, y, scale }: Place, photo: Size, screen: Size): Place {
  const size = Math.max(1, scale);
  const hold = (at: number, most: number) => Math.min(most, Math.max(-most, at)) + 0;
  return { x: hold(x, reach(photo.width, screen.width, size)), y: hold(y, reach(photo.height, screen.height, size)), scale: size };
}

/** The place under a finger that moves an enlarged photo. Beyond its edge it follows less and less. */
export function loose(place: Place, photo: Size, screen: Size): Place {
  const held = settled(place, photo, screen);
  return { x: held.x + yielding(place.x - held.x, GIVE), y: held.y + yielding(place.y - held.y, GIVE), scale: place.scale };
}
