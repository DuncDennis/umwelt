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
  /** Only species that are at least uncommon in the region where they were found. */
  uncommon?: true;
  /** Only species that are typical of the region where they were found. */
  typical?: true;
}

export interface Level {
  id: string;
  goals: readonly Goal[];
}

/** So many goals of a level are enough, so that no single one can hold a player up. */
export const ENOUGH = 3;

/** What a player is called after each level, starting with none. German in every language. */
export const TITLES: readonly string[] = [
  "Wiesenkrümel", "Halmhüpfer", "Moosnase", "Heckenohr", "Pilzflüsterer", "Asselkumpel",
  "Falterherz", "Tümpelauge", "Waldwesen", "Artenorakel", "Weltenauge",
];

const LIFE = 0;
const ANIMALS = 1;
const CHORDATES = 2;
const BIRDS = 3;
const MAMMALS = 40151;
const INSECTS = 47158;
const FUNGI = 47170;
const FLOWERING_PLANTS = [47124, 47163];

const CONIFERS: readonly number[] = [47561, 63573, 54262, 55571, 48257, 47555];
const BROADLEAVES: readonly number[] = [
  47851, 49203, 47727, 49156, 54856, 54806, 53352, 54769, 47566, 53453, 53549, 53350, 56089, 48582, 437767,
  1070219, 54500, 58736, 54495, 49187, 57280,
];
/** Genera whose species in Central Europe are mostly trees. */
export const TREES: readonly number[] = [...CONIFERS, ...BROADLEAVES];
/** Hazel, hawthorn, elder, cherry and blackthorn, dogwood, spindle, rose, viburnum, privet, barberry, buckthorns, honeysuckle, holly, ivy. */
const SHRUBS: readonly number[] = [
  53373, 51148, 52689, 47351, 47193, 47538, 53438, 54774, 69819, 58728, 53424, 54812, 51874, 53854, 55883,
];

/** Ducks, grebes, cormorants, rails, gulls and waders, herons, kingfishers. */
const WATER_BIRDS: readonly number[] = [6888, 67563, 71268, 4, 67561, 67566, 2314];
/** Alder, reed, reedmace, iris, marsh marigold, water lilies, loosestrife, meadowsweet, butterbur, flowering rush,
 * arrowhead, mint, gipsywort, hemp agrimony, duckweed, frogbit, bur-reed, water violet, bogbean, water soldier, pondweed. */
const WATERSIDE_PLANTS: readonly number[] = [
  53352, 64276, 48686, 47780, 49869, 51122, 57849, 58937, 62021, 55779, 60464, 48071, 54570, 60208, 52935, 54519,
  81601, 61117, 143763, 72235, 60468, 59110,
];

/** All families of bees that live here. */
const BEES: readonly number[] = [47221, 57668, 52777, 49707, 127740, 154651];
/** Gall wasps, gall midges, gall mites, rust fungi, powdery mildews, tar spots. */
const PLANT_PARASITES: readonly number[] = [55594, 55699, 55584, 69968, 55525, 130943];

/** Species that people brought to Central Europe after 1492 and that now live wild in it. */
export const NEWCOMERS: readonly number[] = [
  // Harlequin ladybird, western conifer seed bug, marmorated stink bug, box tree moth, horse-chestnut leaf miner
  48484, 67771, 81923, 325295, 126088,
  // Grass-carrying wasp, mud dauber, Asian hornet, sycamore lace bug
  203340, 347823, 119019, 333813,
  // Egyptian goose, Canada goose, mandarin duck, rose-ringed parakeet
  72486, 7089, 7106, 18911,
  // Coypu, muskrat, raccoon, raccoon dog
  43997, 45763, 41663, 855311,
  // Signal crayfish, spiny-cheek crayfish, pond slider, round goby, zebra mussel
  53708, 776128, 39782, 106743, 116340,
  // Himalayan and small balsam, goldenrods, black locust, Japanese knotweed, giant hogweed, tree of heaven
  47892, 51736, 67808, 83073, 56088, 914922, 130228, 57278,
  // Annual and Canadian fleabane, gallant soldiers, butterfly bush, lupin, cherry laurel, black cherry, Oregon grape
  76897, 76907, 56170, 48178, 75916, 59549, 61432, 54834, 126887,
  // Snowberry, Japanese rose, red oak, box elder, pineapple weed, narrow-leaved ragwort, pokeweed, Persian speedwell
  48523, 83653, 49005, 47726, 52992, 55607, 48599, 55666,
  // Staghorn sumac, Virginia creepers, Jerusalem artichoke, devil's beggarticks, common ragweed, heath star moss, devil's fingers
  167829, 50278, 181927, 122970, 51712, 53587, 130289, 51135,
];

