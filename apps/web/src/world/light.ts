import { RANKS } from "@umwelt/game-core";
import { ROOT, isSpecies, lineage, presentChildren, type AreaView, type Country } from "../data/country";
import { lch } from "../hex/color";
import { STEPS } from "./grid";
import type { Layout } from "./layout";

/** The brightest a hexagon can be: its species was found. */
export const FOUND = RANKS.length;

/** The colours of a continent, in dusk and in full light. */
export interface Ground {
  light: readonly [dusk: number, day: number];
  chroma: readonly [dusk: number, day: number];
  /** The hue in the middle. Groups vary it, see tintsOf. */
  hue: number;
}

const PLANTS: Ground = { light: [0.38, 0.78], chroma: [0.05, 0.18], hue: 145 };
/** By kingdom: animals are orange and yellow, plants green, fungi brown. */
const GROUNDS: Record<number, Ground> = {
  1: { light: [0.7, 0.87], chroma: [0.11, 0.175], hue: 80 },
  47126: PLANTS,
  47170: { light: [0.34, 0.64], chroma: [0.035, 0.1], hue: 70 },
};

export function groundOf(kingdom: number): Ground {
  return GROUNDS[kingdom] ?? PLANTS;
}

/** The colour of land. The more groups of a species are unlocked, the more daylight it gets. */
export function shade({ light, chroma }: Ground, glow: number, hue: number, lift = 0): string {
  if (glow === FOUND) return lch(0.97, 0.03, 95);
  const day = (glow / (FOUND - 1)) ** 1.2;
  return lch(light[0] + (light[1] - light[0]) * day + lift, chroma[0] + (chroma[1] - chroma[0]) * day, hue);
}

/**
 * How bright each species is, by position: the lowest rank at which one of its groups is unlocked.
 * 0 is dark, 1 means that only its kingdom is known, and FOUND that the species itself is.
 */
export function glowOf(country: Country, unlocked: ReadonlySet<number>): Uint8Array {
  const { parent, rank } = country.file.taxa;
  const glow = new Uint8Array(country.size);
  for (let taxon = 0; taxon < country.size; taxon++) {
    const above = parent[taxon]!;
    glow[taxon] = unlocked.has(taxon) ? rank[taxon]! + 1 : above === ROOT ? 0 : glow[above]!;
  }
  return glow;
}

/** How the colour of each species differs from the usual one of its continent, by position. */
export interface Tints {
  /** Degrees on the colour circle. */
  hue: Float32Array;
  light: Float32Array;
}

/**
 * What a group may add to the colour of the group above it, as degrees of hue and as lightness.
 * The steps get smaller from rank to rank, so a province always looks like a part of its country.
 */
const STEPS_BY_RANK: Record<string, readonly (readonly [hue: number, light: number])[]> = {
  phylum: [[0, 0], [-6, 0], [6, 0]],
  class: [[0, 0], [-7, 0], [7, 0]],
  order: [[-15, -0.035], [13, 0.03], [-2, 0.045], [5, -0.05], [-9, 0.012]],
  family: [[-6, -0.034], [6, 0.034], [-5, 0.03], [6, -0.03], [0, 0]],
  genus: [[-3, -0.02], [3, 0.02], [-3, 0.018], [3, -0.018], [0, 0]],
};
/** A degree of hue looks about as different as this much lightness. */
const DEGREE = 0.0028;

/** Colours the tree from the top down. Neighbours on the map that share a parent get steps that differ clearly. */
export function tintsOf(country: Country, view: AreaView, { speciesAt, cellOf }: Layout): Tints {
  const { id, parent, rank } = country.file.taxa;
  const hue = new Float32Array(country.size);
  const light = new Float32Array(country.size);

  /** For each pair of siblings, how many hexagons of them touch. */
  const borders = new Map<number, Map<number, number>>();
  const lines = new Map<number, number[]>();
  const lineOf = (species: number) => lines.get(species) ?? lines.set(species, lineage(country, species)).get(species)!;
  for (let species = country.firstSpecies; species < country.size; species++) {
    const cell = cellOf[species]!;
    if (cell < 0) continue;
    for (const step of STEPS) {
      const beside = speciesAt[cell + step]!;
      if (beside < 0 || parent[beside] === parent[species]) continue;
      const [own, other] = [lineOf(species), lineOf(beside)];
      let split = 0;
      while (own[split] === other[split]) split++;
      const [a, b] = [own[split]!, other[split]!];
      if (!borders.has(a)) borders.set(a, new Map());
      borders.get(a)!.set(b, (borders.get(a)!.get(b) ?? 0) + 1);
    }
  }

  const spread = (taxon: number) => {
    if (isSpecies(country, taxon)) return;
    const chosen = new Map<number, number>();
    for (const child of presentChildren(country, view, taxon)) {
      const steps = STEPS_BY_RANK[country.file.ranks[rank[child]!]!];
      let best = 0;
      if (steps) {
        let least = Infinity;
        steps.forEach(([h, l], i) => {
          let price = 0;
          for (const [beside, length] of borders.get(child) ?? []) {
            const other = chosen.get(beside);
            if (other !== undefined) price += length / (0.005 + Math.hypot((h - steps[other]![0]) * DEGREE, l - steps[other]![1]));
          }
          // Without a neighbour to differ from, all steps are used in turn.
          price += ((i - chosen.size) % steps.length + steps.length) % steps.length;
          if (price < least) [best, least] = [i, price];
        });
        chosen.set(child, best);
      }
      const [h, l] = steps?.[best] ?? [0, 0];
      hue[child] = hue[taxon]! + h;
      light[child] = light[taxon]! + l;
      spread(child);
    }
  };
  for (const kingdom of presentChildren(country, view, ROOT)) {
    hue[kingdom] = groundOf(id[kingdom]!).hue;
    spread(kingdom);
  }
  return { hue, light };
}
