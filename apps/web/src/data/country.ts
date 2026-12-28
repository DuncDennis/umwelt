import { TIERS, assignTiers, rarityBits, type Tier } from "@umwelt/game-core";

/**
 * The file written by pipeline/build.py. Taxa are columns, with parents before children.
 * The "country" is all of Central Europe. Its areas are the states of the ten countries and do not overlap.
 * The id of a state starts with that of its country, as in "DE-BY". Liechtenstein and Luxembourg are one area each.
 */
export interface CountryFile {
  country: { id: string; name: string; local: string };
  ranks: string[];
  taxa: { id: number[]; parent: number[]; rank: number[]; name: string[]; en: string[]; de: string[] };
  countries: Area[];
  areas: (Area & { species: number[]; records: number[] })[];
}

export interface PhotoFile {
  licences: string[];
  id: number[];
  extension: string[];
  licence: number[];
  credit: string[];
}

export type Language = "en" | "de";

/** Position of the invisible node above all kingdoms. */
export const ROOT = -1;

/**
 * Animals, plants and fungi, by iNaturalist taxon id. The data file also holds slime moulds, algae
 * outside the plants, bacteria and viruses. They are left out for now because they are hard to photograph.
 */
export const KINGDOMS: readonly number[] = [1, 47126, 47170];

/** Groups within which species are compared, by iNaturalist taxon id: birds, mammals, reptiles and so on. */
export const GROUPS = [3, 40151, 26036, 20978, 47178, 47158, 47119, 47115, 47126, 47170] as const;

/** One of GROUPS, or 0 for everything else. */
export type Group = (typeof GROUPS)[number] | 0;

export interface Country {
  file: CountryFile;
  /** Taxon ids of the kingdoms in play. */
  kingdoms: readonly number[];
  size: number;
  /** Position of the first species. Every taxon from here on is a species. */
  firstSpecies: number;
  childrenOf: (taxon: number) => readonly number[];
  /** Only taxa of the kingdoms in play have a position. */
  positionOf: ReadonlyMap<number, number>;
  /** Taxon id of the comparison group of each taxon, or 0. */
  group: Int32Array;
  /** Familiar groups found in this country, as positions. */
  shortcuts: { taxon: number; group: Group }[];
  /** The ten countries. */
  countries: Area[];
  /** The states, and the countries without any. */
  regions: Area[];
  /** Every area that can be shown: Central Europe, the countries and the states. */
  areas: Area[];
}

/** One area's counts and tiers, rolled up the tree. */
export interface AreaView {
  id: string;
  records: Uint32Array;
  species: Uint32Array;
  /** Index into TIERS, for species with records. */
  tier: Uint8Array;
  /** Species per tier below each taxon: five numbers per taxon. */
  tierCounts: Uint32Array;
  /** One record in this many of the species' group. */
  oneIn: Float64Array;
  /** The best-recorded species at or below each taxon, used for its picture. */
  best: Int32Array;
  totals: { records: number; species: number; tiers: number[] };
}

export interface Area {
  id: string;
  name: string;
  local: string;
}

/** The country that an area lies in, or the area itself when it is a country. */
export const countryOf = (area: string) => area.split("-")[0]!;

/** Whether an area is a state and not a whole country. */
export const isState = (area: string) => area.includes("-");

/** Kingdoms that are not in play count as if nobody had recorded them. */
export function indexCountry(file: CountryFile, kingdoms?: readonly number[]): Country {
  const { id, parent, rank } = file.taxa;
  const size = id.length;
  const speciesRank = file.ranks.indexOf("species");
  const firstSpecies = rank.indexOf(speciesRank);
  const children: number[][] = Array.from({ length: size + 1 }, () => []);
  const group = new Int32Array(size);
  const inPlay = new Uint8Array(size);
  const known = new Set<number>(GROUPS);
  for (let taxon = 0; taxon < size; taxon++) {
    const above = parent[taxon]!;
    children[above + 1]!.push(taxon);
    const own = id[taxon]!;
    inPlay[taxon] = above === ROOT ? Number(kingdoms?.includes(own) ?? true) : inPlay[above]!;
    group[taxon] = known.has(own) ? own : above === ROOT ? 0 : group[above]!;
  }
  const positionOf = new Map(id.flatMap((value, position) => (inPlay[position] ? [[value, position] as const] : [])));
  const shortcuts = GROUPS.flatMap((group) => {
    const taxon = positionOf.get(group);
    return taxon === undefined ? [] : [{ taxon, group }];
  });
  const plain = ({ id, name, local }: Area): Area => ({ id, name, local });
  const [countries, regions] = [file.countries.map(plain), file.areas.map(plain)];
  return {
    file,
    kingdoms: id.filter((_, taxon) => parent[taxon] === ROOT && inPlay[taxon]),
    size,
    firstSpecies,
    childrenOf: (taxon) => children[taxon + 1]!,
    positionOf,
    group,
    shortcuts,
    countries,
    regions,
    areas: [plain(file.country), ...countries, ...regions.filter(({ id }) => isState(id))],
  };
}

