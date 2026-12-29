import { ROOT } from "../data/country";
import { middleOf, type Camera } from "./camera";
import { STEPS, X, Y } from "./grid";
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

export interface Spot {
  cell: number;
  /** Steps from there that stay in the region. */
  room: number;
}

export interface Spots {
  middle: Spot;
  /** For a symbol without a name. It keeps off the pictures of finds, and is null if there is nothing else. */
  symbol: Spot | null;
}

/** Hexagons from this size on show the name of their species. */
const NAME_FROM = 34;
/** Regions need this radius in pixels for a name on the map. */
const LABEL_FROM = 22;
/** A name keeps this distance from the sides of the map, in pixels, so that it is not cut off. */
const ASIDE = 46;
/** The middle has at least this share of the most room in the region. */
const ENOUGH = 0.6;
/** How much of the room a symbol fills. The land around it still shows whether the region is locked. */
const FILL = 0.88;
/** A species also shows the frame of its rarity. */
const FILL_SPECIES = 0.6;
/** The largest symbol without a name, in pixels. */
const SYMBOL = 36;

/** The places in each region, by region. */
export function spotsOf({ regions }: Scene, { speciesAt }: Layout, glow: Uint8Array, pictured: boolean): Spots[] {
  return regions.map(({ cells }) => {
    const middle = middleSpot(cells);
    if (!pictured) return { middle, symbol: middle };
    const free = cells.filter((cell) => glow[speciesAt[cell]!] !== FOUND);
    return { middle, symbol: free.length > 0 ? middleSpot(free) : null };
  });
}

/**
 * The middle of a region as the eye sees it: on its largest piece of land, close to the centre of that, but where there
 * is room. The centre alone could lie in a bay or on a narrow bridge.
 */
function middleSpot(cells: readonly number[]): Spot {
  const land = largestPiece(cells);
  // From the border inwards, step by step
  const left = new Set(land);
  const rooms: number[][] = [];
  let edge = land.filter((cell) => STEPS.some((step) => !left.has(cell + step)));
  while (edge.length > 0) {
    rooms.push(edge);
    for (const cell of edge) left.delete(cell);
    edge = [...new Set(edge.flatMap((cell) => STEPS.map((step) => cell + step).filter((beside) => left.has(beside))))];
  }
  const enough = Math.ceil((rooms.length - 1) * ENOUGH);
  const cell = middleOf(rooms.slice(enough).flat(), land);
  return { cell, room: rooms.findIndex((ring) => ring.includes(cell)) };
}

function largestPiece(cells: readonly number[]): number[] {
  const left = new Set(cells);
  let largest: number[] = [];
  for (const start of cells) {
    if (!left.delete(start)) continue;
    const piece = [start];
    for (const cell of piece) for (const step of STEPS) if (left.delete(cell + step)) piece.push(cell + step);
    if (piece.length > largest.length) largest = piece;
  }
  return largest;
}

/** Places for the symbols of all branches and for the names of the larger ones, seen by a camera on a map of this size in pixels. */
export function labelsOf(
  { regions, single }: Scene,
  spots: readonly Spots[],
  layout: Layout,
  focus: number,
  glow: Uint8Array,
  camera: Camera,
  width: number,
  height: number,
): Label[] {
  const scale = width / 2 / camera.reach;
  const across = (cell: number) => width / 2 + (X[cell]! - camera.x) * scale;
  const down = (cell: number) => height / 2 + (Y[cell]! - camera.y) * scale;
  const all = regions.map(({ taxon, cells }, i): Label => {
    const { cell } = spots[i]!.middle;
    const x = single ? across(cell) : Math.min(width - ASIDE, Math.max(ASIDE, across(cell)));
    return { taxon, x, y: down(cell), size: Math.sqrt((cells.length * 2.6) / Math.PI) * scale };
  });
  // Species have equal hexagons with room for a name each. Groups differ in size, and the largest go first.
  // A locked group keeps its name to itself, except for the kingdoms.
  const secret = (i: number) => focus !== ROOT && glow[layout.speciesAt[regions[i]!.cells[0]!]!] === LOCKED;
  const named = single ? all.filter(({ size }) => size >= NAME_FROM) : withoutOverlap(all.filter(({ size }, i) => size >= LABEL_FROM && !secret(i)));
  const symbols = all.flatMap((label, i): Label[] => {
    const spot = spots[i]!.symbol;
    if (!spot || named.includes(label)) return [];
    const { cell, room } = spot;
    return [{
      ...label,
      x: across(cell),
      y: down(cell),
      symbol: Math.min(SYMBOL, (2 * room + 1) * Math.sqrt(3) * scale * (single ? FILL_SPECIES : FILL)),
    }];
  });
  return [...symbols, ...named];
}

/** The width that a name may take in pixels, as for `.places > div` in game.css. */
const widthOf = ({ size }: Label) => Math.min(150, Math.max(76, size * 1.7));

/** Keeps the labels of the largest regions and drops those that would cover them. */
function withoutOverlap(labels: Label[]): Label[] {
  const kept: Label[] = [];
  for (const label of labels.sort((a, b) => b.size - a.size)) {
    // Few names fill their width.
    const free = (other: Label) => Math.abs(other.x - label.x) > 0.45 * (widthOf(other) + widthOf(label)) || Math.abs(other.y - label.y) > 52;
    if (kept.every(free)) kept.push(label);
  }
  return kept;
}
