import type { Tier } from "@umwelt/game-core";
import { FRAME, frameInk } from "./frame";
import { rings } from "./grid";

/** One facet of a picture that fills a hexagon with a point at the top and corners 1 away from the middle. */
export interface Tile {
  x: number;
  y: number;
  ink: string;
}

/** The facets of the frame around a picture with this many rings. */
export const frameCells = (count: number) =>
  rings(count + FRAME).filter(({ q, r }) => Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)) > count);

/** Rings of facets inside a frame on the map, as many as in the list of finds. */
const INSIDE = 17;
export const FRAME_RINGS = INSIDE + FRAME;
/** The size of what a frame on the map holds, with 1 for its outer edge. */
export const INSIDE_FRAME = (INSIDE + 0.5) / (FRAME_RINGS + 0.5);
const frames = new Map<Tier, Tile[]>();

/** The frame of a tier, for drawing around a hexagon on the map. */
export function frameTiles(tier: Tier): Tile[] {
  if (!frames.has(tier)) {
    const reach = Math.sqrt(3) * (FRAME_RINGS + 0.5);
    // Turned by 30 degrees, because the hexagons of the map have a point at the top. The light still comes from the upper left.
    const [cos, sin] = [Math.cos(Math.PI / 6), Math.sin(Math.PI / 6)];
    frames.set(tier, frameCells(INSIDE).map((cell) => ({
      x: (cell.x * cos + cell.y * sin) / reach, y: (cell.y * cos - cell.x * sin) / reach, ink: frameInk(tier, cell),
    })));
  }
  return frames.get(tier)!;
}
