import { RANKS, isTypical, type Find, type Path } from "@umwelt/game-core";
import { ROOT, countryOf, isSpecies, isState, lineage, presentChildren, recordsByRegion, settle, tierOf, type Area, type AreaView, type Country } from "../data/country";

/** A photo of an observation. Its author is the player. */
export interface OwnPhoto {
  /** The small square. */
  url: string;
  /** Null when all rights are reserved. */
  licence: string | null;
}

/** A find of a species on the map, as it is kept on the device. Everything else about the game is worked out from these. */
export interface SavedFind {
  /** iNaturalist taxon id of the species. */
  taxon: number;
  /** Day of the observation, as in 2026-12-27. Null when iNaturalist hides it. */
  on: string | null;
  /** iNaturalist observation id. Practice finds have none. */
  observation?: number;
  /** The region it was found in, or null if that is not known. */
  area: string | null;
  /** The place in the words of the public record. Missing when iNaturalist hides it. */
  place?: string;
  /** Set when iNaturalist gives only a rough place, to protect the species or the player. */
  rough?: true;
  photos?: OwnPhoto[];
}

export function pathOf(country: Country, taxon: number): Path {
  const { id, rank } = country.file.taxa;
  const path: (number | null)[] = RANKS.map(() => null);
  for (const step of lineage(country, taxon)) path[rank[step]!] = id[step]!;
  return path;
}

/** A branch of a group with the species found in it. */
export interface Branch {
  taxon: number;
  /** Relatives stand together, the larger groups first. */
  species: number[];
}

/** The branches of a group in which something was found, each with its own branches. Those of genera are left out, because most would hold one species. */
export function branchesOf(country: Country, view: AreaView, group: number, found: ReadonlyMap<number, number>): (Branch & { parts: Branch[] })[] {
  const inside = (taxon: number) => presentChildren(country, view, taxon).filter((child) => found.has(child));
  const speciesOf = (taxon: number): number[] => (isSpecies(country, taxon) ? [taxon] : inside(taxon).flatMap(speciesOf));
  const branch = (taxon: number): Branch => ({ taxon, species: speciesOf(taxon) });
  const genus = country.file.ranks.indexOf("genus");
  return inside(group).map((taxon) => {
    const parts = isSpecies(country, taxon) ? [] : inside(settle(country, view, taxon));
    return { ...branch(taxon), parts: parts.some((part) => country.file.taxa.rank[part]! >= genus) ? [] : parts.map(branch) };
  });
}

/**
 * Where the observations of a species were made: each country, followed by its states, those with the most first.
 * Observations without a known place are left out.
 */
export function placesOf(country: Country, finds: readonly Pick<SavedFind, "area">[]): Area[] {
  const counts = new Map<string, number>();
  for (const { area } of finds) {
    if (area === null) continue;
    for (const id of new Set([countryOf(area), area])) counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  const visited = (areas: readonly Area[]) => areas.filter(({ id }) => counts.has(id)).sort((a, b) => counts.get(b.id)! - counts.get(a.id)!);
  const states = visited(country.regions.filter(({ id }) => isState(id)));
  return visited(country.countries).flatMap((place) => [place, ...states.filter(({ id }) => countryOf(id) === place.id)]);
}

export type ViewOf = (area: string) => AreaView;

/** Whether a species is reported clearly more often in a region than in all of Central Europe, within its group. */
export function isTypicalIn(country: Country, viewOf: ViewOf, species: number, area: string): boolean {
  const [whole, local] = [viewOf(country.file.country.id), viewOf(area)];
  return local.records[species]! > 0 && isTypical(whole.oneIn[species]!, local.oneIn[species]!, local.records[species]!);
}

/** How rare a species is in all of Central Europe and in one region of it, both within its own group. */
export interface TwoTiers {
  country: Find["tiers"]["country"];
  state: Find["tiers"]["state"];
  typical: boolean;
}

export function tiersOf(country: Country, viewOf: ViewOf, taxon: number, area: string | null): TwoTiers {
  if (taxon === ROOT || !isSpecies(country, taxon)) return { country: null, state: null, typical: false };
  const tier = (id: string) => (viewOf(id).records[taxon]! > 0 ? tierOf(viewOf(id), taxon) : null);
  return {
    country: tier(country.file.country.id),
    state: area === null ? null : tier(area),
    typical: area !== null && isTypicalIn(country, viewOf, taxon, area),
  };
}

export function toFind(country: Country, viewOf: ViewOf, saved: SavedFind): Find {
  const taxon = country.positionOf.get(saved.taxon)!;
  // Where iNaturalist hides the state, only the country may be known. That is no region to compare with.
  const region = country.regions.some(({ id }) => id === saved.area) ? saved.area : null;
  const { typical, ...tiers } = tiersOf(country, viewOf, taxon, region);
  // Only confirmed observations are read, so every find counts.
  return { path: pathOf(country, taxon), on: saved.on, counts: true, tiers, typical };
}

/** Draws species at random, each as likely as its share of all records in the area. */
export function walk(country: Country, view: AreaView, count: number, random: () => number = Math.random): number[] {
  const drawn = new Set<number>();
  const wanted = Math.min(count, view.totals.species);
  while (drawn.size < wanted) {
    let left = random() * view.totals.records;
    for (let taxon = country.firstSpecies; taxon < country.size; taxon++) {
      left -= view.records[taxon]!;
      if (left < 0) {
        drawn.add(taxon);
        break;
      }
    }
  }
  return [...drawn];
}

/** A region for a pretend find, drawn from those where the species is reported, each as likely as its records there. */
export function somewhere(country: Country, species: number, random: () => number = Math.random): string {
  const records = recordsByRegion(country, species);
  let left = random() * records.reduce((sum, count) => sum + count, 0);
  const at = records.findIndex((count) => (left -= count) < 0);
  return country.regions[at]!.id;
}
