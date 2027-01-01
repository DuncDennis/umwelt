import { RANKS, TIERS, isTypical, unlock, type Path, type Tier } from "@umwelt/game-core";
import type { Tag, Tags } from "../tags/tags";
import { ROOT, countryOf, isSpecies, isState, lineage, oneIn, presentChildren, recordsByRegion, settle, tierOf, typicalOneIn, type Area, type AreaView, type Country } from "../data/country";

/** A photo of an observation. Its author is the player. */
export interface OwnPhoto {
  /** The small square. */
  url: string;
  /** Null when all rights are reserved. */
  licence: string | null;
}

/** A sound recording of an observation. Its author is the player. */
export interface OwnSound {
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
  /** The public coordinates, for challenges that belong to a place. Practice finds have none. */
  spot?: readonly [lat: number, lon: number];
  photos?: OwnPhoto[];
  /** Missing when there is none. */
  sounds?: OwnSound[];
}

/** A find of a species that is not on the map. It only counts for challenges. */
export interface OtherFind extends Pick<SavedFind, "taxon" | "on" | "area" | "spot"> {
  observation: number;
  /** The scientific name. */
  name: string;
  /** The ids of the groups that the species is in. */
  groups: readonly number[];
  /** The small square of its first photo. */
  photo?: string;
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
  /** Tags of which it is the first find. */
  tags: Tag[];
}

/** What new finds unlock on top of the ones before them. The species that unlock most come first, and known ones last. */
export function newsOf(country: Country, tags: Tags, before: readonly SavedFind[], fresh: readonly SavedFind[]): NewFind[] {
  const findsOf = new Map<number, SavedFind[]>();
  for (const find of fresh) findsOf.set(find.taxon, [...(findsOf.get(find.taxon) ?? []), find]);
  const species = [...findsOf].map(([id, finds]) => ({ taxon: country.positionOf.get(id)!, finds }));
  const known = [...new Set(before.map(({ taxon }) => taxon))].map((id) => country.positionOf.get(id)!);
  const { opened } = unlock([...known, ...species.map(({ taxon }) => taxon)].map((taxon) => pathOf(country, taxon)));
  const tagged = new Set(known.flatMap(tags.of));
  const firstWith = (taxon: number) => {
    const first = tags.of(taxon).filter((tag) => !tagged.has(tag));
    for (const tag of first) tagged.add(tag);
    return first;
  };
  return species
    .map((one, i) => ({ ...one, opened: opened[known.length + i]!, tags: firstWith(one.taxon) }))
    .sort((a, b) => b.opened.length - a.opened.length);
}

/** How many of these species are at or below each taxon. */
export function countsOf(country: Country, species: Iterable<number>): Map<number, number> {
  const counts = new Map<number, number>();
  for (const one of species) for (const taxon of lineage(country, one)) counts.set(taxon, (counts.get(taxon) ?? 0) + 1);
  return counts;
}

