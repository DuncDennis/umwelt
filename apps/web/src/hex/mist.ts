import { labOf, lch, type Rgb } from "./color";
import { inTurn } from "./turns";

/** The mist is soft, so a small picture of it is enough. Its sides repeat, so that every species can have a different part. */
const SIDE = 128;
/** How gradually the mist thins out. With 0 it would have hard edges. */
const SOFT = 0.6;
/** How much earlier the middle clears than the border, as a share of all. */
const MIDDLE = 0.3;
/** The mist rises by this share of its height while it dissolves. */
const RISE = 0.16;
/** How far the hue goes to both sides of the colour of the species, in degrees, and how strong light and shadow are. */
const HUES = 26;
const RELIEF = 0.42;
const SHADES = 64;

const smooth = (share: number) => {
  const at = Math.min(1, Math.max(0, share));
  return at * at * (3 - 2 * at);
};
const wrap = (at: number) => ((at % SIDE) + SIDE) % SIDE;

/** A fixed number from 0 to 1 for a point of a grid. */
function chance(x: number, y: number, seed: number): number {
  const value = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453;
  return value - Math.floor(value);
}

/** Soft random hills from 0 to 1. They repeat after 1 in both directions. */
function hills(x: number, y: number, seed: number): number {
  let [sum, all] = [0, 0];
  for (let cells = 3, height = 1; cells <= 12; cells *= 2, height *= 0.42) {
    const [left, top] = [Math.floor(x * cells), Math.floor(y * cells)];
    const [right, down] = [smooth(x * cells - left), smooth(y * cells - top)];
    const at = (dx: number, dy: number) => chance((((left + dx) % cells) + cells) % cells, (((top + dy) % cells) + cells) % cells, seed + cells);
    const [upper, lower] = [at(0, 0) + (at(1, 0) - at(0, 0)) * right, at(0, 1) + (at(1, 1) - at(0, 1)) * right];
    sum += (upper + (lower - upper) * down) * height;
    all += height;
  }
  return sum / all;
}

interface Clouds {
  /** When each point clears: evenly spread from 0 for the first to 1 for the last. */
  order: Float32Array;
  /** Which of the colours it has, from 0 to 1. */
  colour: Float32Array;
}
const clouds: Clouds = { order: new Float32Array(SIDE * SIDE), colour: new Float32Array(SIDE * SIDE) };
/** So many rows of the clouds are there. */
let rows = 0;

/** Adds rows to the clouds. Bending the hills by other hills gives them wisps, as in smoke. */
function addRows(more: number) {
  const { order, colour } = clouds;
  for (const end = Math.min(SIDE, rows + more); rows < end; rows++) {
    for (let column = 0; column < SIDE; column++) {
      const [i, x, y] = [rows * SIDE + column, column / SIDE, rows / SIDE];
      const [bendX, bendY] = [hills(x, y, 1) - 0.5, hills(x, y, 2) - 0.5];
      order[i] = hills(x + bendX * 0.5, y + bendY * 0.5, 3);
      colour[i] = hills(x + bendY * 0.6, y + bendX * 0.6, 4);
    }
  }
  if (rows < SIDE) return;
  // By rank, so that the same amount clears at every moment, and every colour covers the same area.
  for (const field of [order, colour]) {
    const ranked = [...field.keys()].sort((a, b) => field[a]! - field[b]!);
    ranked.forEach((i, rank) => (field[i] = rank / (ranked.length - 1)));
  }
}

function cloudsOnce(): Clouds {
  if (rows < SIDE) addRows(SIDE);
  return clouds;
}

/** Makes the clouds ahead of time in small pieces, so that the first new find does not have to wait for them. */
export async function prepareMist() {
  while (rows < SIDE) await inTurn(() => rows < SIDE && addRows(4));
}

