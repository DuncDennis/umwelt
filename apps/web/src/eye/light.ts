import { RANKS } from "@umwelt/game-core";
import { ROOT, isSpecies, presentChildren, type AreaView, type Country } from "../data/country";
import { lch } from "../hex/color";

/** The brightest a hexagon can be: its species was found. */
export const FOUND = RANKS.length;

/** Lightness and chroma for each number of unlocked groups, from none to the species itself. */
const LIGHT = [0.305, 0.365, 0.405, 0.455, 0.515, 0.595, 0.68, 0.9];
const CHROMA = [0.032, 0.055, 0.07, 0.085, 0.105, 0.125, 0.145, 0.16];

export function shade(glow: number, hue: number, lift = 0): string {
  return lch(LIGHT[glow]! + lift, CHROMA[glow]!, hue);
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

/** Hues in degrees, by scientific name. Each kingdom keeps to its own part of the colour wheel. */
const HUES: Record<string, readonly [number, number]> = {
  Animalia: [-18, 78], Plantae: [118, 192], Fungi: [262, 322],
};

/** Degrees between neighbouring genera, so that they can be told apart inside a family. */
const GENUS_STEP = 9;

/** Relatives have similar hues. The hues of a genus are close to the one of its family. */
export function huesOf(country: Country, view: AreaView): Float32Array {
  const hues = new Float32Array(country.size);
  const { name, rank } = country.file.taxa;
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
  for (const kingdom of presentChildren(country, view, ROOT)) spread(kingdom, ...(HUES[name[kingdom]!] ?? [200, 250]));
  return hues;
}
