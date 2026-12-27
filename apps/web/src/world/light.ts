import { RANKS } from "@umwelt/game-core";
import { ROOT, isSpecies, presentChildren, type AreaView, type Country } from "../data/country";
import { lch } from "../hex/color";

/** The brightest a hexagon can be: its species was found. */
export const FOUND = RANKS.length;

/** The colours of a continent, in dusk and in full light. */
export interface Ground {
  light: readonly [dusk: number, day: number];
  chroma: readonly [dusk: number, day: number];
  /** Relatives have similar hues within this range. */
  hues: readonly [number, number];
}

const PLANTS: Ground = { light: [0.38, 0.78], chroma: [0.05, 0.18], hues: [122, 166] };
/** By kingdom: animals are orange and yellow, plants green, fungi brown. */
const GROUNDS: Record<number, Ground> = {
  1: { light: [0.7, 0.87], chroma: [0.11, 0.175], hues: [66, 100] },
  47126: PLANTS,
  47170: { light: [0.34, 0.64], chroma: [0.035, 0.1], hues: [54, 78] },
};

export function groundOf(kingdom: number): Ground {
  return GROUNDS[kingdom] ?? PLANTS;
}

export function middleHue({ hues }: Ground): number {
  return (hues[0] + hues[1]) / 2;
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

/** Degrees between neighbouring genera, so that they can be told apart inside a family. */
const GENUS_STEP = 6;

/** Relatives have similar hues. The hues of a genus are close to the one of its family. */
export function huesOf(country: Country, view: AreaView): Float32Array {
  const hues = new Float32Array(country.size);
  const { id, rank } = country.file.taxa;
  const family = country.file.ranks.indexOf("family");
  const spread = (taxon: number, from: number, to: number) => {
    hues[taxon] = (from + to) / 2;
    if (isSpecies(country, taxon)) return;
    const children = presentChildren(country, view, taxon);
    const total = children.reduce((sum, child) => sum + Math.sqrt(view.species[child]!), 0);
    let start = from;
    children.forEach((child, i) => {
      const width = ((to - from) * Math.sqrt(view.species[child]!)) / total;
      if (rank[taxon]! < family) {
        spread(child, start, start + width);
      } else {
        const hue = hues[taxon]! + (rank[taxon] === family ? ((i % 3) - 1) * GENUS_STEP : 0);
        spread(child, hue, hue);
      }
      start += width;
    });
  };
  for (const kingdom of presentChildren(country, view, ROOT)) spread(kingdom, ...groundOf(id[kingdom]!).hues);
  return hues;
}
