import { ROOT, isSpecies, lineage, presentChildren, type AreaView, type Country } from "../data/country";
import { lch } from "../hex/color";
import { STEPS } from "./grid";
import type { Layout } from "./layout";

/** What a hexagon can be: part of a locked region, part of an unlocked one, a species that was found, or land outside the open group. */
export const LOCKED = 0;
export const OPEN = 1;
export const FOUND = 2;
export const OUTSIDE = 3;

/** The usual colour of a kingdom. */
export interface Ground {
  light: number;
  chroma: number;
  /** The hue in the middle. Groups vary it, see tintsOf. */
  hue: number;
  /** Locked land leans towards this hue, because dark yellow would look olive. */
  dusk: number;
}

const PLANTS: Ground = { light: 0.66, chroma: 0.13, hue: 138, dusk: 138 };
/** By kingdom: animals have the colours of fur, plants of leaves, and fungi of russulas, amethyst deceivers and brown boletes. */
const GROUNDS: Record<number, Ground> = {
  1: { light: 0.76, chroma: 0.13, hue: 62, dusk: 48 },
  47126: PLANTS,
  47170: { light: 0.64, chroma: 0.09, hue: 372, dusk: 385 },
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

/** Dots over locked regions, in pixels: how far they are apart, their radius and how much that differs. Clear black darkens a colour without changing its hue. */
export const SPORES = { apart: 13, size: 2.35, differ: 0.75, ink: "#00000030" } as const;

/**
 * The colour of land in the open group. `lift` and `rich` add lightness and chroma. `dark` goes from 0 for the true colour to 1 for the locked regions of the
 * current level, which are darker than any unlocked land of their kingdom.
 */
export function shade({ light, chroma, dusk }: Ground, glow: number, hue: number, lift = 0, rich = 0, dark = glow === LOCKED ? 1 : 0): string {
  if (glow === FOUND) return lch(0.97, 0.03, 95);
  return lch(light * (1 - 0.38 * dark) + lift * (1 - 0.9 * dark), (chroma + rich) * (1 - 0.42 * dark), hue + (dusk - hue) * 0.55 * dark);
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
  /** Degrees on the colour circle. Those of the fungi go on beyond 360, so that averages need no care. */
  hue: Float32Array;
  light: Float32Array;
  chroma: Float32Array;
}

type Colour = readonly [light: number, chroma: number, hue: number];
const LEAVES: readonly Colour[] = [[0.67, 0.15, 139], [0.79, 0.15, 122], [0.56, 0.115, 148], [0.73, 0.1, 162], [0.64, 0.12, 126], [0.51, 0.085, 156]];
/** The colours of the orders by kingdom, the ones for the largest orders first. Phyla and classes show no colour of their own. */
const COUNTRIES: Record<number, readonly Colour[]> = {
  // Fox, honey, squirrel, sand, wheat and bark
  1: [[0.73, 0.145, 50], [0.83, 0.13, 82], [0.66, 0.135, 38], [0.87, 0.08, 84], [0.77, 0.14, 68], [0.62, 0.09, 52]],
  47126: LEAVES,
  // Wine, dusty rose, plum, lilac, cream and chestnut
  47170: [[0.57, 0.093, 373], [0.73, 0.08, 390], [0.5, 0.075, 362], [0.65, 0.066, 338], [0.81, 0.06, 412], [0.53, 0.085, 405]],
};
/** What a family or a genus adds to the colour of the group above it. The steps are small, so a province always looks like a part of its country. */
const FAMILY: readonly Colour[] = [[-0.022, 0, -2], [0.026, 0, 3], [0.004, 0, 0], [-0.04, 0, 0], [0.044, 0, 0]];
const GENUS: readonly Colour[] = [[0, 0, 0], [0.018, 0, 2], [-0.018, 0, -2]];
/** A degree of hue looks about as different as this much lightness. */
const DEGREE = 0.0028;

/** Colours the tree from the top down. Neighbours on the map that share a parent get steps that differ clearly. */
export function tintsOf(country: Country, view: AreaView, { speciesAt, cellOf }: Layout): Tints {
  const { id, parent, rank } = country.file.taxa;
  const hue = new Float32Array(country.size);
  const light = new Float32Array(country.size);
  const chroma = new Float32Array(country.size);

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

  const ranks = country.file.ranks;
  const [order, genus] = [ranks.indexOf("order"), ranks.indexOf("genus")];
  const spread = (taxon: number, kingdom: number) => {
    if (isSpecies(country, taxon)) return;
    const children = presentChildren(country, view, taxon);
    /** The place of each group among its siblings, from the largest one on. */
    const place = new Map(children.map((child, i) => [child, i]));
    const ground = groundOf(kingdom);
    const chosen = new Map<number, Colour>();
    for (const child of [...children].sort((a, b) => a - b)) {
      const above: Colour = [light[taxon]!, chroma[taxon]!, hue[taxon]!];
      const add = ([l, c, h]: Colour): Colour => [above[0] + l, above[1] + c, above[2] + h];
      let own = above;
      let choices: readonly Colour[] = [];
      // A few families hang directly on a class. They are countries too.
      if (rank[child]! >= order && rank[child]! <= genus && rank[taxon]! < order) {
        choices = (COUNTRIES[kingdom] ?? LEAVES).map(([l, c, h]) => [l - ground.light, c - ground.chroma, h] as const);
      } else if (rank[child] === genus) choices = GENUS.map(add);
      else if (rank[child] === order + 1) choices = FAMILY.map(add);
      let least = Infinity;
      choices.forEach((choice, i) => {
        // Without a neighbour to differ from, all colours are used in turn.
        let price = (((i - place.get(child)!) % choices.length) + choices.length) % choices.length;
        for (const [beside, length] of borders.get(child) ?? []) {
          const other = chosen.get(beside);
          if (other) price += length / (0.005 + Math.hypot((choice[2] - other[2]) * DEGREE, choice[0] - other[0], choice[1] - other[1]));
        }
        if (price < least) [own, least] = [choice, price];
      });
      if (choices.length > 0) chosen.set(child, own);
      [light[child], chroma[child], hue[child]] = own;
      spread(child, kingdom);
    }
  };
  for (const kingdom of presentChildren(country, view, ROOT)) {
    hue[kingdom] = groundOf(id[kingdom]!).hue;
    spread(kingdom, id[kingdom]!);
  }
  return { hue, light, chroma };
}

/** The colours of all land. */
export interface Colours {
  /** The ground of each taxon, by position. */
  grounds: readonly Ground[];
  tints: Tints;
}

export const coloursOf = (country: Country, view: AreaView, layout: Layout): Colours => ({ grounds: groundsOf(country), tints: tintsOf(country, view, layout) });

/** The colour of a species where it is unlocked, without the relief of the land. */
export const inkOf = ({ grounds, tints }: Colours, species: number): string => shade(grounds[species]!, OPEN, tints.hue[species]!, tints.light[species]!, tints.chroma[species]!);

/** The average colour of the species in each group. */
export function averagesOf(country: Country, { cellOf }: Layout, tints: Tints): Tints {
  const { parent } = country.file.taxa;
  const count = new Float64Array(country.size);
  for (let taxon = country.size - 1; taxon >= 0; taxon--) {
    if (cellOf[taxon]! >= 0) count[taxon] = 1;
    if (parent[taxon] !== ROOT) count[parent[taxon]!]! += count[taxon]!;
  }
  const mean = (values: Float32Array) => {
    const sum = Float64Array.from(values, (value, taxon) => (cellOf[taxon]! >= 0 ? value : 0));
    for (let taxon = country.size - 1; taxon >= 0; taxon--) if (parent[taxon] !== ROOT) sum[parent[taxon]!]! += sum[taxon]!;
    return Float32Array.from(sum, (value, taxon) => value / Math.max(1, count[taxon]!));
  };
  return { hue: mean(tints.hue), light: mean(tints.light), chroma: mean(tints.chroma) };
}
