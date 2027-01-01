import { lch } from "../hex/color";
import { CORNERS, traceHex } from "../hex/grid";
import type { Camera } from "../world/camera";
import { TILE, WATER, soften, strokeLines, traceTile, type Segment } from "../world/draw";
import { hills } from "../world/noise";
import { AROUND, REGIONS, X, Y, beside, outlineOf, partsOf, regionAt, rowsWithin, type Area } from "./land";

const INK = "#131c10";
const LIT = "#fff8e6";
const WIDTH = Math.sqrt(3);
/** Hexagons with fewer CSS pixels from the middle to a corner are drawn as stripes, because there nobody sees their shape. */
const SHAPED_FROM = 2.6;

/** Lightness, chroma and hue of land with a challenge, without one, and outside the open area. */
const GROUND = {
  busy: [0.665, 0.115, 128],
  quiet: [0.545, 0.058, 138],
  outside: [0.42, 0.034, 145],
} as const;
type Ground = keyof typeof GROUND;
/** Neighbours differ a little in lightness and hue, in steps from -2 to 2. */
const shadeOf = (part: number) => ((part * 7) % 5) - 2;
/** Light from the upper left on hills, also in steps from -2 to 2. */
const reliefAt = once(() => X.map((x, cell) => {
  if (regionAt[cell]! < 0) return 0;
  const slope = hills(x / 21, Y[cell]! / 21, 81) - hills((x - 3) / 21, (Y[cell]! - 3) / 21, 81);
  return Math.max(-2, Math.min(2, Math.round(slope * 7)));
}));
/** The colour of a hexagon and that of the gaps around it. */
const colourOf = (ground: Ground, step: number, relief: number): [string, string] => {
  const [light, chroma, hue] = GROUND[ground];
  const at = light + step * (ground === "outside" ? 0.006 : 0.014) + relief * 0.01;
  return [lch(at, chroma, hue - step * 4), lch(at - 0.1, chroma, hue - step * 4)];
};

/** All sides between two states of a country, and those around the countries. */
const borders = once(() => {
  const country = REGIONS.map((id) => id.split("-")[0]);
  const [states, countries]: [Segment[], Segment[]] = [[], []];
  regionAt.forEach((region, cell) => {
    if (region < 0) return;
    for (let i = 0; i < 6; i++) {
      const next = beside(cell, i);
      const other = regionAt[next]!;
      if (other === region || (other >= 0 && next < cell)) continue;
      (country[region] === country[other] ? states : countries).push(sideOf(cell, i));
    }
  });
  return { states, countries };
});

function sideOf(cell: number, i: number): Segment {
  const [a, b] = [CORNERS[i]!, CORNERS[(i + 1) % 6]!];
  return [X[cell]! + a[0], Y[cell]! + a[1], X[cell]! + b[0], Y[cell]! + b[1]];
}

function once<T>(work: () => T): () => T {
  let result: { value: T } | null = null;
  return () => (result ??= { value: work() }).value;
}

/**
 * Draws the map of an open area as seen from `from`. That is its own camera, or one that sees more. Then the picture is
 * the same, only smaller. `density` is that of device pixels per CSS pixel.
 */
