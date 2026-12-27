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
  /** iNaturalist taxon id. The closest group that we know if the species is not on our list. */
  taxon: number;
  /** The scientific name of a species that is not on our list. */
  unlisted?: string;
  /** Day of the observation, as in 2026-12-27. Null when iNaturalist hides it. */
  on: string | null;
  /** iNaturalist observation id. Practice finds have none. */
  observation?: number;
  /** The state it was found in, or null if that is not known. */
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

/** Only finds with a species unlock anything. It does not have to be on our list. */
export function hasSpecies(country: Country, { taxon, unlisted }: SavedFind): boolean {
  return unlisted !== undefined || isSpecies(country, country.positionOf.get(taxon)!);
}

export type ViewOf = (area: string) => AreaView;

/** How rare a species is in the whole country and in one state, both within its own group. */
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
  return { path: pathOf(country, taxon), toSpecies: hasSpecies(country, saved), on: saved.on, counts: saved.confirmed, tiers, typical };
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
