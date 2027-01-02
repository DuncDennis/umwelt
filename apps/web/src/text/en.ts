import type { Standing } from "../challenges/Badge";
import type { Kingdom } from "../data/country";
import type { Tag } from "../tags/tags";

const number = (value: number, digits = 0) =>
  value.toLocaleString("en", { minimumFractionDigits: digits, maximumFractionDigits: digits });
const date = (day: string) =>
  new Date(`${day}T12:00`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
const moment = (time: number) =>
  new Date(time).toLocaleString("en-GB", { dateStyle: "long", timeStyle: "short" });

const percent = (share: number) => share.toLocaleString("en", { style: "percent" });

/** Every English text of the app. Names of taxa come from the data file. */
export const en = {
  number,

  loading: "The land rises from the sea…",
  failed: "The species data did not load. Check your connection and reload the page.",
  switchLanguage: "Auf Deutsch umschalten",
  switchMode: (dark: boolean) => `Switch to ${dark ? "light" : "dark"} mode`,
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
    tabs: { world: "World", finds: "Finds", tags: "Tags", challenges: "Challenges", add: "Add finds" },
    main: "Main",
    beside: "Beside the map",
    tree: "Tree of life",
    backOut: "Back out",
    home: "Umwelt: back to all life",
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
    tapAgain: "tap again to open",
  },

  rankBar: {
    label: "Level in the tree of life",
    path: "Path to this group",
    back: (rank: string, name: string) => `Back to ${rank}: ${name}`,
  },

  welcome: {
    title: "Welcome to Umwelt",
    about: "Every species you find lights up its place on the map of life.",
    steps: ["Post a photo on iNaturalist", "Others confirm the species", "Its land lights up here"],
    open: "Open my world",
    counts: "All your confirmed finds from Central Europe count, old ones too. There is no password.",
    later: "Look around first",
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
    /** Stands beside the name of the player whose world is open. */
    active: "active",
    friends: "Friends",
    friendsHint: "Tap a friend to make them the active player and see their world.",
    noFriends: "Add other players to look at their worlds.",
    addFriend: "iNaturalist username of a friend",
    addOne: "Add",
    added: (login: string) => `${login} is in your list.`,
    /** On the card of a challenge, beside the name of its maker. */
    befriend: "Add friend",
    isFriend: "In your list of friends",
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
    all: "All species",
    unlockHint: "See the whole map as if you had found everything. Your own practice finds are kept.",
    unlockAll: (count: number) => `Unlock all ${number(count)} species`,
    allUnlocked: "Every species is unlocked.",
    lockAgain: "Lock them again",
    startOver: "Remove all practice finds",
  },

  info: {
    title: "About Umwelt",
    about: "Umwelt is a playful way to discover the species around you, built on your observations on iNaturalist. Every species you find unlocks its branch of the tree of life on a map made of hexagons.",
    region: "For now, Umwelt covers the animals, plants and fungi of Central Europe: Germany, Austria, Switzerland, Liechtenstein, Luxembourg, Czechia, Poland, Slovakia, Hungary and Slovenia.",
    name: "An animal's Umwelt is the world as that animal perceives it. The term comes from the biologist Jakob von Uexküll.",
    login: "Login",
    noLogin: "You don't need to log in. Observations on iNaturalist are public, so your username is enough. Umwelt only reads them: it never asks for your password and cannot change anything on iNaturalist. This also means that you can look at the world of any other user.",
    faq: "FAQ",
    /** Each answer is a list of paragraphs. */
    questions: [
      {
        question: "I made an observation on iNaturalist. Why is it not a new find?",
        answer: [
          "Three things have to be true:",
          "1. It is confirmed. At least one other user has to agree with you on the species. iNaturalist then marks the observation as “research grade”.",
          "2. It is from Central Europe. If you set its location to private on iNaturalist, Umwelt cannot tell and leaves it out. An obscured location is fine.",
          "3. The species is on the map. That takes at least 35 confirmed observations by all users in Central Europe.",
        ],
      },
      {
        question: "How do I get an observation confirmed?",
        answer: [
          "It needs a date, a place and a photo or sound recording. Sharp photos from several sides and your own suggestion for the species help others to agree. If users disagree, more than two thirds of them have to be for the same species.",
          "This can take a while. Some species cannot be told apart in a photo, so not every observation gets there.",
        ],
      },
      {
        question: "It is confirmed now. When does it show up?",
        answer: ["Umwelt looks for new finds when you open it or come back to it, but at most every five minutes. To look right away, open the accounts at the top and press the round arrow beside your name."],
      },
      {
        question: "iNaturalist shows more than 35 observations of a species. Why is it not on the map?",
        answer: ["Umwelt counts only confirmed observations with a freely licensed photo, up to the date given under “Data” below. iNaturalist shows all of them, so its number is higher. Hybrids are never on the map."],
      },
      {
        question: "Do pets, zoo animals and garden plants count?",
        answer: ["No, only what lives in the wild. Observations marked as captive or cultivated on iNaturalist do not become “research grade”. A wild bee in your garden does count."],
      },
      {
        question: "Why has one of my finds disappeared?",
        answer: ["Umwelt follows iNaturalist. A find goes away if the observation was deleted, or if the community no longer agrees on the species. If it agrees on another species, you have found that one instead."],
      },
      {
        question: "Can I play without an account on iNaturalist?",
        answer: ["You can look around: open the accounts at the top and choose the practice world, where you add pretend finds. For finds of your own you need an account on iNaturalist, which is free."],
      },
    ],
    map: "Species map",
    hierarchy: "Every hexagon is one species. Closely related species form a genus, genera form a family, and so on through order, class and phylum up to the three kingdoms: animals, plants and fungi. Each region you open takes you one level deeper.",
    unlocking: "At first, everything is locked. A species you find unlocks every group it belongs to. It also tells you the names of the other species in its genus, but you still have to find those. All other regions stay dotted, with a lock in place of a name.",
    counts: "A find counts once the community on iNaturalist has confirmed the species, if you made it in Central Europe and the species is on the map. Old finds count too.",
    legend: "The brightness of a hexagon shows how far you are:",
    generated: "A program drew the map. Each kingdom became a continent, with sea around every phylum and class. The more species a group has, the more land it gets. Down to the families, the land is divided along the evolutionary tree of the Open Tree of Life, so that close relatives lie near each other. The shape of the coasts and borders is chance.",
    levels: "Hierarchy",
    icon: "The picture in an icon tells the group, and its border tells the level. Each level down to the genus adds one thing to the border, as here on the way to the red fox:",
    /** One per rank, from the kingdom to the species. */
    borders: [
      "plain border",
      "a point on each corner",
      "a line joins the points",
      "a second line",
      "one point between the corners",
      "two points between the corners",
      "photo in the frame of its rarity",
    ],
    shared: "Genera, families and small orders have no picture of their own and show that of the closest group above them.",
    data: "Data",
    selection: "The species on the map come from the iNaturalist open dataset of 27 November 2026. It holds observations by all users that have a freely licensed photo. Umwelt uses those from Central Europe whose species the community has confirmed (“research grade”).",
    minimum: (species: number, animals: number, plants: number, fungi: number) =>
      `A species is on the map if it has at least 35 of these observations. That makes ${number(species)} species: ${number(animals)} animals, ${number(plants)} plants and ${number(fungi)} fungi. About 20,000 others have fewer, and together only about 1% of the observations. The limit keeps out most strays and mistaken identifications, but also some species that are really rare.`,
    leftOut: "All life that is not an animal, plant or fungus is left out, such as bacteria, slime moulds and brown algae.",
    rarity: "Rarity",
    notNature: "Rarity here means how rarely people report a species on iNaturalist, not necessarily how rare it is in nature.",
    rule: (times: number) =>
      `Each species is compared with its own kingdom: animals, plants or fungi. The fewer observations it has, the more surprising each one is. The yardstick is the average surprise of all observations in the kingdom. Species up to that are common. Each level after it is up to ${number(times)} times rarer than the one before.`,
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
    places: "The frames in your finds, and on the map around the species of a genus, show the rarity in Central Europe. The card of a species adds each country and state where you observed it, worked out in the same way from the observations there. The dot beside each place has the colour of the frame.",
    sources: "Sources",
    /** What comes from each source. Its name follows. */
    from: {
      records: "Observations, names, photos and Red List status",
      relatives: "Evolutionary tree",
      texts: "Texts on groups, shortened, and many tags",
      plants: "Habitats of plants",
      fungi: "Roles of fungi",
      birds: "Roles and habitats of birds",
      land: "Land around the observations",
      borders: "Borders of countries and states",
    },
    icons: "The logo and the icons of the groups are original woodcuts under CC BY 4.0.",
    notAffiliated: "Umwelt is not affiliated with iNaturalist.",
    project: "Privacy and GitHub",
    open: "The source code is public, and ideas are welcome there.",
    code: "Umwelt on GitHub",
    version: (version: string, beta: boolean) => `Version ${version}${beta ? ", a beta. Things may still change or go wrong." : "."}`,
  },

  install: {
    title: "Put Umwelt on your home screen",
    why: "It then opens like an app, without the bars of the browser. There is nothing to download from a store.",
    now: "Install",
    /** The words in quotation marks are those on the phone. */
    steps: {
      safari27: ["Tap the button on the left of the address bar, then “Share”.", "Choose “Add to Home Screen”. If you don't see it, scroll down or show more actions.", "Leave “Open as Web App” on and tap “Add”."],
      safari26: ["Tap the three dots beside the address bar, then “Share”. If you see the share symbol, a square with an arrow, tap that instead.", "Choose “Add to Home Screen”. If you don't see it, scroll down or show more actions.", "Leave “Open as Web App” on and tap “Add”."],
      safari: ["Tap the share symbol, a square with an arrow.", "Choose “Add to Home Screen”. If you don't see it, scroll down.", "Tap “Add”."],
      chromeIos: ["Tap the share symbol in the address bar, a square with an arrow.", "Choose “Add to Home Screen”. If you don't see it, scroll down or show more actions.", "Tap “Add”."],
      otherIos: ["Open the menu of the browser and tap “Share”.", "Choose “Add to Home Screen”. If it is missing, open this page in Safari.", "Tap “Add”."],
      insideIos: ["This page is open inside another app. Open its menu and choose to open the page in Safari.", "The steps for Safari then show up there."],
      chrome: ["Tap the three dots at the top right.", "Choose “Add to Home screen” or “Install app”.", "Confirm with “Install”."],
      samsung: ["Open the menu with the three lines.", "Choose “Add to” or “Add page to”, then “Home screen”.", "Confirm."],
      otherAndroid: ["Open the menu of the browser.", "Choose “Add to Home screen” or “Install”.", "Confirm."],
      insideAndroid: ["This page is open inside another app. Open its menu and choose to open the page in your browser.", "The steps for that browser then show up there."],
    },
    separate: "Add your iNaturalist username in the app then. It does not take over what you enter in the browser.",
    later: "You find these steps again behind the info button at the top.",
    browser: "Continue in the browser",
  },

  legal: {
    title: "Privacy",
    /** The title when the operator is filled in. */
    withNotice: "Legal notice and privacy",
    operator: "Operator of this site",
    privacy: [
      { title: "In short", text: "Umwelt has no login, no cookies, no advertising and no statistics on visitors. The operator receives no data from your game." },
      { title: "Opening the site", text: "The site is hosted by GitHub Pages, a service of GitHub, Inc. in the USA. GitHub logs the IP address of every visitor for security. The site cannot be delivered without it. The legal basis is the legitimate interest in running the site safely (Art. 6(1)(f) GDPR)." },
      { title: "Finds and photos", text: "When you add a username, your own or that of a friend, your browser asks iNaturalist in the USA for its public observations. Photos are loaded from iNaturalist and from its storage at Amazon Web Services, also for practice finds. Sound recordings are loaded from iNaturalist when you play them. Both services receive your IP address, and iNaturalist the username as well. This happens because you asked for these finds (Art. 6(1)(f) GDPR)." },
      { title: "Location", text: "Umwelt asks your device for its location only when you want to see local challenges, and only if you allow it. The location is compared on your device with the places of the challenges and is not sent to anyone. If you enter a place instead, your browser asks iNaturalist for that name, unless Umwelt knows it already. Umwelt compares the public coordinates of your observations with the places of the challenges on your device as well." },
      { title: "Challenges", text: "A private challenge is only on your device and in its link. The part of the link with the challenge comes after the # sign, which browsers do not send to the server. It names your username on iNaturalist, if you have entered one, and the day on which you made it. Whoever gets the link can read all of this, and so can the messenger that you send it with. Umwelt sends neither your progress nor your challenges to anyone." },
      { title: "On your device", text: "Your browser stores the species data of the game, the language, your choice of light or dark, the usernames, a copy of their public observations with their public coordinates, links to profile pictures and species photos with the names of the photographers, practice finds, the last place you chose for local challenges, rounded to about one kilometre if it is your location, your private challenges, and whether you have seen the steps for installing. This is needed for the game and stays on your device. Removing an account deletes its copy, and deleting the site data in the browser deletes everything." },
      { title: "Your rights", text: "You can ask the operator for access, correction, deletion, restriction and data portability, and object to the processing. You can also complain to a data protection authority." },
    ],
    contact: "Contact",
    contactHow: "Questions and requests go to the project page on GitHub. Everything written there is public, so leave out private details.",
    issues: "Open the issues of Umwelt",
    policies: "Privacy policies of the services",
  },

  reveal: {
    label: (name: string) => `New find: ${name}`,
    new: "new",
    count: (count: number) => `${number(count)} new ${count === 1 ? "find" : "finds"}`,
    others: (count: number) => `${number(count)} more species`,
    unlocked: (groups: number, tags: number) => {
      const brings = [groups > 0 && `${number(groups)} ${groups === 1 ? "group" : "groups"}`, tags > 0 && `${number(tags)} ${tags === 1 ? "tag" : "tags"}`].filter(Boolean);
      return brings.length === 0 ? "A new species for you." : `New species, unlocks ${brings.join(", ")}.`;
    },
    groups: "Unlocked groups and tags",
    again: "You had found this species before.",
    observations: (count: number) => `${number(count)} new observations.`,
    /** On the page with all finds. */
    waiting: "You have not looked at them yet",
  },

  tags: {
    title: "Tags",
    /** The button on the map. */
    choose: "Light up a tag on the map",
    chosen: (name: string) => `${name} is lit up on the map. Choose another tag`,
    shut: "Close the tags",
    none: "None chosen",
    clear: "Put the light out",
    layers: {
      role: { title: "Roles", one: "Role", rule: "How a species makes its living. Each has only one." },
      habitat: { title: "Habitats", one: "Habitat", rule: "Where to look for it. One or two each." },
      badge: { title: "Badges", one: "Badge", rule: "Something special. Many species have none." },
    },
    names: {
      producer: "Producer", eater: "Plant eater", predator: "Predator", omnivore: "Omnivore", recycler: "Recycler", parasite: "Parasite", partner: "Partner",
      forest: "Forest", meadow: "Meadow", freshwater: "Fresh water", wetland: "Wetland", coast: "Coast", mountains: "Mountains", rock: "Rock", town: "Town & fields",
      poisonous: "Poisonous", venomous: "Venomous", pollinator: "Pollinator", nocturnal: "Nocturnal", migratory: "Migratory", carnivorous: "Carnivorous plant", threatened: "Threatened", introduced: "Introduced",
    } satisfies Record<Tag, string>,
    meanings: {
      producer: "Makes its own food from light, water and air. Nearly every food chain starts here.",
      eater: "Lives mostly on plants: leaves, sap, seeds, nectar or pollen. Those that graze on algae or fungi belong here too.",
      predator: "Lives mostly on animals that it catches.",
      omnivore: "Eats both plants and animals.",
      recycler: "Lives on what is dead: wood, leaves, dung or carcasses. It returns the nutrients to the soil.",
      parasite: "Takes its food from a living host and gives nothing back. Mistletoe and some other green plants are only half parasites, because they also use light.",
      partner: "A fungus that lives in a close partnership with a plant or an alga. Both sides feed each other.",
      forest: "Forests, their edges and clearings.",
      meadow: "Meadows, pastures, dry heaths and other open grassland.",
      freshwater: "Rivers, streams, lakes and ponds with their banks.",
      wetland: "Bogs, fens, marshes and wet heaths.",
      coast: "Beaches, dunes, mudflats and rocks by the sea, and the sea itself.",
      mountains: "The high mountains, around and above the tree line.",
      rock: "Cliffs, scree, quarries and old walls.",
      town: "Where people shape the land: gardens, parks, villages, fields and hedges.",
      poisonous: "Harmful to people when eaten or touched.",
      venomous: "Has a bite or a sting with venom that people feel.",
      pollinator: "Carries pollen from flower to flower.",
      nocturnal: "Mostly out and about at night.",
      migratory: "Travels a long way between regions, with the seasons or once in its life.",
      carnivorous: "A plant that catches animals to get nutrients.",
      threatened: "Vulnerable, endangered or critically endangered worldwide on the Red List of the IUCN.",
      introduced: "Brought to Central Europe by people.",
    } satisfies Record<Tag, string>,
    /** What a missing badge does not mean. */
    cautions: {
      poisonous: "Never eat a species because this badge is missing. It may only mean that our sources do not mention it.",
      venomous: "Without this badge, a species may still sting or bite.",
      threatened: "The IUCN has not assessed most insects and fungi, so their badge can be missing for that reason alone. A species can also be rare here and common elsewhere.",
    } as Partial<Record<Tag, string>>,
    unknown: { role: "Role not known yet", habitat: "Habitat not known yet" },
    /** Where the tags of a species come from, if not from data for the species itself. */
    typical: (what: string, rank: number, name: string) => `${what}: typical for the ${en.ranks[rank]} ${name}.`,
    fromRecords: "Habitat: worked out from the places where people recorded it.",
    clues: "Clues",
    clueText: "Its tags tell you what to look for.",
    found: (part: number, whole: number) => `${number(part)} of ${number(whole)} found`,
    nothing: "none here",
    locked: "none found yet",
    findFirst: "Find a species with it to light it up on the map.",
    onMap: "Light up on the map",
    known: "Found",
    missing: "Still to find",
    missingFirst: "The most recorded ones come first.",
    more: (left: number) => `Show more (${number(left)} left)`,
    notFound: "Not found yet",
    how: "Where the tags come from",
    sources: "Roles, habitats and badges come from published lists for plants, fungi and birds, and from Wikipedia. Where there is nothing on a species itself, its genus or family counts, but only if its members are alike. Some habitats are worked out from the land around the recorded places, and about one in ten of those may be wrong. The card says so in each case. What is not known has no tag.",
  },

  challenges: {
    title: "Challenges",
    /** The three parts of the page. */
    views: { everywhere: "Everywhere", local: "On the map", secret: "Private" },
    everywhereHint: "Finds from all of Central Europe count, whenever you made them.",
    /** Comes after the number of them. */
    earned: (_: number, all: number) => `of ${number(all)} ${all === 1 ? "badge" : "badges"} earned`,
    nextUp: "Closest to the next level",
    allDone: "Every badge here is yours.",
    back: "Back to the challenges",
    secret: "Private",
    shared: "Public",
    anywhere: "All of Central Europe",
    /** Who made a challenge, in the list and on its card. Older ones have no day. */
    by: (name: string) => `by ${name}`,
    yours: "Yours",
    made: (name: string) => `Made by ${name}`,
    madeOn: date,
    locate: "Use my location",
    locating: "Looking for your location…",
    type: "Find a place",
    map: "Map of the local challenges",
    all: "Show all of Central Europe",
    count: (count: number) => (count === 0 ? "none here" : `${number(count)} ${count === 1 ? "challenge" : "challenges"}`),
    /** How far the player is, in the list. */
    standing: ({ confirmed, found, level, levels }: Standing) =>
      level === levels ? "Solved" : level > 0 ? `Level ${level} of ${levels}` : confirmed > 0 ? `${percent(confirmed)} done` : found > 0 ? "Waits for confirmation" : "Not started",
    here: "you are there",
    outside: "This place is outside Central Europe, where the map ends.",
    hint: "Town, district or region",
    search: "Search",
    searching: "Asking iNaturalist about this place…",
    noLocation: "Your device did not tell its location. Allow it for this page in the settings of the browser, or enter a place.",
    failed: "iNaturalist did not answer. Check your connection and try again.",
    noPlace: "No place with this name. Try a larger one close by, such as the district.",
    none: "There is no challenge here yet. Zoom out to see more.",
    away: (km: number) => `About ${number(km)} km away`,
    level: (level: number) => `Level ${level}`,
    /** What a level needs. */
    needs: ({ goals, species }: { goals: number; species: number }, all: number) => {
      const what = `${number(species)} species`;
      const which = goals === all ? `all ${number(all)} goals` : `${number(goals)} of ${number(all)} goals`;
      return all === 1 ? what : species === 1 ? which : `${what} for ${goals === all ? "each goal" : `each of ${which}`}`;
    },
    allFound: "All found! Now others have to confirm it.",
    done: "Solved!",
    reached: (level: number) => `Level ${level} reached!`,
    /** A find is on iNaturalist, and then others confirm it. */
    waiting: "Found, but not confirmed yet",
    confirmed: "Confirmed by others",
    /** For a goal that asks for several species, or for one of each tag. */
    part: (have: number, need: number) => `${number(have)} of ${number(need)} species`,
    eachPart: (have: number, need: number) => `${number(have)} of ${number(need)} roles`,
    eachHabitat: (have: number, need: number) => `${number(have)} of ${number(need)} habitats`,
    plusWaiting: (count: number) => `${number(count)} more ${count === 1 ? "waits" : "wait"} for confirmation`,
    each: { role: "one of each role", habitat: "one of each habitat" },
    /** Between the tags of a goal. */
    and: " and ",
    unknownGoal: "A species that is not on the map",
    look: "Look for new finds",
    reading: "Asking iNaturalist…",
    readFailed: "iNaturalist did not answer. Check your connection.",
    noAccount: "Your finds tick off the goals by themselves once Umwelt knows your iNaturalist username.",
    isWaiting: "Found, waits for confirmation",
    isConfirmed: "Found and confirmed",
    yourFinds: (count: number) => (count === 1 ? "Your find" : `Your ${number(count)} finds`),
    /** Short, for below a picture. */
    day: (day: string) => new Date(`${day}T12:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }),
    enlarge: (name: string) => `Enlarge the photo: ${name}`,
    toCard: (name: string) => `Open the card: ${name}`,
    species: (count: number) => `${number(count)} species count`,
    more: (left: number) => `Show more (${number(left)} left)`,
    tipsTitle: "Good to know",
    rules: [
      "A find shows up as soon as it is on iNaturalist with a photo or sound, its place, and a matching species that you or someone else suggested. It counts for the badge once others have confirmed it. That can take days.",
      "Name the species, such as Turkey oak and not just oak. A find with only the name of a group shows up here once someone suggests a species.",
      "Earlier finds count as well.",
    ],
    share: "Share",
    copied: "Link copied",
    copyByHand: "Copy this link:",
    keep: "Keep it",
    kept: "Kept on this device",
    remove: "Remove",
    reallyRemove: "Remove this challenge from this device? Only its link can bring it back.",
    removeOne: (name: string) => `Remove: ${name}`,
    /** Ends the wiggling of the private challenges. */
    stopRemoving: "Done",
    stay: "Keep it",
    change: "Change a copy",
    fromLink: "Somebody sent you this challenge. It is in no public list, and nobody has checked it.",
    secretHint: "Only people with the link can see it. Whoever has the link can pass it on.",
    secretIntro: "Private challenges are in no list. Make one, and share its link with whoever should have it.",
    secretNone: "You have no private challenge yet.",
    backUp: "Share all of them as one link",
    backUpHint: "The badges follow from your finds. The challenges themselves are only on this device and in their links, so keep this link to take them to another one.",
    openLink: "Open a link",
    linkHint: "Paste the link of a challenge",
    open: "Open",
    badLink: "This link does not hold a whole challenge. Ask for it again.",
    unknownLink: "The game has no such challenge any more.",
    added: (count: number) => `${number(count)} ${count === 1 ? "challenge" : "challenges"} added`,
    create: "Make a challenge",
    builder: {
      title: "Make a challenge",
      changing: "Change a copy",
      changingHint: "The link always holds the same challenge. After a change there is a new link, and the old one still leads to the old version.",
      name: "Title",
      nameHint: "A Sunday by the lake",
      about: "What is it about?",
      aboutHint: "One or two sentences. You can leave this empty.",
      where: "Where do finds count?",
      places: { anywhere: "Everywhere", region: "Country or state", circle: "Around a place", border: "Same area" },
      region: "Country or state",
      moveMap: "Move and zoom the map until its middle is at your place.",
      radius: (km: number) => `Within ${number(km)} km`,
      goals: "What should be found?",
      goalsHint: "Add species, groups or tags. Each one is a goal.",
      find: "Add a goal",
      findHint: "Oaks, woodpeckers, nocturnal …",
      noHit: "Nothing on the map has this name.",
      allOf: (count: number) => `${number(count)} species`,
      pick: (name: string) => `Goal: ${name}`,
      groups: "Groups and tags",
      picked: (count: number) => (count === 1 ? "Your goal" : `Your ${number(count)} goals`),
      full: (most: number) => `A challenge has at most ${number(most)} goals.`,
      /** On the card of a species or a group, opened from the form. It says nothing about the player's own finds. */
      forChallenge: "For your challenge",
      add: "Add as a goal",
      remove: "Remove this goal",
      inThere: "Species that count",
      drop: (name: string) => `Remove the goal: ${name}`,
      levels: "How much is needed?",
      level: (level: number) => `Level ${level}`,
      goalsNeeded: "Goals",
      speciesNeeded: "Species for each goal",
      speciesOnly: "Different species",
      less: "Less",
      more: "More",
      addLevel: "Add a harder level",
      dropLevel: (level: number) => `Remove level ${level}`,
      tooEasy: "Each level has to be harder than the one before.",
      logo: {
        open: "Make a logo",
        change: "Change the logo",
        title: "Your logo",
        kinds: { print: "Pick a drawing", paint: "Paint it" },
        picture: "Drawing",
        from: { goals: "From your goals", animals: "Animals", plants: "Plants", fungi: "Fungi", tags: "Tags" },
        drawing: (at: number) => `Drawing ${number(at)}`,
        colour: "Colour of the drawing",
        ground: "Background",
        colours: ["Amber", "Yellow", "Straw", "Brown", "Red", "Pink", "Violet", "Night violet", "Blue", "Sky blue", "Teal", "Green", "Lime green", "Grey", "Cream", "Black"],
        backs: ["Rays", "Plain", "Water", "Rings", "Snow", "Sun", "Hills", "Grass", "Dots"],
        easel: "Paint here with a finger or the mouse",
        brush: "Colour to paint with",
        tools: { fine: "Fine", wide: "Wide", fill: "Fill", erase: "Erase" },
        undo: "Undo",
        clear: "Clear",
        mirror: "Mirror",
        mirrors: { 1: "Off", 2: "Left and right", 6: "Snowflake" },
        samples: "Start from one of these",
        sample: (at: number) => `Example ${number(at)}`,
        anyColours: "Surprise me with colours",
        anyFlower: "Surprise me with a flower",
        done: "Use this logo",
      },
      missing: "It still needs a title and at least one goal.",
      save: "Done",
      cancel: "Cancel",
    },
  },

  finds: {
    label: "Finds",
    nothing: "Nothing found yet",
    count: (count: number) => `${number(count)} species found`,
    sortBy: "Sort by",
    orders: { level: "Level", time: "Time", place: "Place", rarity: "Rarity" },
    aboutOrders: { level: "As in the tree of life", time: "Last found first", place: "By country and state", rarity: "Rarest first" },
    /** From 2026-12. */
    month: (month: string) => new Date(`${month}-01T12:00`).toLocaleDateString("en-GB", { month: "long", year: "numeric" }),
    /** Only the country of these finds is known. */
    noRegion: "Region unknown",
    /** With a tag chosen, only the finds that have it show. */
    tagged: (part: number, whole: number) => `${number(part)} of your ${number(whole)} finds`,
    noneTagged: "None of your finds here",
    showAll: "Show all finds",
    /** For a player without any finds. Each step has a picture of its own. */
    first: {
      title: "This is how you get your first find:",
      steps: [
        "Photograph a wild animal, plant or fungus in Central Europe and post it on iNaturalist.",
        "Wait until others there confirm the species. That can take a while.",
        "Open Umwelt again. Your find shows up here and lights up on the map.",
      ],
      posted: "Posted something already? It shows up once others have confirmed it, if its species is on the map.",
    },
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
    toMap: "See on map",
    speciesPage: "Species page on iNaturalist",
    observations: (count: number) => (count === 1 ? "Your observation" : `Your ${number(count)} observations`),
    on: date,
    noDate: "Date hidden",
    noPlace: "Place hidden",
    rough: (place: string) => `${place} (rough place)`,
    play: "Play",
    pause: "Pause",
    position: "Position in the recording",
    noSound: "The recording could not be played.",
    soundCredit: (author: string, licence: string | null) =>
      licence === "CC0" ? "Recording: no rights reserved (CC0)" : `Recording © ${author}, ${licence === null ? "all rights reserved" : `some rights reserved (${licence})`}`,
    showAll: (count: number) => `Show all ${number(count)}`,
    notYet: "You have found it, but it is not on your map yet. For that, others on iNaturalist have to confirm the species.",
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
    /** Only the name is known, because the player found another species of the genus. */
    namedSpecies: "You have not found this species yet. You know its name because you found another species of its genus.",
    group: (rank: number): string => `This ${en.ranks[rank]} is still locked. A single species from it unlocks it.`,
    recorded: (count: number, place: string) =>
      `${number(count)} of its species ${count === 1 ? "has" : "have"} been recorded ${place}.`,
  },

  /** The card on all life. */
  life: {
    kingdoms: "The kingdoms of life",
    sorted: "All living things are related. Biologists sort them into large groups, the kingdoms.",
    inPlay: "Three kingdoms are in the game:",
    others: "The other kingdoms",
    notInPlay: "iNaturalist lists five more: bacteria, archaea, protozoa such as slime moulds, chromists such as brown algae and diatoms, and viruses. Most of them are hard to photograph, so they are not in the game.",
    unsettled: "How many kingdoms there are is not settled. Textbooks in some countries count five, in others six, and many biologists do not count viruses as living things.",
    page: "Page of all life on iNaturalist",
  },

  group: {
    /** Opens the info card of the group on the map. */
    about: (name: string) => `Info: ${name}`,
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