export function drawLand(context: CanvasRenderingContext2D, density: number, from: Camera, camera: Camera, areas: readonly Area[], open: number, dark: boolean) {
  const { width, height } = context.canvas;
  const water = WATER[dark ? 1 : 0]!;
  context.resetTransform();
  context.fillStyle = water.sea;
  context.fillRect(0, 0, width, height);
  const scale = width / 2 / from.reach;
  context.setTransform(scale, 0, 0, scale, width / 2 - from.x * scale, height / 2 - from.y * scale);
  /** CSS pixels per unit in this drawing, and in the one from the own camera. */
  const pixels = scale / density;
  const own = width / 2 / camera.reach / density;
  const shaped = pixels >= SHAPED_FROM;
  const area = areas[open]!;
  const partOf = partsOf(areas, open);
  const states = area.kind === "all" || area.kind === "country";
  const inside = new Uint8Array(regionAt.length);
  for (const cell of area.cells) inside[cell] = 1;

  /** Hexagons by colour, which are filled together. */
  const batches: { ground: Ground; step: number; relief: number; cells: number[] }[] = [];
  const [around, waters]: [number[], number[]] = [[], []];
  const relief = reliefAt();
  const tall = (from.reach * height) / width;
  for (const [first, last] of rowsWithin(from.x - from.reach - 2, from.x + from.reach + 2, from.y - tall - 2, from.y + tall + 2)) {
    for (let cell = first; cell < last; cell++) {
      const region = regionAt[cell]!;
      if (region < 0) {
        if (region === AROUND) around.push(cell);
        else if (shaped) waters.push(cell);
        continue;
      }
      const part = inside[cell] ? partOf(cell) : undefined;
      const ground = !inside[cell] ? "outside" : area.kind === "place" || (part !== undefined && areas[part]!.all.size > 0) ? "busy" : "quiet";
      const step = ground === "outside" ? shadeOf(region) : states ? shadeOf(part ?? region) : 0;
      const key = (ground === "busy" ? 0 : ground === "quiet" ? 1 : 2) * 25 + (step + 2) * 5 + relief[cell]! + 2;
      (batches[key] ??= { ground, step, relief: relief[cell]!, cells: [] }).cells.push(cell);
    }
  }
  const colours = [
    { style: water.sea, wall: water.gaps, cells: waters }, { style: water.away, wall: water.away, cells: around },
    ...batches.flatMap(({ ground, step, relief, cells }) => {
      const [style, wall] = colourOf(ground, step, relief);
      return [{ style, wall, cells }];
    }),
  ];
  const trace = (cells: readonly number[], size: number) => {
    context.beginPath();
    if (shaped) for (const cell of cells) (size > 1 ? traceHex : traceTile)(context, X[cell]!, Y[cell]!, size);
    else {
      // Neighbours in a row become one stripe. They overlap a little, so that no gaps show.
      for (let i = 0; i < cells.length; i++) {
        const start = i;
        while (cells[i + 1] === cells[i]! + 1) i++;
        context.rect(X[cells[start]!]! - WIDTH / 2, Y[cells[start]!]! - 0.8, WIDTH * (i - start + 1) + 0.1, 1.7);
      }
    }
  };
  for (const { wall, cells } of shaped ? colours : []) {
    context.fillStyle = wall;
    trace(cells, 1.03);
    context.fill();
  }
  for (const { style, cells } of colours) {
    context.fillStyle = style;
    trace(cells, TILE);
    context.fill();
  }

  const lines = (sides: readonly Segment[], style: string, wide: number) => {
    const seen = sides.filter(([x, y]) => Math.abs(x - from.x) < from.reach + 2 && Math.abs(y - from.y) < tall + 2);
    context.beginPath();
    if (shaped) soften(context, seen);
    else for (const [ax, ay, bx, by] of seen) {
      context.moveTo(ax, ay);
      context.lineTo(bx, by);
    }
    strokeLines(context, style, wide);
  };
  const unit = 1 / own;
  if (area.kind !== "all") lines(borders().states, `${INK}99`, Math.max(0.9 * unit, 0.12));
  lines(borders().countries, INK, Math.max((area.kind === "all" ? 1.3 : 1.7) * unit, 0.18));
  if (area.kind === "state" || area.kind === "country") {
    lines(area.cells.flatMap((cell) => [0, 1, 2, 3, 4, 5].filter((i) => !inside[beside(cell, i)]).map((i) => sideOf(cell, i))), INK, Math.max(2.4 * unit, 0.24));
  }
  // The places of the challenges are lit.
  const places = area.kind === "place" ? [open] : area.inner.filter((index) => areas[index]!.kind === "place");
  for (const place of places) {
    const path = new Path2D();
    for (const loop of outlineOf(areas[place]!.cells)) {
      for (let i = 0; i < loop.length; i += 2) path[i === 0 ? "moveTo" : "lineTo"](loop[i]!, loop[i + 1]!);
      path.closePath();
    }
    context.fillStyle = `${LIT}24`;
    context.fill(path, "evenodd");
    context.lineJoin = "round";
    context.strokeStyle = INK;
    context.lineWidth = Math.max(4 * unit, 0.3);
    context.stroke(path);
    context.strokeStyle = LIT;
    context.lineWidth = Math.max(1.8 * unit, 0.14);
    context.stroke(path);
  }
}
