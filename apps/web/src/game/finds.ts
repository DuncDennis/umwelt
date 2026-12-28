import { RANKS, TIERS, isTypical, type Find, type Path } from "@umwelt/game-core";
import { ROOT, isSpecies, lineage, type AreaView, type Country } from "../data/country";

/** A photo of an observation. Its author is the player. */
export interface OwnPhoto {
  /** The small square. */
  url: string;
  /** Null when all rights are reserved. */
  licence: string | null;
}

/** A find as it is kept on the device. Everything else about the game is worked out from these. */
export interface SavedFind {
  /** iNaturalist taxon id. The closest group that we know if the species is not on the map. */
  taxon: number;
  /** The scientific name of a species that is not on the map. Such a find changes nothing. */
  unlisted?: string;
  /** Day of the observation, as in 2026-12-27. Null when iNaturalist hides it. */
  on: string | null;
  /** iNaturalist observation id. Practice finds have none. */
  observation?: number;
  /** The region it was found in, or null if that is not known. */
  area: string | null;
  /** Whether the iNaturalist community agrees on what it is. */
  confirmed: boolean;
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

/** Only finds of a species that is on the map unlock anything. */
export function hasSpecies(country: Country, { taxon }: SavedFind): boolean {
  return isSpecies(country, country.positionOf.get(taxon)!);
}

/** The region with most of the finds, or null without any. */
export function usualRegion(finds: readonly SavedFind[]): string | null {
  const counts = new Map<string, number>();
  for (const { area } of finds) if (area) counts.set(area, (counts.get(area) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

export type ViewOf = (area: string) => AreaView;

/** How rare a species is in all of Central Europe and in one region of it, both within its own group. */
export interface TwoTiers {
  country: Find["tiers"]["country"];
  state: Find["tiers"]["state"];
  typical: boolean;
}

export function tiersOf(country: Country, viewOf: ViewOf, taxon: number, area: string | null): TwoTiers {
  if (taxon === ROOT || !isSpecies(country, taxon)) return { country: null, state: null, typical: false };
  const whole = viewOf(country.file.country.id);
  const local = area === null ? null : viewOf(area);
  const tier = (view: AreaView | null) => (view && view.records[taxon]! > 0 ? TIERS[view.tier[taxon]!]! : null);
  const typical = tier(local) !== null && isTypical(whole.oneIn[taxon]!, local!.oneIn[taxon]!, local!.records[taxon]!);
  return { country: tier(whole), state: tier(local), typical };
}

export function toFind(country: Country, viewOf: ViewOf, saved: SavedFind): Find {
  const taxon = country.positionOf.get(saved.taxon)!;
  const { typical, ...tiers } = tiersOf(country, viewOf, taxon, saved.area);
  return { path: pathOf(country, taxon), on: saved.on, counts: saved.confirmed, tiers, typical };
}

/** Draws species at random, each as likely as its share of all records in the region. */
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
