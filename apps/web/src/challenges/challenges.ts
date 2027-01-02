import { ROOT, isSpecies, type AreaView, type Country, type Language } from "../data/country";
import PLACES from "../data/place-ids.json";
import type { OtherFind, SavedFind } from "../game/finds";
import { areaOf, spotOf } from "../game/inaturalist";
import { LAYERS, type Tag, type Tags } from "../tags/tags";
import type { ChallengeFile, GoalFile, Text } from "./format";
import { isInside, project, sitesOf, type Point, type Site } from "./land";
import type { Get } from "./places";

/** Latitude and longitude. */
export type Spot = readonly [number, number];

/** A challenge, public or private, anywhere or in one place. */
export interface Challenge extends ChallengeFile {
  /** The name of its file in the public list, or what follows from its content. */
  id: string;
  /** It is not in the public list. The player has it from a link, or made it. */
  secret: boolean;
}
export type Goal = GoalFile;

/** In the language of the player, or else in the other one. */
export const say = (text: Text, language: Language): string => (typeof text === "string" ? text : text[language] ?? text.en ?? text.de ?? "");

/** Whether it belongs to a place. All others hold in all of Central Europe. */
export const isLocal = ({ border, circle, regions }: Pick<ChallengeFile, "border" | "circle" | "regions">): boolean => Boolean(border ?? circle ?? regions);

const sites = new WeakMap<ChallengeFile, Site>();
/** Where a local challenge holds. */
export function siteOf(challenge: Challenge): Site {
  if (!sites.has(challenge)) sites.set(challenge, sitesOf([challenge])[0]!);
  return sites.get(challenge)!;
}

/** A find of the player, from wherever it came. */
export interface Found {
  /** The id of the observation. Practice finds have none. */
  id: number | null;
  /** The position of its species, or null if that is not on the map. */
  species: number | null;
  /** The id and the scientific name of the species, and the ids of its groups. Only needed for one that is not on the map. */
  taxon: { id: number; name: string; groups: readonly number[] } | null;
  on: string | null;
  spot: Spot | null;
  area: string | null;
  /** The address of the small square of its first photo. A sound recording has none. */
  photo: string | null;
  /** A find is on iNaturalist, and then the community confirms its species. Only that counts in the end. */
  confirmed: boolean;
}

/** The confirmed finds, which are on the device, as challenges need them. */
export const confirmedFinds = (country: Country, finds: readonly SavedFind[], others: readonly OtherFind[]): Found[] => [
  ...finds.map(({ taxon, observation, on, spot, area, photos }): Found =>
    ({ id: observation ?? null, species: country.positionOf.get(taxon)!, taxon: null, on, spot: spot ?? null, area, photo: photos?.[0]?.url ?? null, confirmed: true })),
  ...others.map(({ taxon, name, groups, observation, on, spot, area, photo }): Found =>
    ({ id: observation, species: null, taxon: { id: taxon, name, groups }, on, spot: spot ?? null, area, photo: photo ?? null, confirmed: true })),
];

/** What tells two species apart. */
const keyOf = ({ species, taxon }: Found): number => species ?? -taxon!.id;

const members = new WeakMap<Goal, ReadonlySet<number>>();
/** The species on the map that count for a goal. */
export function speciesFor(country: Country, tags: Tags, goal: Goal): ReadonlySet<number> {
  const known = members.get(goal);
  if (known) return known;
  const { id, parent } = country.file.taxa;
  const within = (taxa: readonly number[]) => {
    const wanted = new Set(taxa);
    return (species: number) => {
      for (let at = species; at !== ROOT; at = parent[at]!) if (wanted.has(id[at]!)) return true;
      return false;
    };
  };
  const [isIn, isOut] = [goal.taxa ? within(goal.shown ?? goal.taxa) : () => true, within(goal.not ?? [])];
  const isOne = (species: number) => {
    const own = tags.of(species);
    return (goal.tags ?? []).every((tag) => own.includes(tag as Tag)) && (!goal.each || own.some((tag) => (LAYERS[goal.each!] as readonly Tag[]).includes(tag)));
  };
  const all = new Set<number>();
  for (let species = country.firstSpecies; species < country.size; species++) {
    if (country.positionOf.has(id[species]!) && isIn(species) && !isOut(species) && isOne(species)) all.add(species);
  }
  members.set(goal, all);
  return all;
}

/** Whether a goal only counts finds from some days. */
export const isTimed = ({ from, to }: Goal): boolean => Boolean(from ?? to);

/** Whether a find was observed on a day that counts for a goal. Its upload does not matter. One without a day only counts for goals that hold at any time. */
export const isInTime = ({ from, to }: Goal, on: string | null): boolean =>
  (from === undefined || (on !== null && on >= from)) && (to === undefined || (on !== null && on <= to));

