import { lch } from "../hex/color";
import { CORNERS, traceHex } from "../hex/grid";
import type { Tile } from "../hex/FacetPhoto";
import type { Camera } from "./camera";
import { STEPS, X, Y, cellsWithin } from "./grid";
import { DEEP, type Layout } from "./layout";
import { FOUND, LOCKED, OPEN, OUTSIDE, STRIPES, shade, type Ground, type Tints } from "./light";
import { hills } from "./noise";

export const INK = "#190b26";
const SEA = lch(0.27, 0.065, 282);
/** The sea gets lighter in steps towards the coast, like the depth lines of a chart. */
const SHALLOWS = [0, 0.56, 0.47, 0.47, 0.4, 0.4, 0.4, 0.345, 0.345, 0.345, 0.345, 0.305, 0.305].map((light) =>
  lch(light, 0.06 + light * 0.05, 262 + (0.56 - light) * 60));
const SURF = lch(0.4, 0.075, 275);
/** Land outside the open group is only a shadow on the sea. */
const AWAY = lch(0.305, 0.045, 288);

export interface Scene {
  layout: Layout;
  camera: Camera;
  /** The ground of each species. */
  grounds: readonly Ground[];
  glow: Uint8Array;
  /** Steps from each cell to the focus. The sea is shallow only around the focus. */
  depth: Uint8Array;
  /** How finely each species may be drawn, see patchesOf. */
  patches: Int32Array;
  tints: Tints;
  /** The average colour of each group. */
  averages: Tints;
  /** How dark a locked group inside an unlocked region is, see darknessOf. */
  darkness: (group: number) => number;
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
  /** Whether the player found the species. With the test button, species are unlocked without a find and get no dot. */
  isFind: (species: number) => boolean;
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
  { layout: { speciesAt }, depth, camera, grounds, glow, patches, tints, averages, darkness, branch, twig, single, pictureSize, pictureOf, isFind }: Scene,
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
  const outside: number[] = [];
  const waters: number[][] = SHALLOWS.map(() => []);
  const surf: number[] = [];
  for (const cell of cells) {
    const species = speciesAt[cell]!;
    if (species >= 0 && glow[species] === OUTSIDE) outside.push(cell);
    else if (species >= 0) land.push(cell);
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
  fill(AWAY, outside, tile);

  /** Areas of one flat colour, by their group. */
  const flat = new Map<number, { style: string; cells: number[] }>();
  const locked: number[] = [];
  const batches = new Map<string, { style: string; shine: string; cells: number[] }>();
  for (const cell of land) {
    const species = speciesAt[cell]!;
    const ground = grounds[species]!;
    const patch = patches[species]!;
    if (patch !== species || glow[species] === LOCKED) {
      // A locked group is one flat area, at any depth, so that the map is only as fine as what is unlocked.
      if (!flat.has(patch)) {
        const dark = glow[species] === LOCKED ? 1 : darkness(patch);
        flat.set(patch, { style: shade(ground, LOCKED, averages.hue[patch]!, averages.light[patch]!, dark), cells: [] });
      }
      flat.get(patch)!.cells.push(cell);
      if (glow[species] === LOCKED) locked.push(cell);
      continue;
    }
    const [x, y] = [X[cell]!, Y[cell]!];
    const hue = Math.round(tints.hue[species]!);
    // Light from the upper left on hills gives the land its relief.
    const slope = hills(x / 13, y / 13, 81) - hills((x - 2) / 13, (y - 2) / 13, 81);
    const relief = Math.max(-1, Math.min(1, Math.round(slope * 6)));
    const lift = Math.round((tints.light[species]! + relief * 0.008) * 1000) / 1000;
    const key = `${ground.hue}/${hue}/${lift}`;
    let batch = batches.get(key);
    if (!batch) {
      batch = { style: shade(ground, OPEN, hue, lift), shine: shade(ground, OPEN, hue, lift + 0.05), cells: [] };
      batches.set(key, batch);
    }
    batch.cells.push(cell);
  }
  for (const { style, shine, cells: batch } of batches.values()) {
    fill(style, batch, pixels < 3 ? 0.96 : 0.94);
    if (pixels >= 5) fill(shine, batch, 0.4, 0.26);
  }

  // Without gaps between the hexagons, so that no grid shows.
  for (const { style, cells: batch } of flat.values()) fill(style, batch, 1.03);
  drawStripes(context, density, () => locked.forEach((cell) => traceHex(context, X[cell]!, Y[cell]!, 1.03)));

  const outline = (group: (cell: number) => number, style: string, width: number, coast = false) => {
    context.beginPath();
    for (const cell of land) {
      const own = group(cell);
      if (own < 0) continue;
      for (let i = 0; i < 6; i++) {
        const next = cell + STEPS[i]!;
        const sea = speciesAt[next]! < 0;
        if (sea !== coast) continue;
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
  for (const cell of land) {
    const species = speciesAt[cell]!;
    if (glow[species] !== FOUND) continue;
    const tiles = pictureOf(species);
    if (tiles) {
      pictures.push([cell, tiles]);
      continue;
    }
    if (!isFind(species)) continue;
    fill(INK, [cell], dot + 1.2 / pixels);
    fill(shade(grounds[species]!, FOUND, 0), [cell], dot);
  }
  for (const [cell, tiles] of pictures) {
    fill(INK, [cell], pictureSize * 0.97);
    drawPicture(context, tiles, X[cell]!, Y[cell]!, pictureSize * 0.9);
  }
}

/** Diagonal stripes of the same width at every zoom level, on the area that `trace` draws. */
function drawStripes(context: CanvasRenderingContext2D, density: number, trace: () => void) {
  const { width, height } = context.canvas;
  context.save();
  context.beginPath();
  trace();
  context.clip();
  context.resetTransform();
  context.beginPath();
  // The stripes lean by 45 degrees, so they are further apart along the edge than across.
  for (let x = 0; x < width + height; x += STRIPES.apart * Math.SQRT2 * density) {
    context.moveTo(x, 0);
    context.lineTo(x - height, height);
  }
  context.strokeStyle = STRIPES.ink;
  context.lineWidth = STRIPES.width * density;
  context.stroke();
  context.restore();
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
