import type { Kingdom } from "../data/country";

const number = (value: number, digits = 0) =>
  value.toLocaleString("en", { minimumFractionDigits: digits, maximumFractionDigits: digits });
const date = (day: string) =>
  new Date(`${day}T12:00`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
const moment = (time: number) =>
  new Date(time).toLocaleString("en-GB", { dateStyle: "long", timeStyle: "short" });

/** Every English text of the app. Names of taxa come from the data file. */
export const en = {
  number,

  loading: "The land rises from the sea…",
  failed: "The species data did not load. Check your connection and reload the page.",
  switchLanguage: "Auf Deutsch umschalten",
  close: "Close",

  /** From kingdom to species. */
  ranks: ["kingdom", "phylum", "class", "order", "family", "genus", "species"],
  tiers: { common: "common", uncommon: "uncommon", rare: "rare", epic: "epic", legendary: "legendary" },
  /** One record in this many of a kingdom. */
  odds: (oneIn: string, kingdom: Kingdom) => `1 in ${oneIn} ${{ 1: "animal", 47126: "plant", 47170: "fungus" }[kingdom]} records`,
  outOf: (part: number, whole: number) => `${number(part)} of ${number(whole)}`,
  speciesOutOf: (part: number, whole: number) => `${number(part)} of ${number(whole)} species`,
  noPhoto: "No photo",
  photoFree: "Photo: no rights reserved (CC0)",
  photoReserved: (author: string) => `Photo © ${author}, all rights reserved`,
  photoCredit: (author: string, licence: string) => `Photo © ${author}, some rights reserved (${licence})`,

  game: {
    tabs: { world: "World", finds: "Finds", add: "Add finds" },
    main: "Main",
    beside: "Beside the map",
    tree: "Tree of life",
    backOut: "Back out",
  },

  world: {
    branches: "Branches",
    found: "found",
    notFound: "not found yet",
    more: (count: number) => `${number(count)} more`,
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

  rankBar: {
    label: "Level in the tree of life",
    path: "Path to this group",
    back: (rank: string, name: string) => `Back to ${rank}: ${name}`,
  },

  accounts: {
    title: "Accounts",
    button: (login: string) => (login ? `Accounts, ${login} is open` : "Accounts"),
    howTo: "Your world grows from your public observations on iNaturalist. All from Central Europe count, old ones too, once the community has confirmed the species and if it is on the map. Your username is enough.",
    username: "Your iNaturalist username",
    add: "Add an iNaturalist username",
    open: "Open",
    asking: (login: string) => `Asking iNaturalist about ${login}…`,
    progress: (login: string, done: number, all: number) => `${login}: read ${number(done)} of ${number(all)} observations.`,
    offline: "This preview cannot reach iNaturalist. In the app, your username is enough to open your world.",
    failed: (login: string) => `iNaturalist did not answer about ${login}. Check your connection and try again.`,
    unknown: (login: string) => `iNaturalist knows nobody called ${login}. Check the spelling of the name.`,
    notRead: "not read yet",
    /** The time is that of the last visit that worked, in milliseconds. */
    look: (login: string, last: number | null) =>
      `Look for new finds of ${login}${last === null ? "" : `, last done on ${moment(last)}`}`,
    /** Stands in the corner of a small button. */
    days: (count: number) => `${count}d`,
    unseen: (count: number) => `${number(count)} new ${count === 1 ? "find" : "finds"}`,
    profile: (login: string) => `Open ${login} on iNaturalist`,
    removeOne: (login: string) => `Remove ${login}`,
    reallyRemove: (login: string) => `Remove ${login} from this device? The finds stay on iNaturalist.`,
    remove: "Remove",
    keep: "Keep",
    practice: "Practice world",
    pretendFinds: "with pretend finds",
  },

  practice: {
    title: "Add practice finds",
    howTo: "Pick one or more species. They arrive like new finds from iNaturalist.",
    search: "Species",
    hint: "Name in English, German or Latin",
    noHit: "No species on the map has this name.",
    picked: "Picked",
    unpick: (name: string) => `Take ${name} off the list`,
    add: (count: number) => (count === 1 ? "Add 1 find" : `Add ${number(count)} finds`),
    startOver: "Remove all practice finds",
  },

  info: {
    title: "About Umwelt",
    hexagons: "One hexagon is one species. A species you find unlocks every group it belongs to, and nothing else. The other regions stay striped and nameless.",
    rarity: "Rarity",
    notNature: "Rarity here means how rarely people report a species on iNaturalist, not necessarily how rare it is in nature.",
    whyNot: "Showy species near towns are reported often. Small, shy or hard-to-identify ones seem rarer than they are.",
    rule: (times: number) =>
      `Each species is compared with its own kingdom: animals, plants or fungi. The fewer observations it has, the more surprising each one is. The yardstick is the average surprise of all observations in the kingdom. Species up to that are common. Each level after it is ${number(times)} times rarer than the one before.`,
    /** The odds of the average observation in each kingdom. */
    average: (animals: string, plants: string, fungi: string) =>
      `In Central Europe, the average is a species with 1 in ${animals} animal, 1 in ${plants} plant or 1 in ${fungi} fungus observations.`,
    /** What the frame of a tier is made of. */
    frames: { common: "Bronze", uncommon: "Silver", rare: "Gold", epic: "Diamond", legendary: "Cosmic" },
    /** How many times rarer than the average a tier is. The first one has no lower limit and the last one no upper limit. */
    rarer: (from: number | null, to: number | null) => {
      if (from === null) return "average or more often";
      if (to === null) return `over ${number(from)} times rarer`;
      return from === 1 ? `up to ${number(to)} times rarer` : `${number(from)} to ${number(to)} times rarer`;
    },
    species: (count: number) => `${number(count)} species`,
    formula: (bits: number) =>
      `In numbers: surprise = −log₂(share of the observations in the kingdom). The average is the entropy, and a level is ${number(bits)} bits wide.`,
    places: "The frames in your finds show the rarity in Central Europe. The card of a species adds each country and state where you observed it, worked out in the same way from the observations there.",
    rarityData: "The numbers come from the iNaturalist open dataset of 27 November 2026: observations with a freely licensed photo and a confirmed species. Species with fewer than 35 of these in Central Europe are left out. So is all life that is not an animal, plant or fungus, such as bacteria, slime moulds and brown algae.",
    sources: "Sources",
    data: "Records and photos come from the iNaturalist open dataset, November 2026.",
    /** Followed by links to game-icons.net and its licence. */
    icons: "Most icons are based on",
    redrawn: "redrawn as hexagons.",
    notAffiliated: "Umwelt is not affiliated with iNaturalist.",
  },

  reveal: {
    label: (name: string) => `New find: ${name}`,
    new: "new",
    count: (count: number) => `${number(count)} new finds`,
    others: (count: number) => `${number(count)} more species`,
    unlocked: (groups: number) =>
      groups === 0 ? "A new species for you." : `A new species for you. It unlocks ${number(groups)} ${groups === 1 ? "group" : "groups"}.`,
    again: "You had found this species before.",
    observations: (count: number) => `${number(count)} new observations.`,
    next: "Next find",
    back: "Back to the world",
  },

  finds: {
    label: "Finds",
    nothing: "Nothing found yet",
    count: (count: number) => `${number(count)} species found`,
    empty: "Every species you find shows up here, once iNaturalist has confirmed it. The account button at the top adds your username.",
    emptyPractice: "Every species you add shows up here.",
    toAdd: "Add practice finds",
    more: (left: number) => `Show more (${number(left)} left)`,
    onlyPractice: "These are practice finds. Add your iNaturalist username to see your own world.",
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
};

export type Texts = typeof en;