/** Whether a find is one that a goal asks for. Nothing is known about the tags of a species that is not on the map. */
function fits(goal: Goal, on: ReadonlySet<number>, { species, taxon, on: day }: Found): boolean {
  if (!isInTime(goal, day)) return false;
  if (species !== null) return on.has(species);
  if (!goal.taxa || goal.tags || goal.each) return false;
  const branch = [...taxon!.groups, taxon!.id];
  return goal.taxa.some((one) => branch.includes(one)) && !goal.not?.some((one) => branch.includes(one));
}

/** Whether a find was made where a challenge holds. */
export function isHere(challenge: Challenge, { spot, area }: Pick<Found, "spot" | "area">): boolean {
  if (!isLocal(challenge)) return true;
  if (challenge.regions) return area !== null && challenge.regions.some((region) => area === region || area.startsWith(`${region}-`));
  if (!spot) return false;
  const { border } = siteOf(challenge);
  const { x, y }: Point = project(spot);
  return isInside(border!, x, y);
}

export interface Count {
  /** So many different species, confirmed or not. */
  found: number;
  confirmed: number;
}
/** How far the player is with a goal. */
export interface Reached extends Count {
  /** All finds that count, the latest first. */
  finds: readonly Found[];
  /** The same for each tag, if the goal needs one of each. `found` and `confirmed` are then those of the tag with the fewest. */
  each?: readonly (Count & { tag: Tag })[];
}
/** How far the player is with a challenge. */
export interface Progress {
  /** In the order of the goals. */
  goals: readonly Reached[];
  /** The level that the confirmed finds reach, and the one that all finds would. 0 for none. */
  level: number;
  levelFound: number;
  levels: number;
  /** How much of the next level is there, from 0 to 1. It stays at 1 after the last one. */
  confirmed: number;
  found: number;
}

/** What a level needs, with what its file leaves out. */
export const needsOf = ({ goals, levels }: Pick<ChallengeFile, "goals" | "levels">, level: number): { goals: number; species: number } => {
  const { goals: needed = goals.length, species = 1 } = levels[Math.min(level, levels.length - 1)]!;
  return { goals: needed, species };
};

/** What the finds of a player reach. */
export function progressOf(country: Country, tags: Tags, challenge: Challenge, finds: readonly Found[]): Progress {
  const here = finds.filter((find) => isHere(challenge, find)).sort((a, b) => (b.id ?? 0) - (a.id ?? 0));
  const count = (some: readonly Found[]): Count => ({ found: new Set(some.map(keyOf)).size, confirmed: new Set(some.filter((find) => find.confirmed).map(keyOf)).size });
  const goals = challenge.goals.map((goal): Reached => {
    const species = speciesFor(country, tags, goal);
    const mine = here.filter((find) => fits(goal, species, find));
    if (!goal.each) return { finds: mine, ...count(mine) };
    const each = LAYERS[goal.each].map((tag) => ({ tag, ...count(mine.filter((find) => tags.of(find.species!).includes(tag))) }));
    return { finds: mine, each, found: Math.min(...each.map(({ found }) => found)), confirmed: Math.min(...each.map(({ confirmed }) => confirmed)) };
  });
  const reached = (which: keyof Count) => challenge.levels.findLastIndex((_, level) => {
    const needs = needsOf(challenge, level);
    return goals.filter((goal) => goal[which] >= needs.species).length >= needs.goals;
  }) + 1;
  const level = reached("confirmed");
  const next = needsOf(challenge, level);
  /** The part of each goal, and of these the largest, as many as the level needs. */
  const share = (which: keyof Count): number => {
    if (level === challenge.levels.length) return 1;
    const part = (have: number) => Math.min(have, next.species) / next.species;
    const parts = goals.map((goal) => (goal.each ? goal.each.reduce((sum, one) => sum + part(one[which]), 0) / goal.each.length : part(goal[which])));
    return parts.sort((a, b) => b - a).slice(0, next.goals).reduce((sum, one) => sum + one, 0) / next.goals;
  };
  return { goals, level, levelFound: reached("found"), levels: challenge.levels.length, confirmed: share("confirmed"), found: share("found") };
}

/** The best find of each species: a confirmed one, or else the latest. Finds come with the latest first. */
export function bestOf(finds: readonly Found[]): ReadonlyMap<number, Found> {
  const best = new Map<number, Found>();
  for (const find of finds) {
    const before = best.get(keyOf(find));
    if (!before || (find.confirmed && !before.confirmed)) best.set(keyOf(find), find);
  }
  return best;
}

/** The species on the map that count for a goal, those recorded most around the challenge first. `views` are those of its regions. */
export function speciesOf(country: Country, tags: Tags, goal: Goal, views: readonly AreaView[]): number[] {
  const records = (taxon: number) => views.reduce((sum, view) => sum + view.records[taxon]!, 0);
  return [...speciesFor(country, tags, goal)].sort((a, b) => records(b) - records(a));
}