/** How thick the mist is at a point that clears at `order`, from 1 to 0. `open` goes from 0 for all of the mist to 1 for none. */
export const thicknessAt = (order: number, open: number) => 1 - smooth((open * (1 + SOFT) - order) / SOFT);

/** Neighbours of a colour, from a darker one on one side of its hue to a lighter one on the other side. */
export function mistColours(ink: string): Rgb[] {
  const [light, a, b] = labOf(rgbIn(ink));
  const [chroma, hue] = [Math.hypot(a, b), (Math.atan2(b, a) * 180) / Math.PI];
  return Array.from({ length: SHADES }, (_, i) => {
    const side = (i / (SHADES - 1)) * 2 - 1;
    return rgbIn(lch(light + 0.1 * side - 0.03, chroma * (1 - 0.12 * Math.abs(side)), hue + HUES * side));
  });
}
const rgbIn = (css: string) => css.match(/[\d.]+/g)!.slice(0, 3).map(Number) as unknown as Rgb;

const palettes = new Map<string, Rgb[]>();
function paletteOf(ink: string): Rgb[] {
  if (!palettes.has(ink)) palettes.set(ink, mistColours(ink));
  return palettes.get(ink)!;
}

/** The mist takes this many milliseconds to dissolve. */
const OPEN_MS = 1200;

/** Dissolves the mist: draws every moment on the way from 0 to 1. Returns how to stop that. */
export function dissolve(draw: (open: number) => void): () => void {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    draw(1);
    return () => {};
  }
  const start = performance.now();
  let next = requestAnimationFrame(function thin(now) {
    const open = Math.min(1, Math.max(0, (now - start) / OPEN_MS));
    draw(open);
    if (open < 1) next = requestAnimationFrame(thin);
  });
  return () => cancelAnimationFrame(next);
}

let sheet: { canvas: HTMLCanvasElement; image: ImageData } | null = null;

/** The mist in front of a photo as a small picture, which the next call draws over. `seed` picks its part of the clouds. */
export function mistOf(ink: string, seed: number, open: number): HTMLCanvasElement {
  if (!sheet) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = SIDE;
    sheet = { canvas, image: canvas.getContext("2d")!.createImageData(SIDE, SIDE) };
  }
  const { order, colour } = cloudsOnce();
  const { data } = sheet.image;
  const palette = paletteOf(ink);
  const [right, down] = [Math.floor(chance(seed, 1, 0) * SIDE), Math.floor(chance(seed, 2, 0) * SIDE)];
  const rise = open * RISE * SIDE;
  const [whole, part] = [Math.floor(rise), rise - Math.floor(rise)];
  for (let y = 0; y < SIDE; y++) {
    const [row, below, above] = [0, 1, -3].map((dy) => wrap(y + down + whole + dy) * SIDE) as [number, number, number];
    for (let x = 0; x < SIDE; x++) {
      const at = wrap(x + right);
      const here = order[row + at]! + (order[below + at]! - order[row + at]!) * part;
      const away = Math.hypot(x / SIDE - 0.5, y / SIDE - 0.5) * 2;
      const thick = thicknessAt(here * (1 - MIDDLE) + Math.min(1, away) * MIDDLE, open);
      const i = (y * SIDE + x) * 4;
      data[i + 3] = 255 * thick;
      if (thick === 0) continue;
      // Light comes from the upper left, as on the frames. Where the mist gets thin, it glows.
      const slope = here - order[above + wrap(at - 3)]!;
      const lit = 1 + Math.max(-0.3, Math.min(0.3, slope * RELIEF)) + 0.18 * (1 - thick);
      const ink = palette[Math.round(colour[wrap(y + down - whole) * SIDE + at]! * (SHADES - 1))]!;
      data[i] = ink[0] * lit;
      data[i + 1] = ink[1] * lit;
      data[i + 2] = ink[2] * lit;
    }
  }
  sheet.canvas.getContext("2d")!.putImageData(sheet.image, 0, 0);
  return sheet.canvas;
}