function areaRecords(country: Country, areaId: string): Float64Array {
  const records = new Float64Array(country.size);
  for (const area of country.file.areas) {
    if (![country.file.country.id, countryOf(area.id), area.id].includes(areaId)) continue;
    let position = country.firstSpecies;
    area.species.forEach((step, i) => {
      position += step;
      if (country.positionOf.has(country.file.taxa.id[position]!)) records[position]! += area.records[i]!;
    });
  }
  return records;
}

/** The number of records of a species in each region, in the order of the regions. */
export function recordsByRegion(country: Country, species: number): number[] {
  return country.file.areas.map((area) => {
    let position = country.firstSpecies;
    const at = area.species.findIndex((step) => (position += step) >= species);
    return at >= 0 && position === species ? area.records[at]! : 0;
  });
}

/** Works for all of Central Europe, a country or a state. */
export function viewArea(country: Country, areaId: string): AreaView {
  const { size, firstSpecies, group } = country;
  const { parent } = country.file.taxa;
  const local = areaRecords(country, areaId);
  const national = areaId === country.file.country.id ? local : areaRecords(country, country.file.country.id);

  const groupTotals = new Map<number, { local: number; national: number }>();
  for (let taxon = firstSpecies; taxon < size; taxon++) {
    const key = group[taxon]!;
    const total = groupTotals.get(key) ?? { local: 0, national: 0 };
    total.local += local[taxon]!;
    total.national += national[taxon]!;
    groupTotals.set(key, total);
  }

  const bits = new Map<number, Map<number, number>>();
  const oneIn = new Float64Array(size);
  for (let taxon = firstSpecies; taxon < size; taxon++) {
    if (!local[taxon]) continue;
    const key = group[taxon]!;
    const total = groupTotals.get(key)!;
    const surprise = rarityBits({
      species: local[taxon]!,
      group: total.local,
      regionalShare: national[taxon]! / total.national,
    });
    oneIn[taxon] = 2 ** surprise;
    if (!bits.has(key)) bits.set(key, new Map());
    bits.get(key)!.set(taxon, surprise);
  }

  const tier = new Uint8Array(size);
  const tierCounts = new Uint32Array(size * TIERS.length);
  const records = Uint32Array.from(local);
  const species = new Uint32Array(size);
  const best = new Int32Array(size).fill(ROOT);
  for (const members of bits.values()) {
    for (const [taxon, name] of assignTiers(members)) {
      tier[taxon] = TIERS.indexOf(name);
      species[taxon] = 1;
      best[taxon] = taxon;
      tierCounts[taxon * TIERS.length + tier[taxon]!] = 1;
    }
  }

  const totals = { records: 0, species: 0, tiers: TIERS.map(() => 0) };
  for (let taxon = size - 1; taxon >= 0; taxon--) {
    const above = parent[taxon]!;
    if (above === ROOT) {
      totals.records += records[taxon]!;
      totals.species += species[taxon]!;
      TIERS.forEach((_, t) => (totals.tiers[t]! += tierCounts[taxon * TIERS.length + t]!));
      continue;
    }
    records[above]! += records[taxon]!;
    species[above]! += species[taxon]!;
    const candidate = best[taxon]!;
    if (candidate !== ROOT && (best[above] === ROOT || local[candidate]! > local[best[above]!]!)) {
      best[above] = candidate;
    }
    TIERS.forEach((_, t) => {
      tierCounts[above * TIERS.length + t]! += tierCounts[taxon * TIERS.length + t]!;
    });
  }
  return { id: areaId, records, species, tier, tierCounts, oneIn, best, totals };
}

