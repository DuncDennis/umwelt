import { lch } from "../hex/color";
import type { Camera } from "../world/camera";
import { WATER } from "../world/draw";
import { hills } from "../world/noise";
import { AROUND, GRID, LINES, REGIONS, boxOfLand, grid, outlineOf, pathOf, shapeOf, type Box, type Site } from "./land";

const INK = "#131c10";
const LIT = "#fff8e6";

/** Lightness, chroma and hue of the land, and of the areas with a challenge. */
const LAND = [0.56, 0.066, 138] as const;
const AREA = lch(0.68, 0.118, 128);
/** Neighbours differ a little in lightness and hue, in steps from -2 to 2. */
const shadeOf = (part: number) => ((part * 7) % 5) - 2;
const country = (region: number) => REGIONS[region]?.split("-")[0];
const COUNTRIES = [...new Set(REGIONS.map((_, region) => country(region)))];

function once<T>(work: () => T): () => T {
  let result: { value: T } | null = null;
  return () => (result ??= { value: work() }).value;
}

interface Shape {
  path: Path2D;
  box: Box;
}
/** Shapes that every drawing needs. */
const shapes = once(() => ({
  around: new Path2D(outlineOf(new Set([AROUND]))),
  countries: COUNTRIES.map((id, i) => {
    const regions = new Set([...REGIONS.keys()].filter((region) => country(region) === id));
    const [light, chroma, hue] = LAND;
    const step = shadeOf(i);
    return { path: new Path2D(outlineOf(regions)), box: boxOfLand(regions), colour: lch(light + step * 0.014, chroma, hue - step * 4) };
  }),
  states: LINES.filter(({ sides: [one, other] }) => one >= 0 && country(one) === country(other)).map((line): Shape => ({ path: new Path2D(pathOf(line)), box: line.box })),
  borders: LINES.filter(({ sides: [one, other] }) => one >= 0 && country(one) !== country(other)).map((line): Shape => ({ path: new Path2D(pathOf(line)), box: line.box })),
}));
/** Light from the upper left on hills, as a small picture of light and shadow. It gets soft when it is stretched over the land. */
const relief = once(() => {
  const { columns, rows, region } = grid;
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [columns, rows];
  const context = canvas.getContext("2d")!;
  const picture = context.createImageData(columns, rows);
  region.forEach((at, cell) => {
    if (at < 0) return;
    const [x, y] = [(cell % columns) * GRID, Math.floor(cell / columns) * GRID];
    const slope = hills(x / 48, y / 48, 81) - hills((x - 7) / 48, (y - 7) / 48, 81);
    picture.data.fill(slope > 0 ? 255 : 0, cell * 4, cell * 4 + 3);
    picture.data[cell * 4 + 3] = Math.min(34, Math.abs(slope) * 100);
  });
  context.putImageData(picture, 0, 0);
  return canvas;
});

/** The areas of challenges, the largest ones first. */
export const areasOf = (sites: readonly Site[]): Shape[] =>
  [...sites].sort((a, b) => b.size - a.size).map((site) => ({ path: new Path2D(shapeOf(site)), box: site.box }));

/** The view of a box on a map with this height for a width of 1, with some room around it. */
export const around = ({ left, right, top, bottom }: Box, height: number, room: number): Camera => ({
  x: (left + right) / 2, y: (top + bottom) / 2, reach: room * Math.max((right - left) / 2, (bottom - top) / 2 / height),
});

/** Borders of states show from this many device-independent pixels per kilometre on, and are clear at the second value. */
const STATES = [0.3, 0.7] as const;

/**
 * Draws a part of the map. `scale` is the number of CSS pixels per kilometre that it will have on the screen.
 */
export function drawLand(context: CanvasRenderingContext2D, from: Camera, scale: number, areas: readonly Shape[], dark: boolean) {
  const { width, height } = context.canvas;
  const water = WATER[dark ? 1 : 0]!;
  context.resetTransform();
  context.fillStyle = water.sea;
  context.fillRect(0, 0, width, height);
  const zoom = width / 2 / from.reach;
  context.setTransform(zoom, 0, 0, zoom, width / 2 - from.x * zoom, height / 2 - from.y * zoom);
  context.lineJoin = context.lineCap = "round";
  const tall = (from.reach * height) / width;
  const seen = ({ box }: Shape) =>
    box.right > from.x - from.reach && box.left < from.x + from.reach && box.bottom > from.y - tall && box.top < from.y + tall;
  const stroke = (shapes: readonly Shape[], style: string, wide: number) => {
    context.strokeStyle = style;
    context.lineWidth = wide / scale;
    for (const { path } of shapes) context.stroke(path);
  };
  const { around, countries, states, borders } = shapes();
  context.fillStyle = water.away;
  context.fill(around);
  for (const { path, colour } of countries.filter(seen)) {
    context.fillStyle = colour;
    context.fill(path);
  }
  const near = areas.filter(seen);
  context.globalAlpha = 0.85;
  context.fillStyle = AREA;
  for (const { path } of near) context.fill(path);
  context.globalAlpha = 1;
  context.drawImage(relief(), grid.left, grid.top, grid.columns * GRID, grid.rows * GRID);
  const clear = Math.min(1, Math.max(0, (scale - STATES[0]) / (STATES[1] - STATES[0])));
  if (clear > 0) stroke(states.filter(seen), `${INK}${Math.round(0x99 * clear).toString(16).padStart(2, "0")}`, 1);
  stroke(borders.filter(seen), INK, 1.3 + 0.9 * clear);
  stroke(near, INK, 3.4);
  stroke(near, LIT, 1.6);
}
