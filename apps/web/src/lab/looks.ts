import { ROOT, type Country } from "../data/country";
import { lch } from "../hex/color";
import { groundOf, type Ground, type Tints } from "../world/light";
import photoColours from "./photo-colours.json";

/** Lightness, chroma and hue. */
type Swatch = readonly [light: number, chroma: number, hue: number];
const [ANIMALS, PLANTS, FUNGI] = [1, 47126, 47170];

/** The colours of the orders in each kingdom. Everything below an order only varies its lightness a little. */
export interface Palette {
  grounds: Record<number, Ground>;
  /** Neighbouring orders take different ones of these. */
  orders: Record<number, readonly Swatch[]>;
  /** The colours of groups that have one of their own, by taxon id. */
  own?: Record<string, Swatch>;
}

const ground = ([light, chroma, hue]: Swatch, dusk = hue): Ground => ({ light, chroma, hue, dusk });

/** Fur, leaves and caps: fox and honey, moss and spring leaves, russulas and amethyst deceivers. */
const NATURE: Palette = {
  grounds: { [ANIMALS!]: ground([0.76, 0.13, 62], 48), [PLANTS!]: ground([0.66, 0.13, 138]), [FUNGI!]: ground([0.64, 0.1, 345]) },
  orders: {
    [ANIMALS!]: [[0.73, 0.145, 50], [0.83, 0.13, 82], [0.66, 0.135, 38], [0.87, 0.08, 84], [0.77, 0.14, 68], [0.62, 0.09, 52]],
    [PLANTS!]: [[0.67, 0.15, 139], [0.79, 0.15, 122], [0.56, 0.115, 148], [0.73, 0.1, 162], [0.64, 0.12, 126], [0.51, 0.085, 156]],
    [FUNGI!]: [[0.6, 0.125, 352], [0.74, 0.085, 368], [0.5, 0.095, 330], [0.67, 0.105, 312], [0.82, 0.05, 385], [0.57, 0.11, 374]],
  },
};
/** One hue for each kingdom, and only lighter or darker inside it. */
const CALM: Palette = {
  grounds: { [ANIMALS!]: ground([0.72, 0.135, 48]), [PLANTS!]: ground([0.68, 0.125, 148]), [FUNGI!]: ground([0.64, 0.12, 308]) },
  orders: {
    [ANIMALS!]: [0.71, 0.8, 0.64, 0.76, 0.67].map((light) => [light, 0.135, 48] as const),
    [PLANTS!]: [0.66, 0.76, 0.59, 0.71, 0.62].map((light) => [light, 0.125, 148] as const),
    [FUNGI!]: [0.63, 0.73, 0.55, 0.68, 0.59].map((light) => [light, 0.12, 308] as const),
  },
};
/** Every order has the typical colour of its species on photos, made bright enough for a map. */
const PHOTOS: Palette = {
  ...NATURE,
  own: Object.fromEntries(Object.entries(photoColours as unknown as Record<string, Swatch & { 3: number }>).map(([id, [light, chroma, hue, kingdom]]) => {
    const { light: L, chroma: C, hue: H } = NATURE.grounds[kingdom]!;
    // Closer to the colour of the kingdom, which photos of brown insects and brown fungi would not tell apart
    const [l, c, h] = mix([Math.min(0.88, 0.6 + 0.42 * Math.max(0, light - 0.28)), chroma * 1.45, hue], [L, C, H], 0.36);
    return [id, [l, Math.min(0.17, Math.max(0.075, c)), h]];
  })),
};

export const PALETTES = { nature: NATURE, calm: CALM, photos: PHOTOS };

