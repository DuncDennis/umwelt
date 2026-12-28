import { lch } from "../hex/color";
import { CORNERS, traceHex } from "../hex/grid";
import type { Tile } from "../hex/FacetPhoto";
import type { Camera } from "./camera";
import { STEPS, X, Y, cellsWithin } from "./grid";
import { DEEP, type Layout } from "./layout";
import { FOUND, LOCKED, OPEN, shade, type Ground, type Tints } from "./light";
import { hills } from "./noise";

export const INK = "#190b26";
const SEA = lch(0.27, 0.065, 282);
/** The sea gets lighter in steps towards the coast, like the depth lines of a chart. */
const SHALLOWS = [0, 0.56, 0.47, 0.47, 0.4, 0.4, 0.4, 0.345, 0.345, 0.345, 0.345, 0.305, 0.305].map((light) =>
  lch(light, 0.06 + light * 0.05, 262 + (0.56 - light) * 60));
/** Where a hidden species lies. */
const SUNK = lch(0.31, 0.07, 280);
const SURF = lch(0.4, 0.075, 275);

export interface Scene {
  layout: Layout;
  camera: Camera;
  /** The ground of each species. */
  grounds: readonly Ground[];
  glow: Uint8Array;
  /** The region of each species, see regionsOf. */
  land: Int32Array;
  tints: Tints;
  /** The branch of the focus that each cell belongs to, or -1 outside the focus. */
  branch: Int32Array;
  /** The next smaller group of each cell. */
  twig: Int32Array;
  /** Whether all branches are species. */
  single: boolean;
  /** From the middle of a picture to a corner, with 1 for a hexagon of the map. */
  pictureSize: number;
  /** Null while the picture loads, and when finds are shown as white dots. */
  pictureOf: (species: number) => Tile[] | null;
}

/** Fits the context to a camera, so that drawing uses the units of the world. Returns the pixels per unit. */
export function aim(context: CanvasRenderingContext2D, camera: Camera): number {
  const { width, height } = context.canvas;
  const scale = width / 2 / camera.reach;
  context.setTransform(scale, 0, 0, scale, width / 2 - camera.x * scale, height / 2 - camera.y * scale);
  return scale;
}

function visible({ x, y, reach }: Camera, { width, height }: HTMLCanvasElement): number[] {
  const tall = (reach * height) / width;
  return cellsWithin(x - reach - 1, x + reach + 1, y - tall - 1, y + tall + 1);
}