/** What is left of the finds when only these species count. */
export function findsOf(country: Country, species: readonly number[], found: ReadonlyMap<number, number>, finds: readonly SavedFind[]) {
  const kept = new Set(species.filter((one) => found.has(one)));
  return { found: countsOf(country, kept), finds: finds.filter(({ taxon }) => kept.has(country.positionOf.get(taxon)!)) };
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

/** What the list of finds follows: the levels of the tree of life, the dates or the places of the observations, or the rarity. */
export const ORDERS = ["level", "time", "place", "rarity"] as const;
export type Order = (typeof ORDERS)[number];

/** Species with a common heading in the list of finds. */
export interface Section {
  /** A year or month as in 2026 and 2026-12, or the id of a country or state. Null when iNaturalist hides it. */
  key: string | null;
  /** Position of each species, those observed last first. */
  species: number[];
}

/** The observations of species in a group with the position of the species, the last ones first. Those without a date come at the end. */
function lastFirst(country: Country, group: number, finds: readonly SavedFind[]): { species: number; find: SavedFind }[] {
  return finds
    .map((find) => ({ species: country.positionOf.get(find.taxon)!, find }))
    .filter(({ species }) => group === ROOT || lineage(country, species).includes(group))
    .sort((a, b) => (b.find.on ?? "").localeCompare(a.find.on ?? "") || (b.find.observation ?? 0) - (a.find.observation ?? 0));
}

const add = (sections: Map<string | null, Set<number>>, key: string | null, species: number) =>
  sections.set(key, (sections.get(key) ?? new Set()).add(species));
const listed = (sections: ReadonlyMap<string | null, ReadonlySet<number>>): Section[] =>
  [...sections].map(([key, species]) => ({ key, species: [...species] }));

/** The years with finds in a group, each with its months, the last ones first. A species stands once, at its last observation. */
export function timesOf(country: Country, group: number, finds: readonly SavedFind[]): (Section & { parts: Section[] })[] {
  const last = new Map<number, string | null>();
  for (const { species, find } of lastFirst(country, group, finds)) if (!last.has(species)) last.set(species, find.on);
  const [years, months] = [new Map<string | null, Set<number>>(), new Map<string | null, Set<number>>()];
  for (const [species, on] of last) {
    add(years, on && on.slice(0, 4), species);
    if (on) add(months, on.slice(0, 7), species);
  }
  const parts = listed(months);
  return listed(years).map((year) => ({ ...year, parts: year.key === null ? [] : parts.filter(({ key }) => key!.startsWith(year.key!)) }));
}

/**
 * The countries with finds in a group, each with its states, those with the most observations first.
 * A species stands in every place where it was observed. Hidden places come at the end.
 */
export function sitesOf(country: Country, group: number, finds: readonly SavedFind[]): (Section & { parts: Section[] })[] {
  const inside = lastFirst(country, group, finds);
  const sites = new Map<string | null, Set<number>>();
  /** Species of which only the country is known. */
  const vague = new Map<string | null, Set<number>>();
  for (const { species, find: { area } } of inside) {
    add(sites, area && countryOf(area), species);
    if (area) add(isState(area) ? sites : vague, area, species);
  }
  const section = (key: string | null, from = sites): Section[] => (from.has(key) ? [{ key, species: [...from.get(key)!] }] : []);
  const places = placesOf(country, inside.map(({ find }) => find)).map(({ id }) => id);
  return [...places.filter((id) => !isState(id)), null].flatMap((id) => {
    const states = places.filter((place) => isState(place) && countryOf(place) === id).flatMap((place) => section(place));
    const rest = states.length > 0 ? section(id, vague).map(({ species }) => ({ key: null, species })) : [];
    return section(id).map((site) => ({ ...site, parts: [...states, ...rest] }));
  });
}

/**
 * The tiers with species found in a group, the rarest first, and so are the species in each.
 * Like the tiers, that compares each species with the average record of its own kingdom.
 */
export function raritiesOf(country: Country, view: AreaView, group: number, found: ReadonlyMap<number, number>): { key: Tier; species: number[] }[] {
  const typical = new Map<number, number>();
  const timesRarer = (species: number) => {
    const kingdom = lineage(country, species)[0]!;
    if (!typical.has(kingdom)) typical.set(kingdom, typicalOneIn(country, view, kingdom));
    return oneIn(country, view, species) / typical.get(kingdom)!;
  };
  const species = [...found.keys()]
    .filter((taxon) => isSpecies(country, taxon) && view.species[taxon]! > 0 && (group === ROOT || lineage(country, taxon).includes(group)))
    .map((taxon) => ({ taxon, rarer: timesRarer(taxon) }))
    .sort((a, b) => b.rarer - a.rarer)
    .map(({ taxon }) => taxon);
  return [...TIERS].reverse()
    .map((key) => ({ key, species: species.filter((taxon) => tierOf(view, taxon) === key) }))
    .filter(({ species }) => species.length > 0);
}

/**
 * The group whose icon marks a species in the list while a group is open: the one it belongs to on the next level.
 * For all life that is the kingdom. A genus has no level below it with an icon and shows itself.
 */
export function markOf(country: Country, group: number, species: number): number {
  const { taxa } = country.file;
  const level = group === ROOT ? 0 : taxa.rank[group]! + 1;
  const groups = lineage(country, species).slice(0, -1);
  return groups.find((step) => taxa.rank[step]! >= level) ?? groups.at(-1)!;
}

export type ViewOf = (area: string) => AreaView;

/** Whether a species is reported clearly more often in a region than in all of Central Europe, within its kingdom. */
export function isTypicalIn(country: Country, viewOf: ViewOf, species: number, area: string): boolean {
  const [whole, local] = [viewOf(country.file.country.id), viewOf(area)];
  return local.records[species]! > 0 && isTypical(oneIn(country, whole, species), oneIn(country, local, species), local.records[species]!);
}

/** A pretend find of every species in Central Europe, each in the region with the most records of it. */
export function everyFind(country: Country, on: string): SavedFind[] {
  const { id } = country.file.taxa;
  const most = new Map<number, { area: string; records: number }>();
  for (const area of country.file.areas) {
    let position = country.firstSpecies;
    area.species.forEach((step, i) => {
      position += step;
      const records = area.records[i]!;
      if (records > (most.get(position)?.records ?? 0)) most.set(position, { area: area.id, records });
    });
  }
  return [...most].filter(([species]) => country.positionOf.has(id[species]!)).map(([species, { area }]) => ({ taxon: id[species]!, on, area }));
}

/** A region for a pretend find, drawn from those where the species is reported, each as likely as its records there. */
export function somewhere(country: Country, species: number, random: () => number = Math.random): string {
  const records = recordsByRegion(country, species);
  let left = random() * records.reduce((sum, count) => sum + count, 0);
  const at = records.findIndex((count) => (left -= count) < 0);
  return country.regions[at]!.id;
}
