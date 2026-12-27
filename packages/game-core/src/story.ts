import type { Rank } from "./ranks";

/** The rules of a goal. Its title and hint are in the texts of the app, by id. */
export interface Goal {
  id: string;
  /** Finds count when they belong to one of these taxa. 0 stands for all life. */
  within: readonly number[];
  /** Finds in these taxa do not count. */
  except?: readonly number[];
  /** Counts different taxa of this rank. */
  rank: Rank;
  count: number;
  /** Only species that are at least uncommon in the state where they were found. */
  uncommon?: true;
  /** Only species that are typical of the state where they were found. */
  typical?: true;
}

export interface Chapter {
  id: string;
  goals: readonly Goal[];
}

const LIFE = 0;
const ANIMALS = 1;
const FUNGI = 47170;
const MOSSES = 311249;
const VASCULAR_PLANTS = 211194;
const BIRDS = 3;
const INSECTS = 47158;

/** Genera whose species in Germany are mostly trees. */
export const TREES: readonly number[] = [
  47851, 49203, 47727, 49156, 54856, 47561, 63573, 54262, 55571, 48257, 47555, 54806, 53352, 54769,
  47566, 53453, 53549, 53350, 56089, 48582, 437767, 1070219, 54500, 58736, 54495, 49664, 49187, 57280,
];

const one = (id: string, taxon: number, rank: Rank = "species"): Goal => ({ id, within: [taxon], rank, count: 1 });

/** The main story. Chapters open one after the other, and any find may fill them. */
export const STORY: readonly Chapter[] = [
  {
    id: "trees",
    goals: [
      one("birch", 83992),
      one("beech", 54227),
      one("conifer", 136329, "genus"),
      { id: "five-trees", within: TREES, rank: "genus", count: 5 },
    ],
  },
  {
    id: "ground",
    goals: [
      one("daisy", 55563),
      one("nettle", 51884),
      one("moss", MOSSES, "genus"),
      { id: "herbs", within: [VASCULAR_PLANTS], except: TREES, rank: "family", count: 5 },
    ],
  },
  {
    id: "third-kingdom",
    goals: [
      one("orange-lichen", 55576),
      one("mushroom", 50814, "genus"),
      { id: "fungi", within: [FUNGI], rank: "family", count: 3 },
    ],
  },
  {
    id: "movers",
    goals: [
      one("blackbird", 12716),
      one("snail", 47114, "genus"),
      one("spider", 47118, "genus"),
      one("insect", INSECTS, "genus"),
    ],
  },
  {
    id: "birds",
    goals: [
      one("great-tit", 203153),
      one("mallard", 6930),
      { id: "bird-species", within: [BIRDS], rank: "species", count: 8 },
      { id: "bird-orders", within: [BIRDS], rank: "order", count: 4 },
    ],
  },
  {
    id: "insects",
    goals: [
      one("ladybird", 51702),
      one("bumblebee", 52775, "genus"),
      one("butterfly", 47157),
      { id: "insect-orders", within: [INSECTS], rank: "order", count: 5 },
    ],
  },
  {
    id: "home",
    goals: [
      { id: "typical", within: [LIFE], rank: "species", count: 1, typical: true },
      { id: "uncommon", within: [LIFE], rank: "species", count: 5, uncommon: true },
      { id: "fifty", within: [LIFE], rank: "species", count: 50 },
    ],
  },
  {
    id: "far-branches",
    goals: [
      one("mammal", 40151, "genus"),
      { ...one("frog-or-lizard", 20978, "genus"), within: [20978, 26036] },
      { id: "many-legs", within: [47187, 47735, 49556], rank: "genus", count: 1 },
      one("fern", 121943, "genus"),
    ],
  },
  {
    id: "whole-eye",
    goals: [
      { id: "hundred", within: [LIFE], rank: "species", count: 100 },
      { id: "orders", within: [LIFE], rank: "order", count: 30 },
      { id: "animal-phyla", within: [ANIMALS], rank: "phylum", count: 4 },
    ],
  },
];
