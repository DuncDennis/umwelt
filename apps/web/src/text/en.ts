import type { Tier } from "@umwelt/game-core";

const number = (value: number, digits = 0) =>
  value.toLocaleString("en", { minimumFractionDigits: digits, maximumFractionDigits: digits });
const date = (day: string) =>
  new Date(`${day}T12:00`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

/** Every English text of the app. Names of taxa come from the data file. */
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
    tabs: { world: "World", finds: "Finds" },
    main: "Main",
    addFind: "Add a find",
    tree: "Tree of life",
    backOut: "Back out",
    /** Only shown during development. */
    testOn: "Test: unlock all regions",
    testOff: "Test: back to my own world",
  },

  world: {
    branches: "Branches",
    found: "found",
    notFound: "not found yet",
    more: (count: number) => `${number(count)} more`,
    legend: "One hexagon is one species. A species you find unlocks every group it belongs to, and nothing else. The other regions stay striped and nameless.",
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
    path: "Path to this group",
    back: (rank: string, name: string) => `Back to ${rank}: ${name}`,
  },

  add: {
    yourWorld: "Your world",
    howTo: "Your world grows from your public observations on iNaturalist. All from Central Europe count, old ones too, if their species is on the map. Your username is enough, and this device remembers it.",
    username: "Your iNaturalist username",
    open: "Open",
    reading: "Reading",
    asking: "Asking iNaturalist…",
    progress: (done: number, all: number) => `Read ${number(done)} of ${number(all)} observations.`,
    offline: "This preview cannot reach iNaturalist. In the app, your username is enough to open your world.",
    failed: "iNaturalist did not answer. Check your connection and try again.",
    unknown: (login: string) => `iNaturalist knows nobody called ${login}. Check the spelling of the name.`,
    worldOf: (login: string) => `The world of ${login}`,
    none: "No identified wild observations in Central Europe yet.",
    result: (records: number, species: number) =>
      `${number(records)} ${records === 1 ? "observation" : "observations"} in Central Europe, ${number(species)} species on the map.`,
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

  reveal: {
    label: (name: string) => `New find: ${name}`,
    new: "new",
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
    unlisted: (count: number) => `${number(count)} ${count === 1 ? "observation" : "observations"} of species that are not on the map`,
    unlistedWhy: (species: number) => `The map holds the ${number(species)} species with at least 35 confirmed records in Central Europe. Others unlock nothing.`,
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
      `Typical of ${place}: reported ${number(times, 1)} times as often here as in all of Central Europe.`,
  },

  locked: {
    species: "You have not found this species yet. One find unlocks it and all its groups.",
    group: (rank: number): string => `This ${en.ranks[rank]} is still locked. A single species from it unlocks it.`,
    recorded: (count: number, place: string) =>
      `${number(count)} of its species ${count === 1 ? "has" : "have"} been recorded ${place}.`,
  },

  group: {
    allLife: "Animals, plants and fungi are the three kingdoms in the game. Each has its own colour on the map.",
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
        ? `${number(species)} species recorded in Central Europe.`
        : `${number(species)} species from ${number(genera)} ${genera === 1 ? "genus" : "genera"} recorded in Central Europe.`,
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
    across: "Across Central Europe",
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
};

export type Texts = typeof en;
