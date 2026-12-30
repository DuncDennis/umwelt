import { ROOT, isSpecies, presentChildren, settle, speciesBelow, type AreaView, type Country } from "../data/country";
import { SHEET } from "./grid";
import { depthsAround, type Layout } from "./layout";

/** The open group on the map: its branches and their cells. */
export interface Scene {
  /** The branch that each cell belongs to, or -1 outside the open group. */
  branch: Int32Array;
  /** The next smaller group of each cell, or -1. */
  twig: Int32Array;
  /** Steps from each cell to the open group. The sea is shallow only around it. */
  depth: Uint8Array;
  /** Whether all branches are species. */
  single: boolean;
  /** Cells of the shores of the open group. */
  shore: number[];
  regions: { taxon: number; cells: number[] }[];
}

export function sceneOf(country: Country, view: AreaView, layout: Layout, focus: number): Scene {
  const branch = new Int32Array(SHEET).fill(ROOT);
  const twig = new Int32Array(SHEET).fill(ROOT);
  const cellsOf = (taxon: number) => speciesBelow(country, view, taxon).map((species) => layout.cellOf[species]!);
  const children = presentChildren(country, view, focus);
  const regions = children.map((child) => {
    const cells = cellsOf(child);
    for (const cell of cells) branch[cell] = child;
    const inner = settle(country, view, child);
    if (!isSpecies(country, inner)) {
      for (const grandchild of presentChildren(country, view, inner)) {
        for (const cell of cellsOf(grandchild)) twig[cell] = grandchild;
      }
    }
    return { taxon: child, cells };
  });
  const { parent } = country.file.taxa;
  const shore: number[] = [];
  for (const { taxon, cells } of layout.shores) {
    let at = taxon;
    while (at !== ROOT && parent[at] !== focus) at = parent[at]!;
    // The shore of a class that is open itself belongs to all of its branches.
    if (at === ROOT && taxon !== settle(country, view, focus) && focus !== taxon) continue;
    shore.push(...cells);
    if (at !== ROOT) for (const cell of cells) branch[cell] = at;
  }
  const depth = depthsAround([...shore, ...regions.flatMap(({ cells }) => cells)]);
  return { branch, twig, depth, single: children.every((child) => isSpecies(country, child)), shore, regions };
}
