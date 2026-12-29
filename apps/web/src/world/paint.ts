import type { Tier } from "@umwelt/game-core";
import { frameTiles, type Tile } from "../hex/tiles";
import type { Camera } from "./camera";
import { drawWorld } from "./draw";
import type { Ground, Tints } from "./light";
import type { Scene } from "./scene";

/** What all levels of the map have in common. */
export interface Land {
  speciesAt: Int32Array;
  grounds: readonly Ground[];
  tints: Tints;
  averages: Tints;
  /** How dark a locked group inside an unlocked region is, by position, see darknessOf. */
  darkness: readonly number[];
}

/** One level of the map, to be drawn. */
export interface Sketch extends Omit<Scene, "regions"> {
  camera: Camera;
  glow: Uint8Array;
  patches: Int32Array;
  pictureSize: number;
  /** The names of the pictures that show, by species. */
  pictures: ReadonlyMap<number, string>;
  frames: ReadonlyMap<number, Tier>;
  /** Pixels of the drawing, and how many of them make up a pixel of the page. */
  width: number;
  height: number;
  density: number;
  /** What the drawing of the land around it shows. Its middle stays empty. */
  cover: Camera;
}

/** The land around a level is only a backdrop, and drawn with this share of the pixels to each side. */
const COARSE = 0.5;

/** Draws a level and the land around it. */
export function paint<Canvas extends HTMLCanvasElement | OffscreenCanvas>(
  { speciesAt, grounds, tints, averages, darkness }: Land,
  tilesOf: (picture: string) => Tile[] | undefined,
  { camera, cover, width, height, density, pictures, frames, ...sketch }: Sketch,
  canvasOf: (width: number, height: number) => Canvas,
): [level: Canvas, around: Canvas] {
  const drawn = (from: Camera, sharpness: number) => {
    const canvas = canvasOf(Math.round(width * sharpness), Math.round(height * sharpness));
    // Both kinds of canvas draw alike, but their types do not say so.
    drawWorld(canvas.getContext("2d") as CanvasRenderingContext2D, density * sharpness, from, {
      ...sketch, speciesAt, grounds, tints, averages, camera,
      darkness: (group) => darkness[group]!,
      pictureOf: (species) => tilesOf(pictures.get(species) ?? "") ?? null,
      frameOf: (species) => (frames.has(species) ? frameTiles(frames.get(species)!) : null),
    });
    return canvas;
  };
  return [drawn(camera, 1), drawn(cover, COARSE)];
}
