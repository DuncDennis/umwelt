import { lch } from "../hex/color";
import type { Camera } from "../world/camera";
import { WATER } from "../world/draw";
import { hills } from "../world/noise";
import { AROUND, GRID, REGIONS, bordersOf, grid, outlineOf, partNumberOf, shapeOf, type Area } from "./land";

const INK = "#131c10";
const LIT = "#fff8e6";

/** Lightness, chroma and hue of land with a challenge, without one, and outside the open area. */
const GROUND = {
  busy: [0.665, 0.115, 128],
  quiet: [0.545, 0.058, 138],
  outside: [0.42, 0.034, 145],
} as const;
type Ground = keyof typeof GROUND;
/** Neighbours differ a little in lightness and hue, in steps from -2 to 2. */
const shadeOf = (part: number) => ((part * 7) % 5) - 2;
const colourOf = (ground: Ground, step: number): string => {
  const [light, chroma, hue] = GROUND[ground];
  return lch(light + step * (ground === "outside" ? 0.006 : 0.014), chroma, hue - step * 4);
};

function once<T>(work: () => T): () => T {
  let result: { value: T } | null = null;
  return () => (result ??= { value: work() }).value;
}

/** Shapes that every drawing needs. */
const shapes = once(() => {
  const country = (region: number) => REGIONS[region]?.split("-")[0];
  return {
    regions: REGIONS.map((_, region) => new Path2D(outlineOf(new Set([region])))),
    around: new Path2D(outlineOf(new Set([AROUND]))),
    states: new Path2D(bordersOf((one, other) => country(one) === country(other) && one >= 0)),
    countries: new Path2D(bordersOf((one, other) => country(one) !== country(other))),
  };
});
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
  context.lineJoin = context.lineCap = "round";
  /** A CSS pixel of the drawing from the own camera. */
  const unit = (camera.reach * 2 * density) / width;
  const area = areas[open]!;
  const { regions, around, states, countries } = shapes();

  context.fillStyle = water.away;
  context.fill(around);
  const stroke = (path: Path2D, style: string, wide: number) => {
    context.strokeStyle = style;
    context.lineWidth = wide * unit;
    context.stroke(path);
  };
  const inner = area.kind === "all" || area.kind === "country";
  regions.forEach((path, region) => {
    const part = partNumberOf(areas, open, region);
    const ground = !area.regions.has(region) ? "outside" : part !== undefined && areas[part]!.all.size > 0 ? "busy" : "quiet";
    const colour = colourOf(ground, ground === "outside" ? shadeOf(region) : inner ? shadeOf(part ?? region) : 0);
    context.fillStyle = colour;
    context.fill(path);
    // No gap shows between neighbours of the same colour.
    stroke(path, colour, 0.8);
  });
  const places = (area.kind === "place" ? [area] : area.inner.map((index) => areas[index]!)).filter(({ border }) => border).sort((a, b) => b.size - a.size);
  const spots = places.map((place) => new Path2D(shapeOf(place)));
  context.fillStyle = colourOf("busy", 0);
  for (const path of spots) context.fill(path);
  context.drawImage(relief(), grid.left, grid.top, grid.columns * GRID, grid.rows * GRID);

  if (area.kind !== "all") stroke(states, `${INK}99`, 0.9);
  stroke(countries, INK, area.kind === "all" ? 1.3 : 1.7);
  if (area.kind === "state" || area.kind === "country") stroke(new Path2D(shapeOf(area)), INK, 2.4);
  // The places of the challenges are lit.
  for (const path of spots) {
    context.fillStyle = `${LIT}24`;
    context.fill(path);
    stroke(path, INK, 4);
    stroke(path, LIT, 1.8);
  }
}