/** Views of all areas, each worked out once when it is first asked for. */
export function viewsOf(country: Country): (areaId: string) => AreaView {
  const views = new Map<string, AreaView>();
  return (areaId) => views.get(areaId) ?? views.set(areaId, viewArea(country, areaId)).get(areaId)!;
}

export function isSpecies(country: Country, taxon: number): boolean {
  return taxon >= country.firstSpecies;
}

export function tierOf(view: AreaView, taxon: number): Tier {
  return TIERS[view.tier[taxon]!]!;
}

export function speciesTotal(view: AreaView, taxon: number): number {
  return taxon === ROOT ? view.totals.species : view.species[taxon]!;
}

/** Genera with records in this area at or below a group. None for a genus itself. */
export function genusTotal(country: Country, view: AreaView, taxon: number): number {
  const genus = country.file.ranks.indexOf("genus");
  if (country.file.taxa.rank[taxon] === genus) return 0;
  const genera = new Set<number>();
  for (const species of speciesBelow(country, view, taxon)) {
    const above = lineage(country, species).find((step) => country.file.taxa.rank[step] === genus);
    if (above !== undefined) genera.add(above);
  }
  return genera.size;
}

export function tierTotals(view: AreaView, taxon: number): number[] {
  if (taxon === ROOT) return view.totals.tiers;
  return [...view.tierCounts.subarray(taxon * TIERS.length, (taxon + 1) * TIERS.length)];
}

/** Children with records in this area, largest branch first. */
export function presentChildren(country: Country, view: AreaView, taxon: number): number[] {
  return country
    .childrenOf(taxon)
    .filter((child) => view.species[child]! > 0)
    .sort((a, b) => view.species[b]! - view.species[a]! || view.records[b]! - view.records[a]!);
}

/** All species below a taxon with records in this area, most recorded first. */
export function speciesBelow(country: Country, view: AreaView, taxon: number): number[] {
  const found: number[] = [];
  const open = [taxon];
  while (open.length > 0) {
    const next = open.pop()!;
    if (next !== ROOT && isSpecies(country, next)) {
      if (view.species[next]) found.push(next);
    } else {
      open.push(...country.childrenOf(next));
    }
  }
  return found.sort((a, b) => view.records[b]! - view.records[a]! || view.oneIn[a]! - view.oneIn[b]!);
}

/** Skips ranks that hold only one branch, so that every step offers a choice. It stops at a branch that may not be entered. */
export function settle(country: Country, view: AreaView, taxon: number, enter: (branch: number) => boolean = () => true): number {
  let current = taxon;
  for (;;) {
    const children = presentChildren(country, view, current);
    if (children.length !== 1 || isSpecies(country, children[0]!) || !enter(children[0]!)) return current;
    current = children[0]!;
  }
}

/** The closest group above that offers a choice, or null above all life. */
export function outOf(country: Country, view: AreaView, taxon: number): number | null {
  if (taxon === ROOT) return null;
  return lineage(country, taxon).slice(0, -1).findLast((step) => presentChildren(country, view, step).length > 1) ?? ROOT;
}

export function lineage(country: Country, taxon: number): number[] {
  const path: number[] = [];
  for (let at = taxon; at !== ROOT; at = country.file.taxa.parent[at]!) path.unshift(at);
  return path;
}

/** The name in one language, or the scientific name where that language has none. */
export function commonName(country: Country, taxon: number, language: Language): string {
  if (taxon === ROOT) return language === "de" ? "Alles Leben" : "All life";
  return country.file.taxa[language][taxon] || country.file.taxa.name[taxon]!;
}

/** "Gulls, Buttonquails, Sandpipers and Allies" is too long for a small circle. */
export function shortName(name: string, language: Language): string {
  const plain = name.replace(/ \[.*\]$/, "").replace(/ +\(Gattung\)$/, "").replace(/ including .*$/i, "");
  const [first, ...others] = plain.split(",");
  // The first part of "Sägehorn-, Schenkel- & Hosenbienen" is not a name of its own.
  if (others.length === 0 || first!.endsWith("-")) return plain;
  return `${first} ${language === "de" ? "u. a." : "& allies"}`;
}

export function groupOf(country: Country, taxon: number): Group {
  return country.group[taxon] as Group;
}
