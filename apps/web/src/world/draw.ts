import type { Tier } from "@umwelt/game-core";
import { lch } from "../hex/color";
import { drawFrame, insideFrame } from "../hex/frame";
import { CORNERS, traceHex } from "../hex/grid";
import { ROUND, rounded } from "../hex/round";
import type { Camera } from "./camera";
import { STEPS, X, Y, cellsWithin } from "./grid";
import { DEEP } from "./layout";
import { FOUND, LOCKED, OPEN, OUTSIDE, SPORES, shade, type Ground, type Tints } from "./light";
import { hills } from "./noise";
import type { Scene } from "./scene";

/** The sea gets lighter in steps towards the coast, like the depth lines of a chart. */
const STEPS_OUT = [0, 1, 0.69, 0.69, 0.45, 0.45, 0.45, 0.26, 0.26, 0.26, 0.26, 0.12, 0.12];
/** Lightness, chroma and hue of the deep sea and of the water at the coast, by day and by night. */
const SEA = [{ deep: [0.5, 0.052, 178], shore: [0.72, 0.055, 160] }, { deep: [0.215, 0.028, 180], shore: [0.4, 0.05, 165] }] as const;
export const WATER = SEA.map(({ deep: [light, chroma, hue], shore }, night) => {
  const mix = (share: number) => lch(light + (shore[0] - light) * share, chroma + (shore[1] - chroma) * share, hue + (shore[2] - hue) * share);
  return {
    sea: mix(0), shallows: STEPS_OUT.map(mix),
    /** Between the hexagons of the sea. */
    gaps: mix(0.4),
    surf: lch(light + (night ? 0.13 : 0.06), chroma + 0.01, hue - 6),
    /** Land outside the open group is only a shadow on the sea. */
    away: lch(light + (night ? 0.035 : -0.05), chroma * 0.7, hue + 6),
  };
});
/** The dark line around land and finds, and the ground below the species of a genus. */
const INK = "#131c10";

/** The outline of a hexagon, 1 from its middle to where a corner would be. */
const OUTLINE = rounded(CORNERS, 5);
/** Without closePath for the same reason as traceHex. */
export function traceTile(context: CanvasRenderingContext2D, x: number, y: number, size: number) {
  OUTLINE.forEach(([dx, dy], i) => (i === 0 ? context.moveTo(x + dx * size, y + dy * size) : context.lineTo(x + dx * size, y + dy * size)));
}

/** The least width of the line around land. */
const EDGE = 0.24;
/** The size of a hexagon with round corners on the map. The gap around it is the same everywhere. */
export const TILE = 0.95;
/** From the middle of a hexagon to the corner of its frame. The rest is the dark line around it. */
const FRAMED = 0.93;

/**
 * From the middle of the picture of a find to a corner, with 1 for a hexagon of the map. In a frame it fills that.
 * `pixels` is that of CSS pixels per unit.
 */
export const portraitSize = (framed: boolean, pixels: number) => (framed ? FRAMED * insideFrame(FRAMED * pixels) : 0.94);

/** Everything that the drawing depends on. */
export interface Picture extends Omit<Scene, "regions"> {
  /** The species on each cell, or -1 at sea. */
  speciesAt: Int32Array;
  /** The view that the drawing is made for. It decides how thick lines are and what is large enough to show. */
  camera: Camera;
  /** The ground of each species. */
  grounds: readonly Ground[];
  glow: Uint8Array;
  /** The colours for the dark mode. */
  dark: boolean;
  /** How finely each species may be drawn, see patchesOf. */
  patches: Int32Array;
  tints: Tints;
  /** The average colour of each group. */
  averages: Tints;
  /** How dark a locked group inside an unlocked region is, see darknessOf. */
  darkness: (group: number) => number;
  /** Null while the picture loads, and when finds are shown as white dots. */
  pictureOf: (species: number) => ImageBitmap | null;
  /** The frame for the rarity of a species, or null where none shows. */
  frameOf: (species: number) => Tier | null;
}

/** Fits the context to a camera, so that drawing uses the units of the world. Returns the pixels per unit. */
function aim(context: CanvasRenderingContext2D, camera: Camera): number {
  const { width, height } = context.canvas;
  const scale = width / 2 / camera.reach;
  context.setTransform(scale, 0, 0, scale, width / 2 - camera.x * scale, height / 2 - camera.y * scale);
  return scale;
}

