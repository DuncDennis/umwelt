import { ROOT, isSpecies, presentChildren, speciesBelow, type AreaView, type Country } from "../data/country";
import { frame, type Camera } from "./camera";
import type { Layout } from "./layout";

/** Once families are the regions on the map, finds show their picture. Higher up they are white dots. */
export const isPictured = ({ file: { ranks, taxa } }: Country, group: number) => group !== ROOT && taxa.rank[group]! >= ranks.indexOf("order");

/** What the pictures of a level depend on. Working out the whole level would take longer. */
export interface Glimpse {
  camera: Camera;
  /** Whether all regions are species. */
  single: boolean;
  /** The species that were found. */
  finds: number[];
}

/** `height` is that of the map for a width of 1. */
export function glimpseOf(country: Country, view: AreaView, { cellOf }: Layout, unlocked: ReadonlySet<number>, group: number, height: number, foot = 0): Glimpse {
  const species = speciesBelow(country, view, group);
  return {
    camera: frame(species.map((one) => cellOf[one]!), height, foot),
    single: presentChildren(country, view, group).every((child) => isSpecies(country, child)),
    finds: species.filter((one) => unlocked.has(one)),
  };
}

/** The groups that a player can zoom into from an open one, the closest levels first. */
export function* groupsWithin(country: Country, view: AreaView, open: number, insideOf: (branch: number) => number | null): Generator<number> {
  let level = [open];
  while (level.length > 0) {
    const next: number[] = [];
    for (const group of level) {
      for (const child of presentChildren(country, view, group)) {
        const inside = insideOf(child);
        if (inside === null) continue;
        yield inside;
        next.push(inside);
      }
    }
    level = next;
  }
}
