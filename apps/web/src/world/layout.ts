import type { Country } from "../data/country";
import { SHEET, STEPS } from "./grid";

/** The world: one hexagon of land per species. A species keeps its place, whatever part of the world is shown. */
export interface Layout {
  /** The species on each cell of the sheet, or -1 at sea. */
  speciesAt: Int32Array;
  /** The cell of each species, or -1. */
  cellOf: Int32Array;
}

export const DEEP = 12;

/** Reads the plan in public/data, which scripts/world.mjs makes with planWorld. */
export function layoutOf(country: Country, plan: readonly number[]): Layout {
  const speciesAt = new Int32Array(SHEET).fill(-1);
  const cellOf = new Int32Array(country.size).fill(-1);
  plan.forEach((cell, i) => {
    if (cell < 0) return;
    speciesAt[cell] = country.firstSpecies + i;
    cellOf[country.firstSpecies + i] = cell;
  });
  return { speciesAt, cellOf };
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
