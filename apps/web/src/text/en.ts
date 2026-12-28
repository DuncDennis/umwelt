import type { Tier } from "@umwelt/game-core";

const number = (value: number, digits = 0) =>
  value.toLocaleString("en", { minimumFractionDigits: digits, maximumFractionDigits: digits });
const dayOfYear = (day: string) =>
  new Date(`2028-${day}T12:00`).toLocaleDateString("en-GB", { day: "numeric", month: "long" });
const date = (day: string) =>
  new Date(`${day}T12:00`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

/** Every English text of the app. Names of taxa come from the data file, and titles of players from the game rules. */
export const en = {
  number,

  loading: "The land rises from the sea…",
  loadingAtlas: "Loading the tree of life…",
  failed: "The species data did not load. Check your connection and reload the page.",
  switchLanguage: "Auf Deutsch umschalten",
  close: "Close",
  germany: "Germany",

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
    tabs: { world: "World", levels: "Levels", finds: "Finds" },
    main: "Main",
    addFind: "Add a find",
    tree: "Tree of life",
    backOut: "Back out",
    /** Only shown during development. */
    testOn: "Test: unlock all regions",
    testOff: "Test: back to my own world",
    next: (level: number, title: string) => `To level ${level}: ${title}`,
    you: "You",
    /** What the German titles mean, shown after the number of the level. */
    level: (level: number) =>
      `Level ${level}, ${["meadow crumb", "stalk hopper", "moss nose", "hedge ear", "fungus whisperer", "woodlouse buddy", "butterfly heart", "pond eye", "forest being", "species oracle", "world eye"][level]}`,
    goalsOf: (done: number, needed: number) => `${number(done)} of ${number(needed)} goals`,
    allLevels: "All levels done",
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

  nearby: {
    only: (km: number) => `Only species within ${km} km of you`,
    aroundYou: (km: number) => `Species within ${km} km of you`,
    around: (km: number, town: string) => `Species within ${km} km of ${town}`,
    asking: "One moment…",
    failed: "That did not work. Check your connection and try again.",
    choose: "Choose a town",
    why: {
      chosen: "The map then shows only the species that were recorded around this town, and your own finds. Suggestions for goals follow the town too.",
      refused: "Your device does not tell where you are. Choose the closest town instead.",
      far: "You seem to be outside the map. Choose a town in Central Europe.",
    },
    town: "Town",
    pick: "Pick one",
    show: "Show",
    useDevice: "Use the place of my device",
    about: (km: number) =>
      `A species shows when someone has a confirmed observation of it with an open photo licence within about ${km} km. The limit is off by up to 16 km. Your location stays on this device and is not saved.`,
  },

  levelBar: {
    label: "Level in the tree of life",
    back: (rank: string, name: string) => `Back to ${rank}: ${name}`,
  },

  levelsPage: {
    label: "Levels",
    done: "done",
    goalDone: "Done",
    stillDark: "Still dark",
    end: "The marked path ends here. The rest of the world is yours to light.",
    enough: (needed: number, all: number, title: string) => `Any ${number(needed)} of these ${number(all)} goals are enough to become a ${title}.`,
    anyFind: "Any find counts, planned or not. A blackbird on the way to your first beech waits for its level.",
    mostReported: (place: string) => `Most reported ${place}`,
    tapForPhoto: "Tap one for its photo.",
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
    branches: (count: number) => `${count} new ${count === 1 ? "branch" : "branches"}`,
    rarity: "Rarity",
    again: "Seen again",
    goals: (count: number): string => (count === 1 ? "Goal" : "Goals"),
    levels: (count: number): string => (count === 1 ? "Level done" : "Levels done"),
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
    unlisted: (count: number) => `${number(count)} ${count === 1 ? "observation" : "observations"} of species that are not on the map`,
    unlistedWhy: (species: number) => `The map holds the ${number(species)} species with at least 35 confirmed records in Central Europe. Others unlock nothing and give no XP.`,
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

  /** By level id. `when` is about the season, and empty when any will do. `learned` shows once the level is done. */
  levels: {
    "trees": {
      title: "The ones that stand still",
      intro: "You are a crumb in a meadow. Everything is dark. Start with the largest living things around you, because they do not run away.",
      when: "",
      learned: "Trees are not one branch of the tree of life. An oak is a closer relative of the strawberry than of the spruce. Growing tall is a way of life, and plants have come up with it many times.",
    },
    "ground": {
      title: "At your feet",
      intro: "Look down. Most plants are smaller than your shoe, and you can tell many of their families apart before you know a single name.",
      when: "",
      learned: "A family shares a blueprint. A daisy is not one flower but a basket full of tiny ones, and most plants of the mint family have a square stem and flowers with a lip. Mosses and ferns do without flowers and spread by spores.",
    },
    "birds": {
      title: "Feathers",
      intro: "You have ears now. Birds are easiest to find when you stop walking. On iNaturalist, a recording of a song is as good as a photo.",
      when: "",
      learned: "An order is an old branch. More than half of all bird species in the world sit on a single one, the perching birds. Ducks, woodpeckers and birds of prey sit on others. And all birds together are a branch of the dinosaurs.",
    },
    "fungi": {
      title: "Neither plant nor animal",
      intro: "Some things that stand still are not plants. Fungi cannot live on light. They feed on others, as you do, and are closer relatives of yours than of any tree.",
      when: "",
      learned: "A mushroom is only the fruit. The fungus itself is a web of fine threads in the soil or in wood. A lichen is a partnership: a fungus gives shelter, and the algae or cyanobacteria inside it make sugar from light.",
    },
    "under-wood": {
      title: "Under the log",
      intro: "Lift a log or a stone, look, and put it back the way it was. Many of the animals below have no backbone and are not insects either.",
      when: "",
      learned: "Count the legs. Insects have six, spiders eight, woodlice fourteen, and centipedes and millipedes many more. Snails glide on a single foot. Woodlice are crustaceans, relatives of crabs, and that is why they need damp air to breathe.",
    },
    "insects": {
      title: "Six legs",
      intro: "Four in five animal species on your map are insects. Here the tree has more branches than you can count.",
      when: "Best from April to October. In winter, look on tree trunks and lit walls, or continue in spring.",
      learned: "Beetles, butterflies, bees and flies live two lives: the larva eats and grows, and a pupa rebuilds it into something else. Grasshoppers and bugs have no pupa. Their young look a little more like the adults after every moult.",
    },
    "water": {
      title: "At the water's edge",
      intro: "Until now you followed the branches. This time stay in one place and see who meets there. Any pond, lake or slow river will do.",
      when: "Water birds are there all year. Frogs come to the ponds from March, and dragonflies fly from May to September.",
      learned: "Neighbours need not be relatives. A duck, a dragonfly and a reed are far apart in the tree of life, but all of them depend on the same water. Frogs and dragonflies even change worlds: they grow up in the water and leave it as adults.",
    },
    "webs": {
      title: "Who lives on whom",
      intro: "No species lives alone. Look for those that feed, rob, hunt or fool each other.",
      when: "Best from April to September, on flowers and on the underside of leaves.",
      learned: "You have met four ways to live with others. Bees carry pollen and are paid in food, so both sides win. Galls and rusts take and give nothing back. Many ladybirds hunt aphids. Hoverflies cannot sting, but many wear the stripes of those that can.",
    },
    "home": {
      title: "Old residents and newcomers",
      intro: "Common and rare depend on where you stand, and who lives here changes. Some species have been here since the ice age. Others came with ships, gardens and fur farms.",
      when: "",
      learned: "People have moved species between continents since 1492 as never before. The ones that settled are called neobiota. Most cause little trouble, but a few push others aside. And a species that everyone knows in one region can be a rarity in the next.",
    },
    "whole-world": {
      title: "The whole world",
      intro: "This is as far as the path is marked. Width counts as much as numbers now, so look for relatives of nothing you have found before.",
      when: "",
      learned: "You have seen more branches than most people ever will. Scientists have named about two million species, and most of the others are still waiting for their first name. The rest of the map is yours to light.",
    },
  },

  /** By goal id. */
  goals: {
    "broadleaf": { title: "A broadleaf tree", hint: "Beech has smooth grey bark, birch a white one, and oak drops acorns. Go to a wood or its edge: iNaturalist treats planted street and park trees as not wild, so they do not count." },
    "conifer": { title: "A conifer", hint: "Spruce needles are pointed and sit on small pegs. Pine needles grow in bundles, and fir needles are flat and blunt. Larches drop theirs in winter." },
    "shrubs": { title: "A shrub or climber", hint: "Ivy stays green all winter, hazel hangs out its catkins early in the year, and elder has bark full of small bumps." },
    "woody-kinds": { title: "Three kinds of woody plant", hint: "Three different genera, trees or shrubs. Oak and beech are two genera, but two species of oak are only one." },
    "composites": { title: "Two from the daisy family", hint: "Daisy, dandelion, yarrow and thistles all belong to it. Look for a head made of many tiny flowers." },
    "mints": { title: "One from the mint family", hint: "Feel the stem: it is usually square. Dead-nettles and ground ivy grow by almost every path, and red dead-nettle often flowers in mild winters." },
    "spore-plants": { title: "A moss or a fern", hint: "Neither has flowers. Look on shady walls, on bark and on the forest floor. Most mosses stay green in winter." },
    "plant-families": { title: "Four families of flowering plants", hint: "Trees do not count here. Grasses, buttercups, clovers and nettles are four different families." },
    "songbirds": { title: "Songbirds from two families", hint: "Tits, thrushes, finches and crows are four families. A blackbird and a robin are enough." },
    "swimmers": { title: "A bird by the water", hint: "A mallard on the nearest pond counts, and so do swans, coots, gulls and herons." },
    "bird-orders": { title: "Three orders of birds", hint: "Songbirds are one order. Ducks, pigeons, woodpeckers and birds of prey each belong to another one." },
    "bird-species": { title: "Five species of bird", hint: "A lake in winter can give you five in ten minutes." },
    "lichens": { title: "A lichen", hint: "Yellow-orange patches on bark and roofs are often the common orange lichen. Lichens can be found all year." },
    "brackets": { title: "A bracket fungus", hint: "Tough shelves on dead wood that last through the winter. The turkey tail has coloured rings." },
    "mushrooms": { title: "A mushroom with a cap", hint: "Best a few days after rain in autumn. Photograph the underside too, and leave it where it grows. Never eat a mushroom because of an app." },
    "fungus-families": { title: "Three families of fungi", hint: "Lichens count as fungi. A single old tree can carry three families." },
    "spiders": { title: "Two species of spider", hint: "Eight legs and two body parts. Window frames and cellars work all year, hedges are best in late summer." },
    "snails": { title: "A snail or a slug", hint: "Look after rain, or under wood. In winter an empty shell counts too." },
    "many-legs": { title: "More than eight legs", hint: "Woodlice, centipedes and millipedes live under almost every log. Photograph them from above, and quickly." },
    "spineless": { title: "Three classes without a backbone", hint: "Insects do not count here. Arachnids, snails, woodlice, millipedes and earthworms belong to five different classes." },
    "beetles": { title: "Four families of beetles", hint: "Ladybirds, ground beetles, weevils and longhorn beetles are four families. The hard wing cases meet in a straight line down the back." },
    "moths": { title: "Twelve butterflies and moths", hint: "Species count. Moths are the larger half by far, and a lit wall on a mild night attracts them." },
    "wasps": { title: "Six bees, wasps or ants", hint: "All of them are one order, with a narrow waist in most species. Flowers in the sun are the best place, from a step away." },
    "insect-orders": { title: "Seven orders of insects", hint: "Beetles, flies, butterflies, bees, bugs, dragonflies, grasshoppers, lacewings and earwigs are nine of them." },
    "dragonflies": { title: "Two species of dragonfly", hint: "Damselflies count too. They fold their wings when they rest, most larger dragonflies hold them out." },
    "amphibians": { title: "An amphibian", hint: "Photograph it from the bank and leave it where it is. Spawn in a pond in March counts as well." },
    "waterside": { title: "Three plants of the water's edge", hint: "Three genera, such as reed, reedmace, alder, iris or loosestrife. Many can still be recognised when they are dry in winter." },
    "water-birds": { title: "Five species of water bird", hint: "Ducks, grebes, coots, gulls, herons and cormorants. Lakes that do not freeze are full of them in winter." },
    "bees": { title: "Three species of bee", hint: "Bumblebees are bees too. Queens fly from March, and willows and dead-nettles are their first meals." },
    "hoverflies": { title: "Three species of hoverfly", hint: "They look like small wasps but stand still in the air. A fly has two wings, a wasp has four, and hoverflies have much shorter antennae." },
    "plant-parasites": { title: "Two galls, rusts or mildews", hint: "Round balls on oak leaves, a mossy tuft on a wild rose, or orange dust under a leaf. Photograph the plant as well, because it is half of the answer." },
    "ladybirds": { title: "Two species of ladybird", hint: "Count the spots and look at the shield behind the head. Leaves full of aphids are their hunting grounds." },
    "newcomers": { title: "Seven newcomers", hint: "Species that came here with people after 1492, such as the Egyptian goose, the harlequin ladybird, Himalayan balsam and black locust." },
    "typical": { title: "Twenty-five species typical of their region", hint: "Each is reported at least twice as often in the region where you find it as in all of Central Europe." },
    "uncommon": { title: "Fifty species that are not common", hint: "Uncommon or rarer in the region where you find them. You do not have to go far: look closely at small and plain things that others walk past." },
    "mammals": { title: "Four species of mammal", hint: "Tracks, droppings and molehills are valid records too. Squirrels, hares and roe deer are easiest early in the morning. Keep away from dens and young." },
    "species": { title: "Three hundred species", hint: "Every species counts once, however often you meet it." },
    "families": { title: "One hundred and forty families", hint: "Look for a new family wherever you are: a garden can hold a hundred." },
    "orders": { title: "Sixty-five orders", hint: "Try the groups that few people look at, such as mosses, lichens, springtails and mussels." },
    "classes": { title: "Sixteen classes", hint: "Birds, mammals and insects are three. Liverworts, ferns, conifers, bivalves, earthworms and fish add more." },
  },
};

export type Texts = typeof en;
