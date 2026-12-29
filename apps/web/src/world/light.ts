import { ROOT, isSpecies, lineage, presentChildren, type AreaView, type Country } from "../data/country";
import { lch } from "../hex/color";
import { STEPS } from "./grid";
import { paint, type Palette } from "../lab/looks";
import type { Layout } from "./layout";

/** What a hexagon can be: part of a locked region, part of an unlocked one, a species that was found, or land outside the open group. */
export const LOCKED = 0;
export const OPEN = 1;
export const FOUND = 2;
export const OUTSIDE = 3;

/** The colour of a kingdom. */
export interface Ground {
  light: number;
  chroma: number;
  /** The hue in the middle. Groups vary it, see tintsOf. */
  hue: number;
  /** Locked land leans towards this hue, because dark yellow would look olive. */
  dusk: number | null;
}

const PLANTS: Ground = { light: 0.7, chroma: 0.16, hue: 145, dusk: 145 };
/** By kingdom: animals are orange and yellow, plants green, fungi brown. */
const GROUNDS: Record<number, Ground> = {
  1: { light: 0.81, chroma: 0.16, hue: 80, dusk: 52 },
  47126: PLANTS,
  47170: { light: 0.58, chroma: 0.09, hue: 70, dusk: 52 },
};

export function groundOf(kingdom: number): Ground {
  return GROUNDS[kingdom] ?? PLANTS;
}

/** The ground of each taxon, by position. */
export function groundsOf(country: Country): Ground[] {
  const { id, parent } = country.file.taxa;
  const grounds: Ground[] = [];
  id.forEach((own, taxon) => grounds.push(parent[taxon] === ROOT ? groundOf(own) : grounds[parent[taxon]!]!));
  return grounds;
}

/** Diagonal stripes over locked regions, in pixels. Clear black darkens a colour without changing its hue. */
export const STRIPES = { apart: 17, width: 7, ink: "#0000002e" } as const;

/** Degrees from one hue to another, the short way around the circle. */
const turnTo = (from: number, to: number) => ((((to - from + 180) % 360) + 360) % 360) - 180;

/**
 * The colour of land in the open group. `dark` goes from 0 for the true colour to 1 for the locked regions of the
 * current level, which are darker than any unlocked land of their kingdom.
 */
export function shade({ light, chroma, dusk }: Ground, glow: number, hue: number, lift = 0, dark = glow === LOCKED ? 1 : 0, rich = 0): string {
  if (glow === FOUND) return lch(0.97, 0.03, 95);
  return lch(light * (1 - 0.38 * dark) + lift * (1 - 0.65 * dark), (chroma + rich) * (1 - 0.42 * dark), dusk === null ? hue : hue + turnTo(hue, dusk) * 0.55 * dark);
}

/** The branch of the open group that each taxon belongs to, by position, or ROOT for the group itself and all outside it. */
export function regionsOf(country: Country, focus: number): Int32Array {
  const { parent } = country.file.taxa;
  const region = new Int32Array(country.size).fill(ROOT);
  for (let taxon = 0; taxon < country.size; taxon++) {
    const above = parent[taxon]!;
    if (above === focus) region[taxon] = taxon;
    else if (above !== ROOT) region[taxon] = region[above]!;
  }
  return region;
}

/** The state of each species, by position. A find unlocks the regions it is in, and none beside them. */
export function glowOf(country: Country, regions: Int32Array, unlocked: ReadonlySet<number>): Uint8Array {
  const glow = new Uint8Array(country.size);
  for (let species = country.firstSpecies; species < country.size; species++) {
    const region = regions[species]!;
    glow[species] = region === ROOT ? OUTSIDE : unlocked.has(species) ? FOUND : unlocked.has(region) ? OPEN : LOCKED;
  }
  return glow;
}

/**
 * How finely each species may be drawn, by position: the highest locked group that holds it below the open one,
 * or the species itself if all groups around it are unlocked. ROOT outside the open group.
 */
export function patchesOf(country: Country, regions: Int32Array, unlocked: ReadonlySet<number>): Int32Array {
  const { parent } = country.file.taxa;
  const patch = new Int32Array(country.size).fill(ROOT);
  for (let taxon = 0; taxon < country.size; taxon++) {
    if (regions[taxon] === ROOT) continue;
    const above = regions[taxon] === taxon ? ROOT : patch[parent[taxon]!]!;
    patch[taxon] = above === ROOT || unlocked.has(above) ? taxon : above;
  }
  return patch;
}