export function drawWorld(
  context: CanvasRenderingContext2D,
  density: number,
  { layout: { speciesAt, depth }, camera, grounds, glow, land: regions, tints, branch, twig, single, pictureSize, pictureOf }: Scene,
) {
  context.fillStyle = SEA;
  context.fillRect(0, 0, context.canvas.width, context.canvas.height);
  /** CSS pixels per unit. */
  const pixels = aim(context, camera) / density;
  const cells = visible(camera, context.canvas);

  const fill = (style: string, batch: readonly number[], size: number, shift = 0) => {
    context.beginPath();
    for (const cell of batch) traceHex(context, X[cell]! - shift * 0.75, Y[cell]! - shift, size);
    context.fillStyle = style;
    context.fill();
  };

  // Hexagons of one colour are filled together, which is what makes this many of them fast.
  const land: number[] = [];
  const waters: number[][] = SHALLOWS.map(() => []);
  const surf: number[] = [];
  const sunk: number[] = [];
  for (const cell of cells) {
    if (speciesAt[cell]! >= 0) land.push(cell);
    else if (depth[cell] === 0) sunk.push(cell);
    else {
      const [x, y] = [X[cell]!, Y[cell]!];
      const near = depth[cell]! + Math.round(1.2 * hills(x / 7, y / 7, 71));
      if (depth[cell]! < DEEP && near < DEEP) waters[Math.max(1, near)]!.push(cell);
      else if (hills(x / 16, y / 2.2, 72) > 0.52) surf.push(cell);
    }
  }
  const tile = pixels < 5 ? 1.02 : 0.95;
  waters.forEach((batch, near) => fill(SHALLOWS[near]!, batch, tile));
  fill(SURF, surf, 0.8);
  fill(SUNK, sunk, tile);

  const batches = new Map<string, { style: string; shine: string; cells: number[] }>();
  for (const cell of land) {
    const species = speciesAt[cell]!;
    const [x, y] = [X[cell]!, Y[cell]!];
    const ground = grounds[species]!;
    const locked = glow[species] === LOCKED;
    // A locked region has a single colour, so that it does not show what is inside.
    const tinted = locked ? regions[species]! : species;
    const hue = Math.round(tints.hue[tinted]!);
    // Light from the upper left on hills gives the land its relief.
    const slope = hills(x / 13, y / 13, 81) - hills((x - 2) / 13, (y - 2) / 13, 81);
    const relief = Math.max(-1, Math.min(1, Math.round(slope * 6)));
    const lift = Math.round((tints.light[tinted]! * (locked ? 0.5 : 1) + relief * 0.008 - (branch[cell]! >= 0 ? 0 : locked ? 0.04 : 0.13)) * 1000) / 1000;
    const own = locked ? LOCKED : OPEN;
    const key = `${ground.hue}/${own}/${hue}/${lift}`;
    let batch = batches.get(key);
    if (!batch) {
      batch = { style: shade(ground, own, hue, lift), shine: shade(ground, own, hue, lift + 0.05), cells: [] };
      batches.set(key, batch);
    }
    batch.cells.push(cell);
  }
  for (const { style, shine, cells: batch } of batches.values()) {
    fill(style, batch, pixels < 3 ? 0.96 : 0.94);
    if (pixels >= 5) fill(shine, batch, 0.4, 0.26);
  }

  const outline = (group: (cell: number) => number, style: string, width: number, coast = false) => {
    context.beginPath();
    for (const cell of land) {
      const own = group(cell);
      if (own < 0) continue;
      for (let i = 0; i < 6; i++) {
        const next = cell + STEPS[i]!;
        const sea = speciesAt[next]! < 0;
        // Hidden species leave no coast, or the map would be full of lines.
        if (sea !== coast || (sea && depth[next] === 0)) continue;
        if (!sea && (group(next) === own || (group(next) >= 0 && next < cell))) continue;
        const [a, b] = [CORNERS[i]!, CORNERS[(i + 1) % 6]!];
        context.moveTo(X[cell]! + a[0], Y[cell]! + a[1]);
        context.lineTo(X[cell]! + b[0], Y[cell]! + b[1]);
      }
    }
    context.strokeStyle = style;
    context.lineWidth = width;
    context.lineCap = "round";
    context.stroke();
  };
  outline((cell) => (glow[speciesAt[cell]!] === LOCKED ? -1 : twig[cell]!), `${INK}aa`, Math.max(0.7 / pixels, 0.14));
  // Single species need no border between them, only one around their group.
  outline((cell) => branch[cell]!, INK, single ? 0.16 : Math.max(1.6 / pixels, 0.36));
  if (single) outline((cell) => Math.min(branch[cell]!, 0), INK, 0.36);
  outline(() => 0, INK, Math.max(1.1 / pixels, 0.2), true);

  // Finds come last. From afar they are drawn larger, like the towns on a map, or they would be too small to see.
  const dot = Math.max(0.8, 2.6 / pixels);
  const pictures: [cell: number, tiles: Tile[]][] = [];
  // The photo asked for last arrives first, so the neighbours of the focus go before it.
  const finds = land.filter((cell) => glow[speciesAt[cell]!] === FOUND);
  for (const cell of [...finds.filter((cell) => branch[cell]! < 0), ...finds.filter((cell) => branch[cell]! >= 0)]) {
    const species = speciesAt[cell]!;
    const tiles = pictureOf(species);
    if (tiles) {
      pictures.push([cell, tiles]);
      continue;
    }
    context.globalAlpha = branch[cell]! < 0 ? 0.55 : 1;
    fill(INK, [cell], dot + 1.2 / pixels);
    fill(shade(grounds[species]!, FOUND, 0), [cell], dot);
  }
  for (const [cell, tiles] of pictures) {
    context.globalAlpha = branch[cell]! < 0 ? 0.55 : 1;
    fill(INK, [cell], pictureSize * 0.97);
    drawPicture(context, tiles, X[cell]!, Y[cell]!, pictureSize * 0.9);
  }
  context.globalAlpha = 1;
}

function drawPicture(context: CanvasRenderingContext2D, tiles: readonly Tile[], x: number, y: number, size: number) {
  const rings = (Math.sqrt(12 * tiles.length - 3) - 3) / 6;
  const reach = (size / (Math.sqrt(3) * (rings + 0.5))) * 1.02;
  for (const tile of tiles) {
    context.beginPath();
    CORNERS.forEach(([dx, dy], i) => {
      const [px, py] = [x + tile.x * size - dy * reach, y + tile.y * size + dx * reach];
      if (i === 0) context.moveTo(px, py);
      else context.lineTo(px, py);
    });
    context.fillStyle = tile.ink;
    context.fill();
  }
}

/** Lights up a region while the pointer is on it. */
export function drawRegion(context: CanvasRenderingContext2D, density: number, camera: Camera, outline: Path2D) {
  const pixels = aim(context, camera) / density;
  context.fillStyle = "#fff8e62e";
  context.fill(outline, "evenodd");
  context.lineJoin = "round";
  context.strokeStyle = "#fff8e6";
  context.lineWidth = Math.max(2 / pixels, 0.14);
  context.stroke(outline);
}
