import type { Rank } from "./ranks";

export interface Goal {
  id: string;
  title: string;
  hint: string;
  /** Finds count when they belong to one of these taxa. 0 stands for all life. */
  within: readonly number[];
  /** Finds in these taxa do not count. */
  except?: readonly number[];
  /** Counts different taxa of this rank. */
  rank: Rank;
  count: number;
  /** Only species that are at least uncommon in the player's state. */
  uncommon?: true;
  /** Only species that are typical of the player's state. */
  typical?: true;
}

export interface Chapter {
  id: string;
  title: string;
  intro: string;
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

const one = (id: string, taxon: number, title: string, hint: string, rank: Rank = "species"): Goal => ({
  id, title, hint, within: [taxon], rank, count: 1,
});

/** The main story. Chapters open one after the other, and any find may fill them. */
export const STORY: readonly Chapter[] = [
  {
    id: "trees",
    title: "The ones that stand still",
    intro: "You are a crumb in a meadow. Everything is dark. Start with the largest living things around you, because they do not run away.",
    goals: [
      one("birch", 83992, "Silver birch", "White bark with black, diamond-shaped cracks near the ground. Thin twigs hang down. Easy to spot in winter."),
      one("beech", 54227, "European beech", "Smooth, silver-grey bark even on old trees, and long, pointed buds. Young beeches keep dry brown leaves all winter."),
      one("conifer", 136329, "Any conifer", "Needles or scales instead of flat leaves. Larches drop theirs in winter.", "genus"),
      {
        id: "five-trees", title: "Five kinds of tree", within: TREES, rank: "genus", count: 5,
        hint: "Five different genera, such as oak, maple or willow. Go to a wood or its edge: iNaturalist treats planted street and park trees as not wild, so they do not count.",
      },
    ],
  },
  {
    id: "ground",
    title: "At your feet",
    intro: "You can make out trunks now. Look down. Most plants are smaller than your shoe.",
    goals: [
      one("daisy", 55563, "Lawn daisy", "A flat rosette of spoon-shaped leaves in short grass. It can flower in almost any month."),
      one("nettle", 51884, "Stinging nettle", "Toothed leaves in pairs, and fine stinging hairs. It likes rich soil near paths and farms."),
      one("moss", MOSSES, "Any moss", "Soft green cushions on walls, bark and stones. Mosses stay green in winter.", "genus"),
      {
        id: "herbs", title: "Five plant families", within: [VASCULAR_PLANTS], except: TREES, rank: "family", count: 5,
        hint: "Trees do not count here. Grasses, daisies, nettles and roses are four different families.",
      },
    ],
  },
  {
    id: "third-kingdom",
    title: "Neither plant nor animal",
    intro: "Some things that stand still are not plants. Fungi are closer relatives of yours than of any tree.",
    goals: [
      one("orange-lichen", 55576, "Common orange lichen", "Yellow-orange patches on bark, roofs and walls, greener in the shade. A lichen is a fungus that lives together with algae."),
      one("mushroom", 50814, "A mushroom or bracket fungus", "Brackets grow on dead wood and can be found all year.", "genus"),
      {
        id: "fungi", title: "Three fungus families", within: [FUNGI], rank: "family", count: 3,
        hint: "Lichens count as fungi. A single old tree can carry three families.",
      },
    ],
  },
  {
    id: "movers",
    title: "Something moves",
    intro: "Until now everything waited for you. The next kingdom looks back.",
    goals: [
      one("blackbird", 12716, "Common blackbird", "Males are black with an orange-yellow bill, females are brown. They turn over leaves under hedges."),
      one("snail", 47114, "A snail or slug", "Look after rain, or under wood. In winter an empty shell is a valid record too.", "genus"),
      one("spider", 47118, "A spider", "Eight legs, two body parts. Window frames and cellars work all year.", "genus"),
      one("insect", INSECTS, "An insect", "Six legs, three body parts. On mild winter days, check lit walls and tree trunks.", "genus"),
    ],
  },
  {
    id: "birds",
    title: "Feathers",
    intro: "You have ears now. Birds are easiest to find when you stop walking.",
    goals: [
      one("great-tit", 203153, "Great tit", "Black head, white cheeks, and a black stripe down a yellow belly."),
      one("mallard", 6930, "Mallard", "Both sexes have a blue patch on the wing. Males have a green head for most of the year."),
      { id: "bird-species", title: "Eight bird species", hint: "A lake in winter can give you eight in one hour.", within: [BIRDS], rank: "species", count: 8 },
      { id: "bird-orders", title: "Four bird orders", hint: "Songbirds are one order. Ducks, pigeons, gulls and woodpeckers each belong to another one.", within: [BIRDS], rank: "order", count: 4 },
    ],
  },
  {
    id: "insects",
    title: "Six legs",
    intro: "Four in five animal species recorded in Germany are insects. Here the tree has more branches than you can count.",
    goals: [
      one("ladybird", 51702, "Seven-spotted ladybird", "Three black spots on each red wing case and one across both."),
      one("bumblebee", 52775, "A bumblebee", "Round and furry. Queens fly from the first warm days of the year.", "genus"),
      one("butterfly", 47157, "A butterfly or moth", "Moths are the larger half by far. A lit wall on a mild night attracts them.", "species"),
      { id: "insect-orders", title: "Five insect orders", hint: "Beetles, flies, bees, bugs, butterflies, dragonflies and grasshoppers are seven of them.", within: [INSECTS], rank: "order", count: 5 },
    ],
  },
  {
    id: "home",
    title: "Only here",
    intro: "Common and rare depend on where you stand. Find out what makes your state different from the rest of the country.",
    goals: [
      { id: "typical", title: "A species typical of your state", hint: "It is reported at least twice as often in your state as in Germany as a whole.", within: [LIFE], rank: "species", count: 1, typical: true },
      { id: "uncommon", title: "Five species that are not common here", hint: "Uncommon or rarer in your state. Look closely at small and plain things that others walk past.", within: [LIFE], rank: "species", count: 5, uncommon: true },
      { id: "fifty", title: "Fifty species in total", hint: "Anything alive counts.", within: [LIFE], rank: "species", count: 50 },
    ],
  },
  {
    id: "far-branches",
    title: "Far branches",
    intro: "Your eye has many facets now, but most still face the same way. Turn to the branches where nobody looks.",
    goals: [
      one("mammal", 40151, "A mammal", "Tracks, droppings and molehills are valid records too.", "genus"),
      { ...one("frog-or-lizard", 20978, "An amphibian or a reptile", "Ponds in early spring, sunny walls in summer. Look, but do not pick them up.", "genus"), within: [20978, 26036] },
      { id: "many-legs", title: "More than eight legs", hint: "Woodlice, centipedes and millipedes live under almost every log. Put the log back.", within: [47187, 47735, 49556], rank: "genus", count: 1 },
      one("fern", 121943, "A fern or horsetail", "Shady walls and damp woods. Several ferns stay green in winter.", "genus"),
    ],
  },
  {
    id: "whole-eye",
    title: "The whole eye",
    intro: "This is as far as the path is marked. From here you see further than most people ever look.",
    goals: [
      { id: "hundred", title: "One hundred species", hint: "Every species counts once, however often you meet it.", within: [LIFE], rank: "species", count: 100 },
      { id: "orders", title: "Thirty orders", hint: "Width counts more than numbers. Look for relatives of nothing you have found before.", within: [LIFE], rank: "order", count: 30 },
      { id: "animal-phyla", title: "Four animal phyla", hint: "Arthropods, chordates and molluscs are three. An earthworm is a fourth.", within: [ANIMALS], rank: "phylum", count: 4 },
    ],
  },
];