/** Colours the tree like tintsOf does, with the swatches of a palette. */
export function paint(country: Country, palette: Palette, species: Uint32Array, neighbours: (taxon: number) => ReadonlyMap<number, number> | undefined): { grounds: Ground[]; tints: Tints } {
  const { id, parent, rank } = country.file.taxa;
  const order = country.file.ranks.indexOf("order");
  const grounds: Ground[] = [];
  const [hue, light, chroma] = [new Float32Array(country.size), new Float32Array(country.size), new Float32Array(country.size)];
  const chosen = new Map<number, Swatch>();
  /** The place of each group among those beside it, from the largest one on. The large ones get different colours first. */
  const place = new Int32Array(country.size);
  const used = new Map<number, number>();
  for (const taxon of Array.from(species, (_, taxon) => taxon).filter((taxon) => taxon < country.firstSpecies).sort((a, b) => species[b]! - species[a]!)) {
    const turn = used.get(parent[taxon]!) ?? 0;
    place[taxon] = turn;
    used.set(parent[taxon]!, turn + 1);
  }
  const kingdomOf: number[] = [];
  /** What a family and a genus add to the lightness and hue of the group above. */
  const steps: Record<number, readonly (readonly [number, number])[]> = {
    [order + 1]: [[-0.022, -2], [0.026, 3], [0.004, 0], [-0.04, 0], [0.044, 0]],
    [order + 2]: [[0, 0], [0.013, 1], [-0.013, -1]],
  };
  for (let taxon = 0; taxon < country.size; taxon++) {
    const above = parent[taxon]!;
    kingdomOf[taxon] = above === ROOT ? id[taxon]! : kingdomOf[above]!;
    const base = palette.grounds[kingdomOf[taxon]!] ?? groundOf(id[taxon]!);
    grounds[taxon] = above === ROOT ? base : grounds[above]!;
    let swatch: Swatch = above === ROOT ? [base.light, base.chroma, base.hue] : [light[above]! + base.light, chroma[above]! + base.chroma, hue[above]!];
    const choices: readonly Swatch[] | undefined = rank[taxon] === order || (rank[taxon]! < country.file.ranks.length - 1 && rank[taxon]! > order && rank[above]! < order)
      ? palette.own?.[id[taxon]!] ? [palette.own[id[taxon]!]!] : palette.orders[kingdomOf[taxon]!]
      : steps[rank[taxon]!]?.map(([l, h]) => {
        const own = rank[taxon] === order + 1 ? palette.own?.[id[taxon]!] : undefined;
        // A family leans towards its own colour, but still belongs to its order.
        const [L, C, H] = own ? mix(swatch, own, 0.35) : swatch;
        return [L + l, C, H + h] as const;
      });
    if (choices) {
      const turn = place[taxon]!;
      let least = Infinity;
      choices.forEach((choice, i) => {
        let price = (((i - turn) % choices.length) + choices.length) % choices.length;
        for (const [beside, length] of neighbours(taxon) ?? []) {
          const other = chosen.get(beside);
          if (other) price += length / (0.005 + Math.hypot((choice[2] - other[2]) * 0.0028, choice[0] - other[0], choice[1] - other[1]));
        }
        if (price < least) [swatch, least] = [choice, price];
      });
      chosen.set(taxon, swatch);
    }
    [light[taxon], chroma[taxon], hue[taxon]] = [swatch[0] - base.light, swatch[1] - base.chroma, swatch[2]];
  }
  // Mixed hues have no common shade to lean to.
  return { grounds: palette.own ? grounds.map((one) => ({ ...one, dusk: null })) : grounds, tints: { hue, light, chroma } };
}

function mix(a: Swatch, b: Swatch, share: number): Swatch {
  const at = ([, chroma, hue]: Swatch) => [chroma * Math.cos((hue * Math.PI) / 180), chroma * Math.sin((hue * Math.PI) / 180)] as const;
  const [[ax, ay], [bx, by]] = [at(a), at(b)];
  const [x, y] = [ax + (bx - ax) * share, ay + (by - ay) * share];
  return [a[0] + (b[0] - a[0]) * share, Math.hypot(x, y), (Math.atan2(y, x) * 180) / Math.PI];
}

/** What lies around the land. */
export interface Backdrop {
  sea: string;
  /** The steps of the water towards the coast. */
  shallows: boolean;
  /** Land outside the open group. */
  away: string;
}
export const BACKDROPS: Record<"water" | "black" | "none", Backdrop> = {
  water: { sea: lch(0.27, 0.065, 282), shallows: true, away: lch(0.305, 0.045, 288) },
  black: { sea: "rgb(9 7 13)", shallows: false, away: lch(0.2, 0.02, 295) },
  // The colour of the page, so that the land lies on it
  none: { sea: "#d8c9ef", shallows: false, away: lch(0.795, 0.06, 303) },
};
