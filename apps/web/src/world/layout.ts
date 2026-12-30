import type { Country } from "../data/country";
import { SHEET, STEPS, X, Y, cellsWithin } from "./grid";

/** The drawn land of a class: loops of x and y in turn. It reaches a little beyond the hexagons of its species. */
export interface Shore {
  taxon: number;
  rings: number[][];
}

/** The world: one hexagon of land per species. A species keeps its place, whatever part of the world is shown. */
export interface Layout {
  /** The species on each cell of the sheet, or -1 at sea. */
  speciesAt: Int32Array;
  /** The cell of each species, or -1. */
  cellOf: Int32Array;
  shores: (Shore & { /** Cells of the shore without a species. */ cells: number[]; species: number[] })[];
}

export const DEEP = 12;

/** Reads the plan in public/data, which scripts/world.mjs makes with planWorld. */
export function layoutOf(country: Country, plan: readonly number[], shores: readonly Shore[] = []): Layout {
  const speciesAt = new Int32Array(SHEET).fill(-1);
  const cellOf = new Int32Array(country.size).fill(-1);
  plan.forEach((cell, i) => {
    if (cell < 0) return;
    speciesAt[cell] = country.firstSpecies + i;
    cellOf[country.firstSpecies + i] = cell;
  });
  const { parent, rank } = country.file.taxa;
  const owner = new Map(shores.map((shore) => [shore.taxon, [] as number[]]));
  for (let species = country.firstSpecies; species < country.size; species++) {
    if (cellOf[species]! < 0) continue;
    for (let at = species; at >= 0; at = parent[at]!) if (owner.has(at)) { owner.get(at)!.push(species); break; }
  }
  void rank;
  return { speciesAt, cellOf, shores: shores.map((shore) => ({ ...shore, species: owner.get(shore.taxon)!, cells: cellsIn(shore.rings).filter((cell) => speciesAt[cell]! < 0) })) };
}

/** Cells whose middle lies on the land of some loops, of which those inside others are lakes. */
function cellsIn(rings: readonly number[][]): number[] {
  const all = rings.flat();
  const [xs, ys] = [all.filter((_, i) => i % 2 === 0), all.filter((_, i) => i % 2 === 1)];
  const range = (values: number[]) => values.reduce(([low, high], value) => [Math.min(low, value), Math.max(high, value)] as [number, number], [Infinity, -Infinity] as [number, number]);
  const [[left, right], [top, bottom]] = [range(xs), range(ys)];
  return cellsWithin(left, right, top, bottom).filter((cell) => {
    const [x, y] = [X[cell]!, Y[cell]!];
    let inside = false;
    for (const ring of rings) {
      for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
        const [ax, ay, bx, by] = [ring[i]!, ring[i + 1]!, ring[j]!, ring[j + 1]!];
        if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
      }
    }
    return inside;
  });
}

/** Steps from each cell of the sheet to the nearest one of an area, up to DEEP. */
export function depthsAround(area: readonly number[]): Uint8Array {
  const depth = new Uint8Array(SHEET).fill(DEEP);
  for (const cell of area) depth[cell] = 0;
  for (const [cell, steps] of around(area, DEEP - 1)) depth[cell] = steps;
  return depth;
}

/** Cells near an area with their distance to it, nearest first. */
export function around(area: Iterable<number>, reach: number): [cell: number, steps: number][] {
  const seen = new Set(area);
  const found: [number, number][] = [];
  let edge = [...seen];
  for (let steps = 1; steps <= reach; steps++) {
    const next: number[] = [];
    for (const cell of edge) {
      for (const step of STEPS) {
        const beside = cell + step;
        if (beside < 0 || beside >= SHEET || seen.has(beside)) continue;
        seen.add(beside);
        next.push(beside);
        found.push([beside, steps]);
      }
    }
    edge = next;
  }
  return found;
}
