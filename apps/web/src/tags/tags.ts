import { ROOT, lineage, type Country } from "../data/country";

/**
 * Three layers of tags. The role says how a species makes its living, and there is only one. The habitats say where to
 * look for it, one or two each. Badges are for something special, and many species have none.
 */
export const LAYERS = {
  role: ["producer", "eater", "predator", "omnivore", "recycler", "parasite", "partner"],
  habitat: ["forest", "meadow", "freshwater", "wetland", "coast", "mountains", "rock", "town"],
  badge: ["poisonous", "venomous", "pollinator", "nocturnal", "migratory", "carnivorous", "threatened", "introduced"],
} as const;
export type Layer = keyof typeof LAYERS;
export type Tag = (typeof LAYERS)[Layer][number];

export const TAGS: readonly Tag[] = [...LAYERS.role, ...LAYERS.habitat, ...LAYERS.badge];
export const layerOf = (tag: Tag): Layer => (Object.keys(LAYERS) as Layer[]).find((layer) => (LAYERS[layer] as readonly Tag[]).includes(tag))!;

/** What a tag rests on: data for the species itself, or the places where people recorded it. */
export const ITSELF = 6;
export const RECORDS = 7;

/** The file written by pipeline/tags.py. Its columns have one entry for each species, in the order of CE.json. */
export interface TagFile {
  /** What the bits of the other columns stand for, from the lowest one up. */
  tags: Tag[];
  /** The tags of a species as bits. */
  of: number[];
  /**
   * What the role rests on: ITSELF, or the rank of the group that it is typical for, from 0 for the kingdom to 5 for
   * the genus. -1 without a role.
   */
  role: number[];
  /** The same for the habitats, which can also rest on RECORDS. */
  habitat: number[];
  /** Badges that hold for whole groups: the positions of those groups. */
  typical: Partial<Record<Tag, number[]>>;
}

export interface Tags {
  /** The tags of a species, in the order of the layers. */
  of: (species: number) => readonly Tag[];
  /** What the role or the habitats of a species rest on: ITSELF, RECORDS, a group, or null if they are not known. */
  basis: (species: number, layer: "role" | "habitat") => typeof ITSELF | typeof RECORDS | { group: number } | null;
  /** The group that a badge of a species is typical for, or null if it rests on data for the species itself. */
  typical: (species: number, badge: Tag) => number | null;
  /** All species with a tag, as positions. */
  having: (tag: Tag) => readonly number[];
}

export function indexTags(country: Country, file: TagFile): Tags {
  const { firstSpecies } = country;
  // The layers and their tags stand in the same order in every card, whatever the order in the file.
  const bits = TAGS.map((tag) => ({ tag, bit: 1 << file.tags.indexOf(tag) }));
  const species = [...country.positionOf.values()].filter((taxon) => taxon >= firstSpecies);
  const having = new Map<Tag, readonly number[]>();
  return {
    of: (taxon) => bits.filter(({ bit }) => file.of[taxon - firstSpecies]! & bit).map(({ tag }) => tag),
    basis(taxon, layer) {
      const from = file[layer][taxon - firstSpecies]!;
      return from < 0 ? null : from === ITSELF || from === RECORDS ? from : { group: lineage(country, taxon).find((step) => country.file.taxa.rank[step] === from)! };
    },
    typical: (taxon, badge) => lineage(country, taxon).findLast((step) => file.typical[badge]?.includes(step)) ?? null,
    having(tag) {
      if (!having.has(tag)) {
        const { bit } = bits.find((one) => one.tag === tag)!;
        having.set(tag, species.filter((taxon) => file.of[taxon - firstSpecies]! & bit));
      }
      return having.get(tag)!;
    },
  };
}

/** The species of a list that belong to a group. */
export const within = (country: Country, species: readonly number[], group: number) =>
  group === ROOT ? species : species.filter((taxon) => lineage(country, taxon).includes(group));

/** How far the player got with a tag in a group. */
export interface Progress {
  tag: Tag;
  /** Species with the tag in the group, and how many of them are found. */
  all: number;
  known: number;
  /** Nothing with the tag was found anywhere yet, so the map cannot light it up. */
  locked: boolean;
}

export function progressOf(country: Country, tags: Tags, tag: Tag, group: number, unlocked: ReadonlySet<number>): Progress {
  const here = within(country, tags.having(tag), group);
  return { tag, all: here.length, known: here.filter((one) => unlocked.has(one)).length, locked: isLocked(tags, tag, unlocked) };
}

export const isLocked = (tags: Tags, tag: Tag, unlocked: ReadonlySet<number>) => !tags.having(tag).some((one) => unlocked.has(one));
