import type { AreaView, Country } from "../data/country";
import { SHEET, STEPS } from "./grid";

/** The world: one hexagon of land per species. A species keeps its place, whatever part of the world is shown. */
export interface Layout {
  /** The species on each cell of the sheet, or -1 at sea and for hidden ones. */
  speciesAt: Int32Array;
  /** The cell of each species, or -1. Hidden species keep theirs. */
  cellOf: Int32Array;
  /** Steps to the nearest coast for cells at sea, up to DEEP. 0 on land. */
  depth: Uint8Array;
}

/** The same world without the species that an area view leaves out. Water covers their cells. */
export function submerge(layout: Layout, view: AreaView): Layout {
  return { ...layout, speciesAt: layout.speciesAt.map((species) => (species >= 0 && view.species[species] ? species : -1)) };
}

export const DEEP = 12;

/** Reads the plan in public/data, which scripts/world.mjs makes with planWorld. */
export function layoutOf(country: Country, plan: readonly number[]): Layout {
  const speciesAt = new Int32Array(SHEET).fill(-1);
  const cellOf = new Int32Array(country.size).fill(-1);
  const depth = new Uint8Array(SHEET).fill(DEEP);
  const land = plan.filter((cell) => cell >= 0);
  plan.forEach((cell, i) => {
    if (cell < 0) return;
    speciesAt[cell] = country.firstSpecies + i;
    cellOf[country.firstSpecies + i] = cell;
  });
  for (const cell of land) depth[cell] = 0;
  for (const [cell, steps] of around(land, DEEP - 1)) depth[cell] = steps;
  return { speciesAt, cellOf, depth };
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
