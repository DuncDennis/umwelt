import { ROOT } from "../data/country";
import { cellOf as gridAt } from "../hex/grid";
import { middleOf, type Camera } from "./camera";
import { STEPS, X, Y, cellAtGrid } from "./grid";
import type { Layout } from "./layout";
import { FOUND, LOCKED } from "./light";
import type { Scene } from "./scene";

/** Where the symbol of a region stands on the map, with its name if there is room. */
export interface Label {
  taxon: number;
  /** Position on the map in pixels. */
  x: number;
  y: number;
  /** Radius of the region in pixels. */
  size: number;
  /** The width of the symbol in pixels if there is no room for a name. */
  symbol?: number;
}

/** The place in a region with the most room. */
export interface Spot {
  cell: number;
  /** Steps from there that stay in the region. */
  room: number;
}

/** Hexagons from this size on show the name of their species. */
const NAME_FROM = 34;
/** Regions need this radius in pixels for a name on the map. */
const LABEL_FROM = 22;
/** Half the width and height of a usual label and of the name of a continent, in pixels. */
const LABEL = [46, 28] as const;
const TITLE = [60, 24] as const;
/** How much of the room a symbol fills. The land around it still shows whether the region is locked. */
const FILL = 0.88;
/** A species also shows the frame of its rarity. */
const FILL_SPECIES = 0.6;
/** The largest symbol without a name, in pixels. */
const SYMBOL = 36;


/**
 * Where the symbol of each region has the most room, by region. It keeps off the finds. A region of finds alone has a
 * symbol on top of them, or none if they show pictures.
 */
export function spotsOf({ regions }: Scene, { speciesAt }: Layout, glow: Uint8Array, pictured: boolean): (Spot | null)[] {
  return regions.map(({ cells }) => {
    const free = cells.filter((cell) => glow[speciesAt[cell]!] !== FOUND);
    if (free.length === 0 && pictured) return null;
    return widest(free.length > 0 ? free : cells);
  });
}

/** Goes inwards from the border, step by step. Of the cells that are left last, the one closest to the middle is best. */
function widest(cells: readonly number[]): Spot {
  const left = new Set(cells);
  let edge = cells.filter((cell) => STEPS.some((step) => !left.has(cell + step)));
  for (let room = 0; ; room++) {
    for (const cell of edge) left.delete(cell);
    if (left.size === 0) return { cell: middleOf(edge), room };
    edge = [...new Set(edge.flatMap((cell) => STEPS.map((step) => cell + step).filter((beside) => left.has(beside))))];
  }
}

/** Places for the symbols of all branches and for the names of the larger ones, seen by a camera on a map of this size in pixels. */
export function labelsOf(
  { regions, single }: Scene,
  spots: readonly (Spot | null)[],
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
  // A locked group keeps its name to itself, except for the kingdoms.
  const secret = (i: number) => focus !== ROOT && glow[layout.speciesAt[regions[i]!.cells[0]!]!] === LOCKED;
  const named = single ? all.filter(({ size }) => size >= NAME_FROM) : withoutOverlap(all.filter(({ size }, i) => size >= LABEL_FROM && !secret(i)));
  const symbols = all.flatMap((label, i): Label[] => {
    const spot = spots[i];
    if (!spot || named.includes(label)) return [];
    const { cell, room } = spot;
    return [{
      ...label,
      x: width / 2 + (X[cell]! - camera.x) * scale,
      y: height / 2 + (Y[cell]! - camera.y) * scale,
      symbol: Math.min(SYMBOL, (2 * room + 1) * Math.sqrt(3) * scale * (single ? FILL_SPECIES : FILL)),
    }];
  });
  return [...symbols, ...named];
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
