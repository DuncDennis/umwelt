import { ROOT } from "../data/country";
import { cellOf as gridAt } from "../hex/grid";
import { middleOf, type Camera } from "./camera";
import { X, Y, cellAtGrid } from "./grid";
import type { Layout } from "./layout";
import { FOUND } from "./light";
import type { Scene } from "./scene";

/** Where a name stands on the map. */
export interface Label {
  taxon: number;
  /** Position on the map in pixels. */
  x: number;
  y: number;
  /** Radius of the region in pixels. */
  size: number;
}

/** Hexagons from this size on show the name of their species. */
const NAME_FROM = 34;
/** Regions need this radius in pixels for a name on the map. */
const LABEL_FROM = 22;
/** Half the width and height of a usual label and of the name of a continent, in pixels. */
const LABEL = [46, 28] as const;
const TITLE = [72, 18] as const;

/** Places for the names of the branches, seen by a camera on a map of this size in pixels. */
export function labelsOf(
  { regions, single }: Scene,
  layout: Layout,
  focus: number,
  glow: Uint8Array,
  camera: Camera,
  width: number,
  height: number,
): Label[] {
  const scale = width / 2 / camera.reach;
  const all = regions.map(({ taxon, cells }): Label => {
    const size = Math.sqrt((cells.length * 2.6) / Math.PI) * scale;
    const middle = middleOf(cells);
    const cell = size < LABEL_FROM || single ? middle : clearSpot(layout, cells, middle, glow, camera, height / width, scale, focus === ROOT ? TITLE : LABEL);
    return { taxon, x: width / 2 + (X[cell]! - camera.x) * scale, y: height / 2 + (Y[cell]! - camera.y) * scale, size };
  });
  // Species have equal hexagons with room for a name each. Groups differ in size, and the largest go first.
  if (single) return all.filter(({ size }) => size >= NAME_FROM);
  return withoutOverlap(all.filter(({ size }) => size >= LABEL_FROM));
}

/** The cell for a label: close to the middle of the region, but off the finds and off the border. */
function clearSpot(
  { speciesAt }: Layout,
  region: readonly number[],
  middle: number,
  glow: Uint8Array,
  camera: Camera,
  aspect: number,
  scale: number,
  [halfWidth, halfHeight]: readonly [number, number],
): number {
  const [wide, high] = [halfWidth / scale, halfHeight / scale];
  const inside = new Set(region);
  const finds = region.filter((cell) => glow[speciesAt[cell]!] === FOUND);
  const cost = (cell: number) => {
    const [x, y] = [X[cell]!, Y[cell]!];
    let price = 20 * finds.filter((find) => Math.abs(X[find]! - x) < wide && Math.abs(Y[find]! - y) < high).length;
    for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
      const [cx, cy] = [x + dx * wide, y + dy * high];
      const { q, r } = gridAt(cx, cy);
      // A name that crosses a border is a small flaw, but one that is cut off at the edge of the map is useless.
      if (Math.abs(cx - camera.x) > camera.reach || Math.abs(cy - camera.y) > camera.reach * aspect) price += 400;
      else if (!inside.has(cellAtGrid(q, r))) price += 45;
    }
    return Math.hypot(x - X[middle]!, y - Y[middle]!) * scale + price;
  };
  const step = Math.ceil(region.length / 200);
  let best = middle;
  let least = cost(middle);
  for (let i = 0; i < region.length; i += step) {
    const price = cost(region[i]!);
    if (price < least) [best, least] = [region[i]!, price];
  }
  return best;
}

/** Keeps the labels of the largest regions and drops those that would cover them. */
function withoutOverlap(labels: Label[]): Label[] {
  const kept: Label[] = [];
  for (const label of labels.sort((a, b) => b.size - a.size)) {
    if (kept.every(({ x, y }) => Math.abs(x - label.x) > 100 || Math.abs(y - label.y) > 52)) kept.push(label);
  }
  return kept;
}
