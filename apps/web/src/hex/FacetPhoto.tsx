import { useEffect, useRef, useState } from "react";
import type { Country, PhotoFile } from "../data/country";
import { defaultPhoto } from "../data/defaultPhoto";
import { mayAdapt, photoUrl } from "../data/photos";
import { loadPixels, type Pixels } from "../host";
import { useAtlas } from "../ui/atlas";
import { inkFor, type Rgb } from "./color";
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
  return fromFile(country, photos, species);
}

/** The photo from our file. It needs no request to the API of iNaturalist. */
async function fromFile(country: Country, photos: PhotoFile, species: number): Promise<Pixels> {
  const url = photoUrl(country, photos, species, "square");
  if (!url) throw new Error("no photo");
  return loadPixels(url, species - country.firstSpecies);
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

function paint(canvas: HTMLCanvasElement, colours: readonly Rgb[], count: number) {
  const context = canvas.getContext("2d")!;
  const side = Math.round(canvas.clientWidth * Math.min(3, devicePixelRatio || 1));
  if (side === 0) return;
  canvas.width = canvas.height = side;
  const scale = side / (Math.sqrt(3) * (2 * count + 1));
  rings(count).forEach((cell, i) => {
    context.beginPath();
    traceHex(context, side / 2 + cell.x * scale, side / 2 + cell.y * scale, scale * (count > 14 ? 1.02 : 0.95));
    context.fillStyle = inkFor(colours[i]!, cell.q, cell.r, count >= DITHER_FROM);
    context.fill();
  });
}

/** One facet of a picture that fills a hexagon with a point at the top and corners 1 away from the middle. */
export interface Tile {
  x: number;
  y: number;
  ink: string;
}

/** The picture of a species, for drawing into its own hexagon on the map. `quick` takes the photo from our file. */
export async function tilesOf(country: Country, photos: PhotoFile, species: number, count: number, quick = false): Promise<Tile[]> {
  const pixels = await (quick ? fromFile : pixelsOf)(country, photos, species);
  // Rings of cells with a point at the top form a hexagon with a flat top, so everything turns by a quarter.
  const cells = rings(count).map((cell) => ({ ...cell, x: -cell.y, y: cell.x }));
  const reach = Math.sqrt(3) * (count + 0.5);
  return see(pixels, cells, count).map((colour, i) => {
    const { x, y, q, r } = cells[i]!;
    return { x: x / reach, y: y / reach, ink: inkFor(colour, q, r, count >= DITHER_FROM) };
  });
}

/** The photo of a species as a hexagon of hexagonal pixels. */
export function FacetPhoto({ species, rings: count, label }: { species: number; rings: number; label?: string }) {
  const { country, photos } = useAtlas();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    let current = true;
    let stop = () => {};
    setMissing(false);
    pixelsOf(country, photos, species).then(
      (pixels) => {
        if (!current || !canvas.current) return;
        const colours = see(pixels, rings(count), count);
        const draw = () => canvas.current && paint(canvas.current, colours, count);
        const resized = new ResizeObserver(draw);
        resized.observe(canvas.current);
        stop = () => resized.disconnect();
      },
      () => current && setMissing(true),
    );
    return () => {
      current = false;
      stop();
    };
  }, [country, photos, species, count]);
  return (
    <span className="facet-photo" role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <canvas ref={canvas} />
      {missing && <small>No photo</small>}
    </span>
  );
}
