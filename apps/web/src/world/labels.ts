import { ROOT } from "../data/country";
import type { Camera } from "./camera";
import { SHEET, STEPS, X, Y, cellsWithin } from "./grid";
import type { Layout } from "./layout";
import { FOUND, LOCKED } from "./light";
import type { Scene } from "./scene";

/** Where the symbol of a region stands on the map, with its name if there is room. */
export interface Label {
  taxon: number;
  /** The middle of the symbol on the map in pixels. */
  x: number;
  y: number;
  /** Radius of the region in pixels. */
  size: number;
  /** The width of the symbol in pixels. */
  symbol: number;
  /** Whether the name stands below the symbol. */
  named: boolean;
  /** So many pixels does the name move to the side, to stay on the map. */
  aside: number;
}

/** Hexagons from this size on show the name of their species. */
const NAME_FROM = 34;
/** Regions need this radius in pixels for a name on the map. */
const LABEL_FROM = 24;
/** A name keeps this distance from the sides of the map, in pixels, so that it is not cut off. */
const ASIDE = 46;
/** With fewer hexagons than this, a symbol in the middle would hide a good part of the finds. */
const FEW = 7;
/** Symbols smaller than this many pixels do not stop a name from covering them. */
const TINY = 8;
/** The height of a name of two lines, in pixels. */
const LINES = 30;

/**
 * The width of a symbol for a region of so many hexagons, each `hexagon` pixels wide. It grows with the region as if that
 * was one large hexagon: a small one is filled to 60 percent, so that its land still shows, and a larger one to less.
 */
export function symbolWidth(count: number, hexagon: number): number {
  const across = Math.sqrt(count) * hexagon;
  return Math.min(0.6 * across, 14 + 0.2 * across, 64);
}

/** Where a symbol stands in the world, and the distance from there to its corners. */
export interface Spot {
  x: number;
  y: number;
  radius: number;
}

/** A symbol of this radius around the middle of a hexagon stays on the land if so many steps around it are land. */
const inside = (steps: number) => 0.8 + 1.5 * steps;
/** Steps to the closest cell that is no free land, for one region at a time. */
const steps = new Uint8Array(SHEET);

/**
 * The place for the symbol of a region: the centre of mass of its largest piece of land. If the symbol does not fit there,
 * because that is a bay or a narrow bridge, it goes to the closest place where it does. `taken` cells count as sea. Null
 * if there is no free land at all.
 */
export function spotOf(cells: readonly number[], radius: number, taken: (cell: number) => boolean = () => false): Spot | null {
  const land = largestPiece(cells);
  let [x, y] = [0, 0];
  for (const cell of land) {
    x += X[cell]! / land.length;
    y += Y[cell]! / land.length;
  }
  const free = cells.filter((cell) => !taken(cell));
  if (free.length === 0) return null;
  // From the border inwards, step by step
  for (const cell of free) steps[cell] = 255;
  let edge = free.filter((cell) => STEPS.some((step) => steps[cell + step] === 0));
  let most = 0;
  for (let room = 1; edge.length > 0; room++) {
    most = room;
    for (const cell of edge) steps[cell] = room;
    const next: number[] = [];
    for (const cell of edge) {
      for (const step of STEPS) {
        if (steps[cell + step] !== 255) continue;
        steps[cell + step] = room + 1;
        next.push(cell + step);
      }
    }
    edge = next;
  }
  const fitting = Math.min(radius, inside(most - 1));
  const below = fitting + 0.5;
  let spot: Spot = { x, y, radius: fitting };
  if (cellsWithin(x - below, x + below, y - below, y + below).some((cell) => steps[cell] === 0 && Math.hypot(X[cell]! - x, Y[cell]! - y) < below)) {
    let closest = Infinity;
    for (const cell of free) {
      if (inside(steps[cell]! - 1) < fitting) continue;
      const gap = Math.hypot(X[cell]! - x, Y[cell]! - y);
      if (gap >= closest) continue;
      closest = gap;
      spot = { x: X[cell]!, y: Y[cell]!, radius: fitting };
    }
  }
  for (const cell of free) steps[cell] = 0;
  return spot;
}