function visible({ x, y, reach }: Camera, { width, height }: { width: number; height: number }): number[] {
  const tall = (reach * height) / width;
  return cellsWithin(x - reach - 1, x + reach + 1, y - tall - 1, y + tall + 1);
}

/** The surroundings of a drawing reach under its edge by this share of its width. */
const BLEND = 0.02;

/**
 * Draws the world as seen from `from`. That is the camera of the picture, or one that sees more. Then the picture is
 * the same, only smaller, and its middle stays empty, because the drawing from its own camera covers that.
 */
export function drawWorld(
  context: CanvasRenderingContext2D,
  density: number,
  from: Camera,
  { speciesAt, depth, camera, grounds, glow, patches, tints, averages, darkness, branch, twig, single, dark, pictureOf, frameOf }: Picture,
) {
  const water = WATER[dark ? 1 : 0]!;
  context.fillStyle = water.sea;
  context.fillRect(0, 0, context.canvas.width, context.canvas.height);
  aim(context, from);
  /** CSS pixels per unit in the intended view. */
  const pixels = context.canvas.width / 2 / camera.reach / density;
  const inside = (axis: number, middle: number, half: number) => Math.abs(axis - middle) < half - 2 * BLEND * camera.reach - 2;
  const tall = (camera.reach * context.canvas.height) / context.canvas.width;
  const cells = visible(from, context.canvas)
    .filter((cell) => from === camera || !(inside(X[cell]!, camera.x, camera.reach) && inside(Y[cell]!, camera.y, tall)));

  /** The same in this drawing. The coarse one of the surroundings shows far more of the world. */
  const seen = (pixels * camera.reach) / from.reach;
  // From afar nobody sees the round corners, and a plain hexagon is drawn far faster. Then there are no gaps in the sea either.
  const near = seen >= 3.2;
  const net = near && pixels >= 5;
  const trace = near ? traceTile : traceHex;
  /** A size above 1 is for an area without gaps. */
  const fill = (style: string, batch: readonly number[], size: number, shift = 0) => {
    context.beginPath();
    for (const cell of batch) (size > 1 ? traceHex : trace)(context, X[cell]! - shift * 0.75, Y[cell]! - shift, size);
    context.fillStyle = style;
    context.fill();
  };

  // Hexagons of one colour are filled together, which is what makes this many of them fast.
  const land: number[] = [];
  const outside: number[] = [];
  const waters: number[][] = STEPS_OUT.map(() => []);
  const surf: number[] = [];
  const deep: number[] = [];
  for (const cell of cells) {
    const species = speciesAt[cell]!;
    if (species >= 0 && glow[species] === OUTSIDE) outside.push(cell);
    else if (species >= 0) land.push(cell);
    else {
      const [x, y] = [X[cell]!, Y[cell]!];
      const out = depth[cell]! + Math.round(1.2 * hills(x / 7, y / 7, 71));
      if (depth[cell]! < DEEP && out < DEEP) waters[Math.max(1, out)]!.push(cell);
      else {
        deep.push(cell);
        if (hills(x / 16, y / 2.2, 72) > 0.52) surf.push(cell);
      }
    }
  }
  if (net) {
    // One net of the same colour lies between all tiles around the land.
    context.fillStyle = water.gaps;
    context.fillRect(from.x - from.reach * 2, from.y - from.reach * 4, from.reach * 4, from.reach * 8);
    fill(water.sea, deep, TILE);
  }
  waters.forEach((batch, out) => fill(water.shallows[out]!, batch, net ? TILE : 1.02));
  fill(water.surf, surf, 0.8);
  fill(water.away, outside, net ? TILE : 1.02);

  /** Areas of one flat colour, by their group. */
  const flat = new Map<number, { style: string; cells: number[] }>();
  const locked: number[] = [];
  const batches = new Map<string, { style: string; shine: string; wall: string; cells: number[] }>();
  for (const cell of land) {
    const species = speciesAt[cell]!;
    const ground = grounds[species]!;
    const patch = patches[species]!;
    if (patch !== species || glow[species] === LOCKED) {
      // A locked group is one flat area, at any depth, so that the map is only as fine as what is unlocked.
      if (!flat.has(patch)) {
        const dim = glow[species] === LOCKED ? 1 : darkness(patch);
        flat.set(patch, { style: shade(ground, LOCKED, averages.hue[patch]!, averages.light[patch]!, averages.chroma[patch]!, dim), cells: [] });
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
    const rich = tints.chroma[species]!;
    const key = `${ground.hue}/${hue}/${lift}/${rich}`;
    let batch = batches.get(key);
    if (!batch) {
      batch = { style: shade(ground, OPEN, hue, lift, rich), shine: shade(ground, OPEN, hue, lift + 0.05, rich), wall: shade(ground, OPEN, hue, lift - 0.13, rich - 0.02), cells: [] };
      batches.set(key, batch);
    }
    batch.cells.push(cell);
  }
  // Where every region is one species, each has a tile of its own on dark ground, whether it is locked or not.
  if (single) fill(INK, land, 1.02);
  // Elsewhere the gaps between the round corners have a darker tone of the land.
  else for (const { wall, cells: batch } of batches.values()) fill(wall, batch, 1.03);
  for (const { style, shine, cells: batch } of batches.values()) {
    fill(style, batch, single ? FRAMED : TILE);
    if (pixels >= 5 && seen >= 2) fill(shine, batch, 0.4, 0.26);
  }

  // Without gaps between the hexagons, so that no grid shows.
  for (const { style, cells: batch } of flat.values()) fill(style, batch, single ? FRAMED : 1.03);
  drawSpores(context, (density * camera.reach) / from.reach, () => locked.forEach((cell) => (single ? trace : traceHex)(context, X[cell]!, Y[cell]!, single ? FRAMED : 1.03)));

  const shown = (cell: number) => speciesAt[cell]! >= 0 && glow[speciesAt[cell]!] !== OUTSIDE;
  /** Lines on the sides that `parts` picks from. It gets the cells on both sides, of which only the first is sure to be land in sight. */
  const outline = (parts: (cell: number, next: number) => boolean, style: string, width: number) => {
    context.beginPath();
    traceSides(context, land, parts, seen >= 2);
    strokeLines(context, style, width);
  };
  /** Each side between two groups once. */
  const border = (group: (cell: number) => number) => (cell: number, next: number) => {
    if (!shown(next)) return false;
    const [own, other] = [group(cell), group(next)];
    return own !== other && own >= 0 && !(other >= 0 && next < cell);
  };
  // The line around all land in sight is equally wide at the sea and at the shadow of other land.
  const coast = () => outline((_, next) => !shown(next), INK, Math.max(1.1 / pixels, EDGE));
  if (single) coast();
  // Finds may cover the borders of the smaller groups, but not those of the open level, see below.
  else outline(border((cell) => (glow[speciesAt[cell]!] === LOCKED ? -1 : twig[cell]!)), `${INK}aa`, Math.max(0.7 / pixels, 0.14));

  // None of the finds is larger than its hexagon. From afar it is white up to the edge, or it would be too small to see.
  const dot = Math.max(0.8, Math.min(0.94, 2.6 / pixels));
  const pictures: [cell: number, picture: ImageBitmap][] = [];
  for (const cell of land) {
    const species = speciesAt[cell]!;
    if (glow[species] !== FOUND) continue;
    const picture = pictureOf(species);
    if (picture) {
      pictures.push([cell, picture]);
      continue;
    }
    // Among other finds it needs no dark ring to stand out, and many rings would look like borders.
    const size = STEPS.every((step) => !shown(cell + step) || glow[speciesAt[cell + step]!] === FOUND) ? TILE : dot;
    fill(INK, [cell], Math.min(1, size + 1.2 / pixels));
    fill(shade(grounds[species]!, FOUND, 0), [cell], size);
  }
  context.imageSmoothingQuality = "high";
  for (const [cell, picture] of pictures) {
    const size = portraitSize(frameOf(speciesAt[cell]!) !== null, pixels);
    context.drawImage(picture, X[cell]! - size, Y[cell]! - size, 2 * size, 2 * size);
  }
  // Where finds lie side by side, only these lines still tell the regions apart. Single species need none, because each has its own tile.
  if (!single) {
    outline(border((cell) => branch[cell]!), INK, Math.max(1.6 / pixels, EDGE));
    coast();
  }
  for (const cell of land) {
    const tier = frameOf(speciesAt[cell]!);
    if (tier) drawFrame(context, tier, X[cell]!, Y[cell]!, FRAMED, false, 1 / pixels);
  }
}

/** Traces the sides of these hexagons that `parts` picks, with round corners if they are large enough for that to show. */
function traceSides(context: CanvasRenderingContext2D, cells: readonly number[], parts: (cell: number, next: number) => boolean, round: boolean) {
  const segments: Segment[] = [];
  for (const cell of cells) {
    for (let i = 0; i < 6; i++) {
      const next = cell + STEPS[i]!;
      if (!parts(cell, next)) continue;
      const [a, b] = [CORNERS[i]!, CORNERS[(i + 1) % 6]!];
      segments.push([X[cell]! + a[0], Y[cell]! + a[1], X[cell]! + b[0], Y[cell]! + b[1]]);
    }
  }
  if (round) soften(context, segments);
  else for (const [ax, ay, bx, by] of segments) {
    context.moveTo(ax, ay);
    context.lineTo(bx, by);
  }
}

export function strokeLines(context: CanvasRenderingContext2D, style: string, width: number) {
  context.strokeStyle = style;
  context.lineWidth = width;
  context.lineCap = context.lineJoin = "round";
  context.stroke();
}

/**
 * The lines around the branches of the open group, over the lights of a tag. These would cover the lines of the map.
 * They are a little wider here, because the land beside them is dark. `pixels` is that of CSS pixels per unit.
 */
export function drawBranchLines(context: CanvasRenderingContext2D, { branch, regions }: Scene, pixels: number) {
  context.beginPath();
  // Each side between two branches once
  traceSides(context, regions.flatMap(({ cells }) => cells), (cell, next) => branch[next] !== branch[cell] && !(branch[next]! >= 0 && next < cell), pixels >= 2);
  strokeLines(context, INK, Math.max(2.2 / pixels, 1.3 * EDGE));
}

export type Segment = [fromX: number, fromY: number, toX: number, toY: number];

/** Draws borders with the same round corners as the hexagons. Where three borders meet, they stay straight. */
export function soften(context: CanvasRenderingContext2D, segments: readonly Segment[]) {
  const corners = new Map<number, { x: number; y: number; middles: [number, number][] }>();
  for (const [ax, ay, bx, by] of segments) {
    const middle: [number, number] = [(ax + bx) / 2, (ay + by) / 2];
    for (const [x, y] of [[ax, ay], [bx, by]] as const) {
      const key = Math.round(x * 4) * 100_000 + Math.round(y * 4);
      const corner = corners.get(key);
      if (corner) corner.middles.push(middle);
      else corners.set(key, { x, y, middles: [middle] });
    }
  }
  for (const { x, y, middles } of corners.values()) {
    if (middles.length === 2) {
      const [from, to] = middles.map(([mx, my]) => [x + (mx - x) * ROUND, y + (my - y) * ROUND] as const) as [readonly [number, number], readonly [number, number]];
      context.moveTo(...middles[0]!);
      context.lineTo(...from);
      context.quadraticCurveTo(x, y, ...to);
      context.lineTo(...middles[1]!);
    } else for (const middle of middles) {
      context.moveTo(...middle);
      context.lineTo(x, y);
    }
  }
}

/** Scattered dots of the same size at every zoom level, on the area that `trace` draws. `unit` is the size of a CSS pixel. */
function drawSpores(context: CanvasRenderingContext2D, unit: number, trace: () => void) {
  const { width, height } = context.canvas;
  context.save();
  context.beginPath();
  trace();
  context.clip();
  context.resetTransform();
  if (unit < 0.6) {
    // In the coarse surroundings the dots would be too small to see and too many to draw. This is as dark on average.
    context.fillStyle = "#0000001a";
    context.fillRect(0, 0, width, height);
  } else {
    // In rows that are offset, each dot a little out of place and of another size, so that no line shows.
    const [apart, rows] = [SPORES.apart * unit, SPORES.apart * 0.86 * unit];
    context.beginPath();
    for (let row = 0; row * rows < height + apart; row++) {
      for (let column = -1; column * apart < width + apart; column++) {
        const x = (column + (row % 2) / 2) * apart + 2 * unit * Math.sin(row * 5.1 + column);
        const y = row * rows + 2 * unit * Math.cos(column * 3.7 + row);
        const size = unit * (SPORES.size + SPORES.differ * Math.sin(column * 12.9 + row * 78.2));
        context.moveTo(x + size, y);
        context.arc(x, y, size, 0, 2 * Math.PI);
      }
    }
    context.fillStyle = SPORES.ink;
    context.fill();
  }
  context.restore();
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