/**
 * The ten levels, one after the other. Any find may fill them, also before its level opens. The counts are set by
 * how far real observers get, see docs/design.md. The first five levels can be done in every month.
 */
export const LEVELS: readonly Level[] = [
  {
    id: "trees",
    goals: [
      { id: "broadleaf", within: BROADLEAVES, rank: "genus", count: 1 },
      { id: "conifer", within: CONIFERS, rank: "genus", count: 1 },
      { id: "shrubs", within: SHRUBS, rank: "genus", count: 1 },
      { id: "woody-kinds", within: [...TREES, ...SHRUBS], rank: "genus", count: 3 },
    ],
  },
  {
    id: "ground",
    goals: [
      { id: "composites", within: [47604], rank: "species", count: 2 },
      { id: "mints", within: [48623], rank: "species", count: 1 },
      { id: "spore-plants", within: [311249, 64615, 121943], rank: "genus", count: 1 },
      { id: "plant-families", within: FLOWERING_PLANTS, except: TREES, rank: "family", count: 4 },
    ],
  },
  {
    id: "birds",
    goals: [
      { id: "songbirds", within: [7251], rank: "family", count: 2 },
      { id: "swimmers", within: WATER_BIRDS, rank: "species", count: 1 },
      { id: "bird-orders", within: [BIRDS], rank: "order", count: 3 },
      { id: "bird-species", within: [BIRDS], rank: "species", count: 5 },
    ],
  },
  {
    id: "fungi",
    goals: [
      { id: "lichens", within: [54743], rank: "species", count: 1 },
      { id: "brackets", within: [47380, 57519], rank: "species", count: 1 },
      { id: "mushrooms", within: [47167, 48427, 48341], rank: "genus", count: 1 },
      { id: "fungus-families", within: [FUNGI], rank: "family", count: 3 },
    ],
  },
  {
    id: "under-wood",
    goals: [
      { id: "spiders", within: [47118], rank: "species", count: 2 },
      { id: "snails", within: [47114], rank: "species", count: 1 },
      { id: "many-legs", within: [48147, 47735, 49556], rank: "species", count: 1 },
      { id: "spineless", within: [ANIMALS], except: [CHORDATES, INSECTS], rank: "class", count: 3 },
    ],
  },
  {
    id: "insects",
    goals: [
      { id: "beetles", within: [47208], rank: "family", count: 4 },
      { id: "moths", within: [47157], rank: "species", count: 12 },
      { id: "wasps", within: [47201], rank: "species", count: 6 },
      { id: "insect-orders", within: [INSECTS], rank: "order", count: 7 },
    ],
  },
  {
    id: "water",
    goals: [
      { id: "dragonflies", within: [47792], rank: "species", count: 2 },
      { id: "amphibians", within: [20978], rank: "species", count: 1 },
      { id: "waterside", within: WATERSIDE_PLANTS, rank: "genus", count: 3 },
      { id: "water-birds", within: WATER_BIRDS, rank: "species", count: 5 },
    ],
  },
  {
    id: "webs",
    goals: [
      { id: "bees", within: BEES, rank: "species", count: 3 },
      { id: "hoverflies", within: [49995], rank: "species", count: 3 },
      { id: "plant-parasites", within: PLANT_PARASITES, rank: "species", count: 2 },
      { id: "ladybirds", within: [48486], rank: "species", count: 2 },
    ],
  },
  {
    id: "home",
    goals: [
      { id: "newcomers", within: NEWCOMERS, rank: "species", count: 7 },
      { id: "typical", within: [LIFE], rank: "species", count: 25, typical: true },
      { id: "uncommon", within: [LIFE], rank: "species", count: 50, uncommon: true },
      { id: "mammals", within: [MAMMALS], rank: "species", count: 4 },
    ],
  },
  {
    id: "whole-world",
    goals: [
      { id: "species", within: [LIFE], rank: "species", count: 300 },
      { id: "families", within: [LIFE], rank: "family", count: 140 },
      { id: "orders", within: [LIFE], rank: "order", count: 65 },
      { id: "classes", within: [LIFE], rank: "class", count: 16 },
    ],
  },
];
