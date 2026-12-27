import { RANKS } from "@umwelt/game-core";
import { ROOT, isSpecies, presentChildren, type AreaView, type Country } from "../data/country";
import { NEIGHBOURS, keyOf, round, type Cell } from "../hex/grid";
import { REST, branchesOf, type Focus } from "../map/levels";

export const RADIUS = 23.5;
export const CELLS: readonly Cell[] = round(RADIUS);

const position = new Map(CELLS.map(({ q, r }, i) => [keyOf(q, r), i]));

/** The cells that share a side with a cell. */
export function around(cell: number): number[] {
  const { q, r } = CELLS[cell]!;
  return NEIGHBOURS.flatMap(([dq, dr]) => position.get(keyOf(q + dq, r + dr)) ?? []);
}

/** One branch's share of the eye. */
export interface Territory {
  key: string;
  /** The branch, or null for the place that several smaller branches share. */
  taxon: number | null;
  /** The branches inside, as positions. More than one only for the shared place. */
  taxa: number[];
  /** Cells in an order that keeps close relatives next to each other. */
  cells: number[];
  /** A cell near the middle, for the label. */
  middle: Cell;
  species: number;
}

/** Where each branch's species sit when all species are lined up along the tree. */
export interface Lineup {
  start: Uint32Array;
  end: Uint32Array;
}

export function lineUp(country: Country, view: AreaView): Lineup {
  const start = new Uint32Array(country.size);
  const end = new Uint32Array(country.size);
  let next = 0;
  const visit = (taxon: number) => {
    start[taxon] = next;
    if (isSpecies(country, taxon)) next += 1;
    else presentChildren(country, view, taxon).forEach(visit);
    end[taxon] = next;
  };
  presentChildren(country, view, ROOT).forEach(visit);
  return { start, end };
}

/** Branches rich in species are larger, but far less than in proportion. */
const weightOf = (species: number) => species ** 0.36;

export function territoriesOf(country: Country, view: AreaView, focus: Focus): Territory[] {
  const { shown, rest } = branchesOf(country, view, focus);
  const parts: Omit<Territory, "cells" | "middle">[] = shown.map((taxon) => ({
    key: String(taxon), taxon, taxa: [taxon], species: view.species[taxon]!,
  }));
  if (rest.length > 0) {
    parts.push({ key: REST, taxon: null, taxa: rest, species: rest.reduce((sum, taxon) => sum + view.species[taxon]!, 0) });
  }
  const areas = mend(divide(CELLS.map((_, i) => i), parts.map(({ species }) => weightOf(species))));
  return parts.map((part, i) => {
    const cells = arrange(areas[i]!);
    return { ...part, cells, middle: middleOf(cells) };
  });
}

/** Cuts a set of cells into one connected piece per weight, always across its longer side. */
export function divide(cells: number[], weights: readonly number[]): number[][] {
  if (weights.length === 0) return [];
  if (weights.length === 1) return [cells];
  const total = weights.reduce((a, b) => a + b);
  let cut = 1;
  let left = weights[0]!;
  while (cut < weights.length - 1 && left + weights[cut]! / 2 < total / 2) left += weights[cut++]!;
  const size = Math.min(
    cells.length - (weights.length - cut),
    Math.max(cut, Math.round((cells.length * left) / total)),
  );
  const line = alongside(cells);
  return [...divide(line.slice(0, size), weights.slice(0, cut)), ...divide(line.slice(size), weights.slice(cut))];
}

/** Splits cells into connected pieces, largest first. */
export function piecesOf(cells: readonly number[]): number[][] {
  const left = new Set(cells);
  const pieces: number[][] = [];
  for (const start of cells) {
    if (!left.delete(start)) continue;
    const piece = [start];
    for (const cell of piece) for (const next of around(cell)) if (left.delete(next)) piece.push(next);
    pieces.push(piece);
  }
  return pieces.sort((a, b) => b.length - a.length);
}