/** How dark a locked group inside an unlocked region is. The phyla are darkest, and each rank is closer to the true colour. */
export function darknessOf({ file: { ranks, taxa } }: Country, group: number): number {
  const species = ranks.length - 1;
  return (0.62 * (species - taxa.rank[group]!)) / (species - 1);
}

/**
 * Whether the player may know what a taxon is. The kingdoms are never a secret. A find also tells the names of the other
 * species in its genus, but they stay locked.
 */
export function isNamed(country: Country, unlocked: ReadonlySet<number>, taxon: number): boolean {
  const above = country.file.taxa.parent[taxon];
  return taxon === ROOT || above === ROOT || unlocked.has(taxon) || (isSpecies(country, taxon) && unlocked.has(above!));
}

/** How the colour of each taxon differs from the usual one of its continent, by position. */
export interface Tints {
  /** Degrees on the colour circle. */
  hue: Float32Array;
  light: Float32Array;
  /** Only palettes with colours of different strength have it. */
  chroma?: Float32Array;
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

/** For each group, the siblings that it touches on the map, and along how many hexagons. */
export function bordersOf(country: Country, { speciesAt, cellOf }: Layout): Map<number, Map<number, number>> {
  const { parent } = country.file.taxa;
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
  return borders;
}

/** Colours the tree from the top down. Neighbours on the map that share a parent get steps that differ clearly. */
export function tintsOf(country: Country, view: AreaView, layout: Layout): Tints {
  const { id, rank } = country.file.taxa;
  const hue = new Float32Array(country.size);
  const light = new Float32Array(country.size);
  const borders = bordersOf(country, layout);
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

/** The colours of all land. */
export interface Colours {
  /** The ground of each taxon, by position. */
  grounds: readonly Ground[];
  tints: Tints;
}

export function coloursOf(country: Country, view: AreaView, layout: Layout, palette: Palette | null = null): Colours {
  if (!palette) return { grounds: groundsOf(country), tints: tintsOf(country, view, layout) };
  const borders = bordersOf(country, layout);
  return paint(country, palette, view.species, (taxon) => borders.get(taxon));
}

/** The colour of a species where it is unlocked, without the relief of the land. */
export const inkOf = ({ grounds, tints }: Colours, species: number): string => shade(grounds[species]!, OPEN, tints.hue[species]!, tints.light[species]!, 0, tints.chroma?.[species]);

/** The average colour of the species in each group. */
export function averagesOf(country: Country, { cellOf }: Layout, tints: Tints, grounds: readonly Ground[] = []): Tints {
  const { parent } = country.file.taxa;
  const mean = (valueOf: (species: number) => number) => {
    const count = new Float64Array(country.size);
    const sum = new Float64Array(country.size);
    for (let taxon = country.size - 1; taxon >= 0; taxon--) {
      if (cellOf[taxon]! >= 0) [count[taxon], sum[taxon]] = [1, valueOf(taxon)];
      const above = parent[taxon]!;
      if (above === ROOT) continue;
      count[above]! += count[taxon]!;
      sum[above]! += sum[taxon]!;
    }
    return Float32Array.from(sum, (value, taxon) => value / Math.max(1, count[taxon]!));
  };
  const light = mean((species) => tints.light[species]!);
  const { chroma } = tints;
  if (!chroma) return { hue: mean((species) => tints.hue[species]!), light };
  // Hues lie on a circle, so the average of quite different ones needs both of its directions.
  const strength = (species: number) => grounds[species]!.chroma + chroma[species]!;
  const angle = (species: number) => (tints.hue[species]! * Math.PI) / 180;
  const [x, y] = [mean((species) => strength(species) * Math.cos(angle(species))), mean((species) => strength(species) * Math.sin(angle(species)))];
  return {
    light,
    hue: x.map((value, taxon) => (Math.atan2(y[taxon]!, value) * 180) / Math.PI),
    chroma: x.map((value, taxon) => Math.max(0.05, Math.hypot(value, y[taxon]!)) - (grounds[taxon]?.chroma ?? 0)),
  };
}