/** The species on the picture of a goal: the one that its file names, or else the one recorded most. Null for a goal that is only about tags. */
export function pictureOf(country: Country, whole: AreaView, { picture, taxa = [], shown = taxa }: Goal): number | null {
  const named = picture === undefined ? undefined : country.positionOf.get(picture);
  if (named !== undefined && isSpecies(country, named)) return named;
  const group = shown.map((id) => country.positionOf.get(id)).find((position) => position !== undefined);
  const best = group === undefined ? ROOT : whole.best[group]!;
  return best === ROOT ? null : best;
}

/** A taxon as iNaturalist describes it. */
export interface Named {
  id: number;
  /** The scientific name. */
  name: string;
  /** Small for narrow groups: 10 is a species, 20 a genus. */
  rank_level: number;
  ancestor_ids: number[];
}

/** An observation of the player that waits for its confirmation, as iNaturalist sends it. */
export interface WaitingFind {
  id: number;
  /** Latitude and longitude with a comma between them. */
  location: string | null;
  place_ids: number[] | null;
  /** What the identifications have in common. If they disagree on the species, that is only a group. */
  taxon: Named | null;
  user: { login: string };
  /** What the player and others suggest. One that was replaced or withdrawn is not `current`. */
  identifications: { current: boolean; user: { login: string }; taxon: Named | null }[];
  /** The day of the observation, such as 2026-12-31. */
  observed_on: string | null;
  /** Empty for a sound recording. The addresses are those of the small squares. */
  photos: { url: string | null }[];
}

const SPECIES = 10;
const isSpeciesName = (taxon: Named | null) => taxon !== null && taxon.rank_level <= SPECIES;

/**
 * The species of a find, or null while nobody has suggested one. Usually the observation has it. While the suggestions
 * disagree, it is the player's own, and else the latest. One outside the group that they have in common is outvoted.
 */
export function suggestedSpecies({ taxon, user, identifications }: Pick<WaitingFind, "taxon" | "user" | "identifications">): Named | null {
  if (!taxon || isSpeciesName(taxon)) return taxon;
  const suggested = identifications.filter((one) => one.current && isSpeciesName(one.taxon) && one.taxon!.ancestor_ids.includes(taxon.id));
  return (suggested.find((one) => one.user.login === user.login) ?? suggested.at(-1))?.taxon ?? null;
}

/** Null for a find without a suggested species. It neither shows nor counts. */
export function waitingFind(country: Country, one: WaitingFind): Found | null {
  const taxon = suggestedSpecies(one);
  if (!taxon) return null;
  const branch = [...taxon.ancestor_ids.filter((id) => id !== taxon.id), taxon.id];
  const position = branch.flatMap((id) => country.positionOf.get(id) ?? []).at(-1);
  const species = position !== undefined && isSpecies(country, position) ? position : null;
  return {
    id: one.id, species, taxon: species === null ? { id: taxon.id, name: taxon.name, groups: branch.slice(0, -1) } : null, on: one.observed_on,
    spot: spotOf(one), area: areaOf(one), photo: one.photos.find(({ url }) => url)?.url ?? null, confirmed: false,
  };
}

const API = "https://api.inaturalist.org/v2/observations";
const PER_PAGE = 200;
/** Of finds that wait, so many pages are read, the latest first. Some people have tens of thousands of them. */
const PAGES = 5;
const NAMED = "(id:!t,name:!t,rank_level:!t,ancestor_ids:!t)";
const FIELDS =
  `(id:!t,location:!t,place_ids:!t,observed_on:!t,photos:(url:!t),user:(login:!t),taxon:${NAMED},identifications:(current:!t,user:(login:!t),taxon:${NAMED}))`;

/** Asks iNaturalist for a player's latest finds in Central Europe that nobody has confirmed yet. They need a date, a place and a photo or sound, and to be wild. */
export async function readWaiting(country: Country, login: string, get: Get): Promise<Found[]> {
  const all: WaitingFind[] = [];
  for (let page = 0; page < PAGES; page++) {
    const query = new URLSearchParams({
      user_id: login, quality_grade: "needs_id", place_id: Object.values(PLACES.countries).join(","), taxon_id: country.kingdoms.join(","),
      order_by: "id", order: "desc", per_page: String(PER_PAGE), fields: FIELDS, ...(all.length > 0 && { id_below: String(all.at(-1)!.id) }),
    });
    const response = await get(`${API}?${query}`);
    if (!response.ok) throw new Error(`iNaturalist answered ${response.status}`);
    const { results } = (await response.json()) as { results: WaitingFind[] };
    all.push(...results);
    if (results.length < PER_PAGE) break;
  }
  return all.flatMap((one) => waitingFind(country, one) ?? []);
}
