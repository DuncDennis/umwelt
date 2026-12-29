import type { Tier } from "@umwelt/game-core";
import { useEffect, useRef, useState } from "react";
import type { Country, PhotoFile } from "../data/country";
import { defaultPhoto } from "../data/defaultPhoto";
import { mayAdapt, photoUrl } from "../data/photos";
import { loadPixels, type Pixels } from "../host";
import { useApp } from "../ui/app";
import { inkFor, type Rgb } from "./color";
import { FRAME, FRAME_EDGE, frameInk } from "./frame";
import { rings, traceHex, type Cell } from "./grid";

const cache = new Map<number, Promise<Pixels>>();

/** Rings of facets in a large picture. */
export const SHARP = 22;

/**
 * The small photo of a species with readable pixels: the default one of iNaturalist,
 * or the one from our photo file where that may not be adapted or cannot be loaded.
 */
async function find(country: Country, photos: PhotoFile, species: number): Promise<Pixels> {
  const row = species - country.firstSpecies;
  try {
    const photo = await defaultPhoto(country.file.taxa.id[species]!);
    if (photo && mayAdapt(photo)) return await loadPixels(photo.url, row);
  } catch {
    // The photo file has one for nearly every species.
  }
  const url = photoUrl(country, photos, species, "square");
  if (!url) throw new Error("no photo");
  return loadPixels(url, row);
}

/** Rejects when there is no photo. */
function pixelsOf(country: Country, photos: PhotoFile, species: number): Promise<Pixels> {
  if (!cache.has(species)) {
    const loading = find(country, photos, species);
    loading.catch(() => cache.delete(species));
    cache.set(species, loading);
  }
  return cache.get(species)!;
}

const SAMPLES = 2;
/** With fewer rings than this, a dither reads as a pattern and not as a shade. */
const DITHER_FROM = 13;

/** The colours of a photo at each cell of a hexagon with this many rings of facets. */
function see({ image, x, y, size }: Pixels, cells: readonly Cell[], count: number): Rgb[] {
  const side = (2 * count + 1) * SAMPLES * 2;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = side;
  const context = canvas.getContext("2d", { willReadFrequently: true })!;
  context.imageSmoothingQuality = "high";
  context.drawImage(image, x, y, size, size, 0, 0, side, side);
  const { data } = context.getImageData(0, 0, side, side);
  const reach = Math.sqrt(3) * (count + 0.5);
  const half = Math.max(1, Math.round((side / (2 * reach)) * 0.75));
  return cells.map((cell) => {
    const [cx, cy] = [cell.x, cell.y].map((at) => ((at / reach + 1) / 2) * side) as [number, number];
    const sum = [0, 0, 0];
    let seen = 0;
    for (let py = Math.max(0, Math.round(cy - half)); py < Math.min(side, cy + half); py++) {
      for (let px = Math.max(0, Math.round(cx - half)); px < Math.min(side, cx + half); px++) {
        const i = (py * side + px) * 4;
        for (const channel of [0, 1, 2]) sum[channel]! += data[i + channel]!;
        seen++;
      }
    }
    return sum.map((value) => value / Math.max(1, seen)) as unknown as Rgb;
  });
}

/** The facets of the frame around a picture with this many rings. */
const frameCells = (count: number) =>
  rings(count + FRAME).filter(({ q, r }) => Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)) > count);

/** Draws a picture with this many rings of facets, or nothing in its place while `colours` is null, and the frame around it. */
function paint(canvas: HTMLCanvasElement, colours: readonly Rgb[] | null, count: number, frame?: Tier) {
  const context = canvas.getContext("2d")!;
  const side = Math.round(canvas.clientWidth * Math.min(3, devicePixelRatio || 1));
  if (side === 0) return;
  canvas.width = canvas.height = side;
  // One more facet across leaves room for the line around a frame.
  const scale = side / (Math.sqrt(3) * (2 * count + (frame ? 2 * FRAME + 2 : 1)));
  const fill = (cell: Cell, size: number, ink: string) => {
    context.beginPath();
    traceHex(context, side / 2 + cell.x * scale, side / 2 + cell.y * scale, scale * size);
    context.fillStyle = ink;
    context.fill();
  };
  if (colours) rings(count).forEach((cell, i) => fill(cell, count > 14 ? 1.02 : 0.95, inkFor(colours[i]!, cell.q, cell.r, count >= DITHER_FROM)));
  if (!frame) return;
  const around = frameCells(count);
  for (const cell of around) fill(cell, 1.5, FRAME_EDGE);
  for (const cell of around) fill(cell, 1.02, frameInk(frame, cell));
}

/** Paints now and whenever the canvas changes its size, until the returned function is called. */
function keepPainted(canvas: HTMLCanvasElement, draw: () => void): () => void {
  const resized = new ResizeObserver(draw);
  resized.observe(canvas);
  return () => resized.disconnect();
}

/** One facet of a picture that fills a hexagon with a point at the top and corners 1 away from the middle. */
export interface Tile {
  x: number;
  y: number;
  ink: string;
}

/** The picture of a species, for drawing into its own hexagon on the map. */
export async function tilesOf(country: Country, photos: PhotoFile, species: number, count: number): Promise<Tile[]> {
  const pixels = await pixelsOf(country, photos, species);
  // Rings of cells with a point at the top form a hexagon with a flat top, so everything turns by a quarter.
  const cells = rings(count).map((cell) => ({ ...cell, x: -cell.y, y: cell.x }));
  const reach = Math.sqrt(3) * (count + 0.5);
  return see(pixels, cells, count).map((colour, i) => {
    const { x, y, q, r } = cells[i]!;
    return { x: x / reach, y: y / reach, ink: inkFor(colour, q, r, count >= DITHER_FROM) };
  });
}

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

/** The photo of a species as a hexagon of hexagonal pixels, with a frame for its rarity if one is given. */
export function FacetPhoto({ species, rings: count, label, frame }: { species: number; rings: number; label?: string; frame?: Tier }) {
  const { country, photos, t } = useApp();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    let current = true;
    let colours: Rgb[] | null = null;
    const draw = () => canvas.current && paint(canvas.current, colours, count, frame);
    const stop = keepPainted(canvas.current!, draw);
    setMissing(false);
    pixelsOf(country, photos, species).then(
      (pixels) => {
        if (!current) return;
        colours = see(pixels, rings(count), count);
        draw();
      },
      () => current && setMissing(true),
    );
    return () => {
      current = false;
      stop();
    };
  }, [country, photos, species, count, frame]);
  return (
    <span className="facet-photo" role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <canvas ref={canvas} />
      {missing && <small>{t.noPhoto}</small>}
    </span>
  );
}

/** The frame of a tier without a picture, for explaining it. */
export function Frame({ tier }: { tier: Tier }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => keepPainted(canvas.current!, () => canvas.current && paint(canvas.current, null, 4, tier)), [tier]);
  return <span className="facet-photo" aria-hidden="true"><canvas ref={canvas} /></span>;
}
