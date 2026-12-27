import type { Tier } from "@umwelt/game-core";

const number = (value: number, digits = 0) =>
  value.toLocaleString("en", { minimumFractionDigits: digits, maximumFractionDigits: digits });
const dayOfYear = (day: string) =>
  new Date(`2028-${day}T12:00`).toLocaleDateString("en-GB", { day: "numeric", month: "long" });
const date = (day: string) =>
  new Date(`${day}T12:00`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

/** Every English text of the app. Names of taxa come from the data file, and names of levels from the game rules. */
export const en = {
  number,

  loading: "The land rises from the sea…",
  loadingAtlas: "Loading the tree of life…",
  failed: "The species data did not load. Check your connection and reload the page.",
  switchLanguage: "Auf Deutsch umschalten",
  close: "Close",

  /** From kingdom to species. */
  ranks: ["kingdom", "phylum", "class", "order", "family", "genus", "species"],
  tiers: { common: "common", uncommon: "uncommon", rare: "rare", epic: "epic", legendary: "legendary" },
  /** Groups within which species are compared, by iNaturalist taxon id. 0 is for everything else. */
  groups: {
    3: "Birds", 40151: "Mammals", 26036: "Reptiles", 20978: "Amphibians", 47178: "Fishes", 47158: "Insects",
    47119: "Arachnids", 47115: "Molluscs", 47126: "Plants", 47170: "Fungi", 0: "Everything else",
  },
  oneIn: {
    3: "bird", 40151: "mammal", 26036: "reptile", 20978: "amphibian", 47178: "fish", 47158: "insect",
    47119: "arachnid", 47115: "mollusc", 47126: "plant", 47170: "fungus", 0: "other",
  },
  odds: (oneIn: string, group: string) => `1 in ${oneIn} ${group} records`,
  outOf: (part: number, whole: number) => `${number(part)} of ${number(whole)}`,
  speciesOutOf: (part: number, whole: number) => `${number(part)} of ${number(whole)} species`,
  photoFree: "Photo: no rights reserved (CC0)",
  photoReserved: (author: string) => `Photo © ${author}, all rights reserved`,
  photoCredit: (author: string, licence: string) => `Photo © ${author}, some rights reserved (${licence})`,
  openOnINaturalist: "Open on iNaturalist",

  game: {
    tabs: { world: "World", story: "Story", finds: "Finds" },
    main: "Main",
    addFind: "Add a find",
    yourState: "Your state",
    tree: "Tree of life",
    backOut: "Back out",
    /** Only shown during development. */
    testOn: "Test: unlock all regions",
    testOff: "Test: back to my own world",
    chapter: (count: number, title: string) => `Chapter ${count}: ${title}`,
    you: "You",
    /** What the German names of the levels mean, shown after the number of the level. */
    level: (level: number) =>
      `Level ${level}, ${["meadow crumb", "stalk hopper", "moss nose", "beetle buddy", "hedge ear", "butterfly heart", "pond eye", "forest being", "species oracle", "world eye"][level]}`,
    xpOf: (xp: number, next: number) => `${number(xp)} of ${number(next)} XP`,
    xp: (xp: number) => `${number(xp)} XP`,
  },

  world: {
    branches: "Branches",
    found: "found",
    notFound: "not found yet",
    more: (count: number) => `${number(count)} more`,
    legend: "One hexagon is one species. A species you find unlocks every group it belongs to, and nothing else. The other regions stay dark and nameless.",
    locked: "locked",
    unlocked: "unlocked",
    lockedRegion: "Locked region",
    unknownSpecies: "Unknown species",
    oneSpecies: "one species unlocks it",
    lockedCount: (count: number) => `${number(count)} locked ${count === 1 ? "region" : "regions"}`,
    unknownCount: (count: number) => `${number(count)} unknown species`,
    oneSpeciesEach: "One species unlocks each",
    tapAgain: "Tap again to open",
  },

  levelBar: {
    label: "Level in the tree of life",
    back: (rank: string, name: string) => `Back to ${rank}: ${name}`,
  },

  storyPage: {
    label: "Story",
    done: "done",
    goalDone: "Done",
    stillDark: "Still dark",
    end: "The marked path ends here. The rest of the world is yours to light.",
    anyFind: "Any find counts, planned or not. A blackbird on the way to your first birch waits for its chapter.",
    mostReported: (place: string) => `Most reported ${place}`,
    tapForPhoto: "Tap one for its photo.",
  },

  add: {
    yourWorld: "Your world",
    howTo: "Your world grows from your public observations on iNaturalist. All of them count, old ones too. Your username is enough, and this device remembers it.",
    username: "Your iNaturalist username",
    open: "Open",
    reading: "Reading",
    asking: "Asking iNaturalist…",
    progress: (done: number, all: number) => `Read ${number(done)} of ${number(all)} observations.`,
    offline: "This preview cannot reach iNaturalist. In the app, your username is enough to open your world.",
    failed: "iNaturalist did not answer. Check your connection and try again.",
    unknown: (login: string) => `iNaturalist knows nobody called ${login}. Check the spelling of the name.`,
    worldOf: (login: string) => `The world of ${login}`,
    none: "No identified wild observations in Germany yet.",
    result: (records: number, species: number) =>
      `${number(records)} ${records === 1 ? "observation" : "observations"} in Germany, ${number(species)} species.`,
    next: "Photograph something alive with the iNaturalist app. It shows up here once it is uploaded.",
    look: "Look for new finds",
    leave: "Use another username",
    practice: "Practice",
    walkText: (count: number, place: string) =>
      `Try the game from your sofa. A walk draws ${count} species, each as likely as people report it ${place}.`,
    walk: "Take a practice walk",
    pretend: "Or pretend that you found",
    pretendHint: "Name in English, German or Latin",
  },

  seasons: {
    label: "This season",
    all: "All seasons",
    until: (day: string) => `Open until ${date(day)}.`,
    /** Days of the year, as in 12-01. */
    window: (from: string, to: string) => (to === "02-29" ? `${dayOfYear(from)} to the end of February` : `${dayOfYear(from)} to ${dayOfYear(to)}`),
    rule: "The day of the observation counts. The challenge comes back every year, and past years count too.",
    won: (count: number) => `${number(count)}× done`,
    wonIn: (years: string[]) => `Done in ${years.join(", ")}.`,
    /** By season id. */
    texts: {
      "winter-birds": { title: "Ten winter birds", hint: "Bare trees hide nothing. Start at a feeder or a lake, where birds from the north spend the winter." },
      "early-bloomers": { title: "Five early bloomers", hint: "Wood anemones, violets, primroses and lungworts flower before the trees above them close their leaves. Five different genera count." },
      "summer-butterflies": { title: "Six summer butterflies", hint: "Look at flowers on warm, still days. Moths do not count here." },
      "autumn-mushrooms": { title: "Five autumn mushrooms", hint: "Five different genera, a few days after rain. Photograph the underside too, and leave the mushroom where it grows." },
    },
  },

  reveal: {
    label: (name: string) => `New find: ${name}`,
    new: "new",
    unlisted: "This species is not on our list for Germany, so it has no hexagon. It still unlocks its groups.",
    branches: (count: number) => `${count} new ${count === 1 ? "branch" : "branches"}`,
    rarity: "Rarity",
    again: "Seen again",
    goals: (count: number): string => (count === 1 ? "Story goal" : "Story goals"),
    chapters: (count: number): string => (count === 1 ? "Chapter done" : "Chapters done"),
    season: "Season challenge",
    waiting: "XP follows once the iNaturalist community confirms it.",
    goalReached: "Goal reached:",
    next: (count: number) => `Next find, ${count} more`,
    back: "Back to the world",
  },

  finds: {
    label: "Finds",
    nothing: "Nothing found yet",
    count: (count: number) => `${number(count)} species found`,
    empty: "Every living thing you identify shows up here.",
    waiting: (count: number) => `${number(count)} ${count === 1 ? "record waits" : "records wait"} for confirmation on iNaturalist.`,
    more: "Show more",
    unlisted: (count: number) => `${number(count)} ${count === 1 ? "observation" : "observations"} of species without a hexagon`,
    unlistedWhy: "These species are not on our list for Germany. They unlock their groups but are missing from the number of species.",
    groupsOnly: (count: number) => `${number(count)} ${count === 1 ? "observation" : "observations"} without a species`,
    groupsOnlyWhy: "On iNaturalist only the group is identified so far. Nothing is unlocked before a species is identified.",
    onlyPractice: "These are practice finds. Enter your iNaturalist username to see your own world.",
    startOver: "Remove practice finds",
    atlas: "Open the full atlas, without locks",
    about: "Rarity says how often people report a species on iNaturalist compared with its own group, not how many exist. Records and photos come from the iNaturalist open dataset, November 2026.",
    /** Followed by links to game-icons.net and its licence. */
    icons: "Most icons are based on",
    redrawn: "redrawn as hexagons.",
    notAffiliated: "Umwelt is not affiliated with iNaturalist.",
  },

  card: {
    pictures: "Photos",
    previous: "Previous photo",
    next: "Next photo",
    /** The photo that iNaturalist shows first for a species. */
    defaultPhoto: "Species photo on iNaturalist",
    speciesPage: "Species page on iNaturalist",
    observations: (count: number) => (count === 1 ? "Your observation" : `Your ${number(count)} observations`),
    on: date,
    noDate: "Date hidden",
    noPlace: "Place hidden",
    rough: (place: string) => `${place} (rough place)`,
    unconfirmed: "not confirmed yet",
    showAll: (count: number) => `Show all ${number(count)}`,
    notYet: "You have not found it yet.",
    found: (count: number, first: string | null) => {
      const often = count === 1 ? "once" : `${number(count)} times`;
      return first === null ? `Found ${often}.` : `Found ${often}, first on ${date(first)}.`;
    },
    practiceOnly: "Practice only.",
    branch: "Its branch",
    neverRecorded: "never recorded",
    typical: (place: string, times: number) =>
      `Typical of ${place}: reported ${number(times, 1)} times as often here as in the whole country.`,
  },

  locked: {
    species: "You have not found this species yet. One find unlocks it and all its groups.",
    group: (rank: number): string => `This ${en.ranks[rank]} is still locked. A single species from it unlocks it.`,
    recorded: (count: number, place: string) =>
      `${number(count)} of its species ${count === 1 ? "has" : "have"} been recorded ${place}.`,
    nobody: (place: string) => `Nobody has a confirmed record of it ${place} yet.`,
  },

  group: {
    allLife: "Animals, plants and fungi are the three kingdoms in the game. Each continent is one of them.",
    more: "More",
    adapted: "Shortened from",
    translated: "Translated and shortened from",
    article: "this Wikipedia article",
    noText: (rank: number) => `There is no text on this ${en.ranks[rank]} yet.`,
    /** Leads to the text on a larger group. */
    instead: (rank: number, name: string): string => `It belongs to the ${en.ranks[rank]} ${name}:`,
    failed: "The text could not be loaded. Check your connection.",
    reported: (species: number, genera: number) =>
      genera === 0
        ? `${number(species)} species recorded in Germany.`
        : `${number(species)} species from ${number(genera)} ${genera === 1 ? "genus" : "genera"} recorded in Germany.`,
    found: (count: number): string => (count === 0 ? "You have not found a species of it yet." : `You have found ${number(count)} of them.`),
    branch: "Its branch",
    page: "Page of the group on iNaturalist",
    /** One per rank above the species. */
    what: [
      { title: "What is a kingdom?", text: "Kingdoms are the largest groups of life in the game. All animals form one, all plants another and all fungi a third." },
      { title: "What is a phylum?", text: "A phylum brings together classes that share the same basic body plan. Arthropods, molluscs and chordates are phyla of the animals. For plants and fungi, a phylum is also called a division." },
      { title: "What is a class?", text: "Classes are the large groups within a phylum. Birds, mammals and insects are one class each." },
      { title: "What is an order?", text: "An order brings together related families. Beetles, owls and spiders are one order each. How large an order is differs widely: some have a single species, others hundreds of thousands." },
      { title: "What is a family?", text: "A family brings together closely related genera. With some practice you can recognise many families at first sight, such as ladybirds or tits. Scientific family names end in -idae for animals and in -aceae for plants and fungi." },
      { title: "What is a genus?", text: "A genus brings together the species that are most closely related. It gives them the first part of their scientific name: the great tit is called Parus major and belongs to the genus Parus." },
    ],
  },

  atlas: {
    region: "Region",
    back: "Back",
    backTo: (name: string) => `Back to ${name}`,
    species: (count: number) => `${number(count)} species`,
    speciesOf: (count: number, tier: Tier): string => `${number(count)} ${en.tiers[tier]} species`,
    nothing: (place: string) => `Nothing on this branch has confirmed records ${place}.`,
    more: (count: number) => `${number(count)} more`,
    list: "List",
    branches: "Branches",
    allSpecies: "All species",
    order: "Order",
    commonFirst: "Most common first",
    rarestFirst: "Rarest first",
    showMore: (left: number) => `Show more (${number(left)} left)`,
    oneRarity: "Show one rarity",
    search: "Search",
    searchHint: "Find a species or group",
    noHits: "Nothing with that name has records here.",
    records: (oneIn: string, group: string, records: number) =>
      `About 1 in ${oneIn} ${group} records, from ${number(records)} ${records === 1 ? "record" : "records"}.`,
    noRecords: (place: string) => `No confirmed records ${place} yet.`,
    noRecordsShort: "no records",
    across: "Across Germany",
    placeInTree: "Place in the tree",
    method: "What common and rare mean here",
    methodTiers: "A tier says how often a species turns up among the records of its own group, such as birds or plants, in the chosen region. Common species make up about 80% of the group's records, uncommon ones the next 15%, rare ones 4%, epic ones 0.9% and legendary ones the last 0.1%.",
    methodMeaning: "This measures how often people report a species, not how many there are. Showy species are reported more, small and nocturnal ones less. A legendary species can also be a lost migrant, an escaped pet or a mistaken identification.",
    /** Followed by a link to the dataset. */
    basedOn: "Based on research-grade records with a freely licensed photo from the",
    dataset: "iNaturalist open dataset",
    asOf: "as of November 2026. Umwelt is not affiliated with iNaturalist.",
    /** Followed by links to game-icons.net and its licence. */
    icons: "Most icons are by Lorc, Delapouite and contributors of",
    under: "under",
  },

  /** By chapter id. */
  chapters: {
    "trees": {
      title: "The ones that stand still",
      intro: "You are a crumb in a meadow. Everything is dark. Start with the largest living things around you, because they do not run away.",
    },
    "ground": {
      title: "At your feet",
      intro: "You can make out trunks now. Look down. Most plants are smaller than your shoe.",
    },
    "third-kingdom": {
      title: "Neither plant nor animal",
      intro: "Some things that stand still are not plants. Fungi are closer relatives of yours than of any tree.",
    },
    "movers": {
      title: "Something moves",
      intro: "Until now everything waited for you. The next kingdom looks back.",
    },
    "birds": {
      title: "Feathers",
      intro: "You have ears now. Birds are easiest to find when you stop walking.",
    },
    "insects": {
      title: "Six legs",
      intro: "Four in five animal species recorded in Germany are insects. Here the tree has more branches than you can count.",
    },
    "home": {
      title: "Only here",
      intro: "Common and rare depend on where you stand. Find out what makes your state different from the rest of the country.",
    },
    "far-branches": {
      title: "Far branches",
      intro: "You know many branches now, but most of them grow close together. Turn to the branches where nobody looks.",
    },
    "whole-eye": {
      title: "The whole world",
      intro: "This is as far as the path is marked. From here you see further than most people ever look.",
    },
  },

  /** By goal id. */
  goals: {
    "birch": { title: "Silver birch", hint: "White bark with black, diamond-shaped cracks near the ground. Thin twigs hang down. Easy to spot in winter." },
    "beech": { title: "European beech", hint: "Smooth, silver-grey bark even on old trees, and long, pointed buds. Young beeches keep dry brown leaves all winter." },
    "conifer": { title: "Any conifer", hint: "Needles or scales instead of flat leaves. Larches drop theirs in winter." },
    "five-trees": { title: "Five kinds of tree", hint: "Five different genera, such as oak, maple or willow. Go to a wood or its edge: iNaturalist treats planted street and park trees as not wild, so they do not count." },
    "daisy": { title: "Lawn daisy", hint: "A flat rosette of spoon-shaped leaves in short grass. It can flower in almost any month." },
    "nettle": { title: "Stinging nettle", hint: "Toothed leaves in pairs, and fine stinging hairs. It likes rich soil near paths and farms." },
    "moss": { title: "Any moss", hint: "Soft green cushions on walls, bark and stones. Mosses stay green in winter." },
    "herbs": { title: "Five plant families", hint: "Trees do not count here. Grasses, daisies, nettles and roses are four different families." },
    "orange-lichen": { title: "Common orange lichen", hint: "Yellow-orange patches on bark, roofs and walls, greener in the shade. A lichen is a fungus that lives together with algae." },
    "mushroom": { title: "A mushroom or bracket fungus", hint: "Brackets grow on dead wood and can be found all year." },
    "fungi": { title: "Three fungus families", hint: "Lichens count as fungi. A single old tree can carry three families." },
    "blackbird": { title: "Common blackbird", hint: "Males are black with an orange-yellow bill, females are brown. They turn over leaves under hedges." },
    "snail": { title: "A snail or slug", hint: "Look after rain, or under wood. In winter an empty shell is a valid record too." },
    "spider": { title: "A spider", hint: "Eight legs, two body parts. Window frames and cellars work all year." },
    "insect": { title: "An insect", hint: "Six legs, three body parts. On mild winter days, check lit walls and tree trunks." },
    "great-tit": { title: "Great tit", hint: "Black head, white cheeks, and a black stripe down a yellow belly." },
    "mallard": { title: "Mallard", hint: "Both sexes have a blue patch on the wing. Males have a green head for most of the year." },
    "bird-species": { title: "Eight bird species", hint: "A lake in winter can give you eight in one hour." },
    "bird-orders": { title: "Four bird orders", hint: "Songbirds are one order. Ducks, pigeons, gulls and woodpeckers each belong to another one." },
    "ladybird": { title: "Seven-spotted ladybird", hint: "Three black spots on each red wing case and one across both." },
    "bumblebee": { title: "A bumblebee", hint: "Round and furry. Queens fly from the first warm days of the year." },
    "butterfly": { title: "A butterfly or moth", hint: "Moths are the larger half by far. A lit wall on a mild night attracts them." },
    "insect-orders": { title: "Five insect orders", hint: "Beetles, flies, bees, bugs, butterflies, dragonflies and grasshoppers are seven of them." },
    "typical": { title: "A species typical of its state", hint: "It is reported at least twice as often in the state where you find it as in Germany as a whole." },
    "uncommon": { title: "Five species that are not common", hint: "Uncommon or rarer in the state where you find them. Look closely at small and plain things that others walk past." },
    "fifty": { title: "Fifty species in total", hint: "Anything alive counts." },
    "mammal": { title: "A mammal", hint: "Tracks, droppings and molehills are valid records too." },
    "frog-or-lizard": { title: "An amphibian or a reptile", hint: "Ponds in early spring, sunny walls in summer. Look, but do not pick them up." },
    "many-legs": { title: "More than eight legs", hint: "Woodlice, centipedes and millipedes live under almost every log. Put the log back." },
    "fern": { title: "A fern or horsetail", hint: "Shady walls and damp woods. Several ferns stay green in winter." },
    "hundred": { title: "One hundred species", hint: "Every species counts once, however often you meet it." },
    "orders": { title: "Thirty orders", hint: "Width counts more than numbers. Look for relatives of nothing you have found before." },
    "animal-phyla": { title: "Four animal phyla", hint: "Arthropods, chordates and molluscs are three. An earthworm is a fourth." },
  },
};

export type Texts = typeof en;
