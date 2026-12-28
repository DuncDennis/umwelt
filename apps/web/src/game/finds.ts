import { RANKS, isTypical, unlock, type Path } from "@umwelt/game-core";
import { countryOf, isSpecies, isState, lineage, oneIn, presentChildren, recordsByRegion, settle, type Area, type AreaView, type Country } from "../data/country";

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

/** A species with new finds, for showing what they bring. */
export interface NewFind {
  /** Position of the species. */
  taxon: number;
  /** Its new finds. */
  finds: SavedFind[];
  /** Taxon ids that it unlocked, from the kingdom down. Empty when the species was known. */
  opened: number[];
}

/** What new finds unlock on top of the ones before them. The species that unlock most come first, and known ones last. */
export function newsOf(country: Country, before: readonly SavedFind[], fresh: readonly SavedFind[]): NewFind[] {
  const findsOf = new Map<number, SavedFind[]>();
  for (const find of fresh) findsOf.set(find.taxon, [...(findsOf.get(find.taxon) ?? []), find]);
  const species = [...findsOf].map(([id, finds]) => ({ taxon: country.positionOf.get(id)!, finds }));
  const known = [...new Set(before.map(({ taxon }) => taxon))].map((id) => country.positionOf.get(id)!);
  const { opened } = unlock([...known, ...species.map(({ taxon }) => taxon)].map((taxon) => pathOf(country, taxon)));
  return species
    .map((one, i) => ({ ...one, opened: opened[known.length + i]! }))
    .sort((a, b) => b.opened.length - a.opened.length);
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

/** Whether a species is reported clearly more often in a region than in all of Central Europe, within its kingdom. */
export function isTypicalIn(country: Country, viewOf: ViewOf, species: number, area: string): boolean {
  const [whole, local] = [viewOf(country.file.country.id), viewOf(area)];
  return local.records[species]! > 0 && isTypical(oneIn(country, whole, species), oneIn(country, local, species), local.records[species]!);
}

/** A region for a pretend find, drawn from those where the species is reported, each as likely as its records there. */
export function somewhere(country: Country, species: number, random: () => number = Math.random): string {
  const records = recordsByRegion(country, species);
  let left = random() * records.reduce((sum, count) => sum + count, 0);
  const at = records.findIndex((count) => (left -= count) < 0);
  return country.regions[at]!.id;
}