/** A slanted cut can leave single cells behind. They join the neighbour they touch the most. */
function mend(areas: number[][]): number[][] {
  const owner = new Map(areas.flatMap((cells, i) => cells.map((cell) => [cell, i])));
  areas.forEach((cells, i) => {
    for (const cell of piecesOf(cells).slice(1).flat()) {
      const touching = around(cell).map((next) => owner.get(next)!).filter((other) => other !== i);
      const count = (area: number) => touching.filter((other) => other === area).length;
      if (touching.length > 0) owner.set(cell, touching.reduce((a, b) => (count(b) > count(a) ? b : a)));
    }
  });
  return areas.map((_, i) => [...owner].flatMap(([cell, area]) => (area === i ? [cell] : [])));
}

/** Orders cells so that cells close in the order are close in the eye. */
function arrange(cells: number[]): number[] {
  if (cells.length <= 2) return cells;
  const line = alongside(cells);
  const half = line.length >> 1;
  return [...arrange(line.slice(0, half)), ...arrange(line.slice(half))];
}

/** Sorts cells along the direction in which they spread the most. */
function alongside(cells: number[]): number[] {
  const { x: mx, y: my } = centre(cells);
  let [xx, xy, yy] = [0, 0, 0];
  for (const i of cells) {
    const [dx, dy] = [CELLS[i]!.x - mx, CELLS[i]!.y - my];
    xx += dx * dx;
    xy += dx * dy;
    yy += dy * dy;
  }
  // A round set has no longer side. The small tilt then picks a slanted cut.
  const angle = Math.abs(xx - yy) + Math.abs(xy) < 0.02 * (xx + yy) ? 0.9 : Math.atan2(2 * xy, xx - yy) / 2;
  const [ax, ay] = [Math.cos(angle), Math.sin(angle)];
  const at = (i: number) => CELLS[i]!.x * ax + CELLS[i]!.y * ay;
  return [...cells].sort((a, b) => at(a) - at(b) || a - b);
}

function centre(cells: readonly number[]): { x: number; y: number } {
  let [x, y] = [0, 0];
  for (const i of cells) {
    x += CELLS[i]!.x / cells.length;
    y += CELLS[i]!.y / cells.length;
  }
  return { x, y };
}

function middleOf(cells: readonly number[]): Cell {
  const { x, y } = centre(cells);
  const off = (i: number) => (CELLS[i]!.x - x) ** 2 + (CELLS[i]!.y - y) ** 2;
  return CELLS[cells.reduce((best, i) => (off(i) < off(best) ? i : best))]!;
}

/** The brightest a cell can be: a species that was found. */
export const FOUND = RANKS.length;

/**
 * How bright each cell is, from 0 for nothing known up to FOUND. A cell stands for a run of
 * neighbouring species. It is as bright as the lowest rank that is unlocked among them,
 * so the light of a find fades with the distance to its relatives.
 */
export function glowOf(
  country: Country,
  { start, end }: Lineup,
  territories: readonly Territory[],
  unlocked: Iterable<number>,
): Uint8Array {
  const glow = new Uint8Array(CELLS.length);
  const { rank } = country.file.taxa;
  const homes = territories.flatMap(({ taxa, cells, species }) => {
    let before = 0;
    return taxa.map((taxon) => {
      const home = { taxon, cells, species, before };
      before += end[taxon]! - start[taxon]!;
      return home;
    });
  });
  for (const taxon of unlocked) {
    if (start[taxon] === end[taxon]) continue;
    const home = homes.find((one) => start[one.taxon]! <= start[taxon]! && end[taxon]! <= end[one.taxon]!);
    if (!home) continue;
    const offset = home.before - start[home.taxon]!;
    const perCell = home.species / home.cells.length;
    const first = Math.floor((start[taxon]! + offset) / perCell + 1e-9);
    const last = Math.ceil((end[taxon]! + offset) / perCell - 1e-9);
    for (let i = first; i < Math.max(last, first + 1); i++) {
      const cell = home.cells[i]!;
      glow[cell] = Math.max(glow[cell]!, rank[taxon]! + 1);
    }
  }
  return glow;
}