function largestPiece(cells: readonly number[]): readonly number[] {
  const left = new Set(cells);
  let largest: number[] = [];
  for (const start of cells) {
    if (!left.delete(start)) continue;
    const piece = [start];
    for (const cell of piece) for (const step of STEPS) if (left.delete(cell + step)) piece.push(cell + step);
    if (piece.length > largest.length) largest = piece;
    if (largest.length >= left.size) break;
  }
  return largest;
}

/**
 * The symbols of all branches of the open group with the names of the larger ones, seen by a camera on a map of this size
 * in pixels. Where finds are `pictured`, the symbol of a small region keeps off them. That of a large one stays in the middle.
 */
export function labelsOf(
  { regions, single }: Scene,
  { speciesAt }: Layout,
  focus: number,
  glow: Uint8Array,
  pictured: boolean,
  camera: Camera,
  width: number,
  height: number,
): Label[] {
  const scale = width / 2 / camera.reach;
  const glowAt = (cell: number) => glow[speciesAt[cell]!];
  const labels = regions.flatMap(({ taxon, cells }): Label[] => {
    const size = Math.sqrt((cells.length * 2.6) / Math.PI) * scale;
    const large = size >= (single ? NAME_FROM : LABEL_FROM);
    const radius = symbolWidth(cells.length, Math.sqrt(3) * scale) / 2 / scale;
    const spot = spotOf(cells, radius, !pictured || (large && cells.length >= FEW) ? undefined : (cell) => glowAt(cell) === FOUND);
    if (!spot) return [];
    const x = width / 2 + (spot.x - camera.x) * scale;
    // A locked group keeps its name to itself, except for the kingdoms.
    const secret = !single && focus !== ROOT && glowAt(cells[0]!) === LOCKED;
    return [{
      taxon, x, y: height / 2 + (spot.y - camera.y) * scale, size, symbol: 2 * spot.radius * scale, named: large && !secret,
      aside: single ? 0 : Math.min(width - ASIDE, Math.max(ASIDE, x)) - x,
    }];
  });
  // Species have equal hexagons with room for a name each. The names come last, to lie on top.
  if (!single) dropNames(labels);
  return [...labels.filter(({ named }) => !named), ...labels.filter(({ named }) => named)];
}

/** The width that a name may take in pixels, as for `.places > div` in game.css. */
const widthOf = ({ size }: Label) => Math.min(150, Math.max(76, size * 1.7));

/** The space that a name takes on the map in pixels, from its middle. The width is only roughly right. */
export interface NameBox { x: number; y: number; across: number; down: number }

/** Where the name of a region stands, as in `.places` in game.css. */
export function nameBox(label: Label, name: string, continent: boolean): NameBox {
  const letter = continent ? Math.min(40, Math.max(17, label.size * 0.24)) : 13;
  const long = name.length * letter * (continent ? 0.52 : 0.56);
  const across = continent ? long : Math.min(long, widthOf(label));
  const high = Math.ceil(long / across) * letter * 1.1;
  return { x: label.x + label.aside, y: label.y + label.symbol * 0.568 + 2 + high / 2, across: across / 2, down: high / 2 };
}

/** Takes the names away that would cover the one of a larger region or the symbol of any other. */
function dropNames(labels: Label[]) {
  const kept: Label[] = [];
  for (const label of labels.filter(({ named }) => named).sort((a, b) => b.size - a.size)) {
    const top = label.y + label.symbol / 2;
    const middle = label.x + label.aside;
    // Few names fill their width, and most have a single line.
    const hides = ({ x, y, symbol }: Label) =>
      symbol >= TINY && Math.abs(x - middle) < 0.24 * widthOf(label) + symbol / 2 && y + symbol / 2 > top && y - symbol / 2 < top + LINES * 0.6;
    const meets = (other: Label) =>
      Math.abs(other.x + other.aside - middle) < 0.45 * (widthOf(other) + widthOf(label)) &&
      other.y - other.symbol / 2 < top + LINES && label.y - label.symbol / 2 < other.y + other.symbol / 2 + LINES;
    label.named = !labels.some((other) => other !== label && hides(other)) && !kept.some(meets);
    if (label.named) kept.push(label);
  }
}
