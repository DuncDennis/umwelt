import { ROOT, isSpecies, type AreaView, type Country } from "../data/country";
import type { Get } from "./places";

const API = "https://api.inaturalist.org/v2/observations";
const PER_PAGE = 200;
const NAMED = "(id:!t,name:!t,rank_level:!t,ancestor_ids:!t)";
const FIELDS =
  `(id:!t,location:!t,quality_grade:!t,observed_on:!t,photos:(url:!t),user:(login:!t),taxon:${NAMED},identifications:(current:!t,user:(login:!t),taxon:${NAMED}))`;
/** Someone who finds more than this in one place has met every goal long ago. */
const PAGES = 5;

/** Latitude and longitude. */
export type Spot = readonly [number, number];

export type GoalId =
  | "beech" | "hornbeam" | "oak" | "conifer"
  | "mistletoe" | "ivy" | "sunburst" | "gall"
  | "bracket" | "woodFungus"
  | "woodpecker" | "smallBird";
export type PartId = "trees" | "onTrees" | "deadWood" | "birds";
export type ChallengeId = "viennaForest";

export interface Goal {
  id: GoalId;
  /** iNaturalist's ids. A find of any of them counts, and so does one of a species in them. */
  taxa: readonly number[];
  /** The species on the picture. */
  picture: number;
  /** Where to find the species in the data of the game, if that does not have one of `taxa`: it knows no tribes and no complexes. */
  listed?: readonly number[];
  /** Species in there that do not count after all. */
  except?: readonly number[];
}

/** A challenge that counts only finds from one place, whatever their date. */
export interface Challenge {
  id: ChallengeId;
  /** So many of the goals are enough. */
  needed: number;
  parts: readonly { id: PartId; goals: readonly Goal[] }[];
  /** The corners of the place, in order. */
  border: readonly Spot[];
  /** The regions that the place lies in. What is recorded most in them stands first in the lists of species. */
  regions: readonly string[];
  /** Names that lead here without asking iNaturalist, which does not know most villages. In lower case. */
  names: readonly string[];
}

/**
 * The goals are what people recorded most in and around the Vienna Forest in December and January, and what stays in
 * sight then: bark, evergreens, lichens, galls, fungi on wood and birds that do not leave.
 */
const VIENNA_FOREST: Challenge = {
  id: "viennaForest",
  needed: 8,
  parts: [
    { id: "trees", goals: [
      { id: "beech", taxa: [54227], picture: 54227 },
      { id: "hornbeam", taxa: [55801], picture: 55801 },
      { id: "oak", taxa: [47851], picture: 200942 },
      { id: "conifer", taxa: [136329], picture: 136319 },
    ] },
    { id: "onTrees", goals: [
      { id: "mistletoe", taxa: [57512, 59813], picture: 57512 },
      // The complex around the common ivy, which is what many finds are identified to.
      { id: "ivy", taxa: [1719371, 55882], picture: 55882, listed: [55882, 1413571] },
      { id: "sunburst", taxa: [55576], picture: 55576 },
      // The tribe of the oak gall wasps. One of them lives on chestnuts, and two others of the family on brambles and ground ivy.
      { id: "gall", taxa: [205775], picture: 489618, listed: [55594], except: [357839, 471095, 61941] },
    ] },
    { id: "deadWood", goals: [
      { id: "bracket", taxa: [47380, 57519], picture: 127510 },
      { id: "woodFungus", taxa: [54573, 1138427, 55267], picture: 54573, listed: [54573, 50813, 55267] },
    ] },
    { id: "birds", goals: [
      { id: "woodpecker", taxa: [17599], picture: 17871 },
      { id: "smallBird", taxa: [14824, 13547, 7264, 13094], picture: 14824 },
    ] },
  ],
  // The biosphere reserve Wienerwald, from its two places on iNaturalist, with a margin of about one kilometre.
  border: [
    [48.054, 15.786], [48.077, 15.851], [48.123, 15.876], [48.137, 15.9], [48.166, 15.877], [48.188, 15.878], [48.256, 15.92], [48.278, 15.946],
    [48.298, 16.009], [48.301, 16.108], [48.331, 16.203], [48.36, 16.248], [48.361, 16.274], [48.351, 16.3], [48.268, 16.377], [48.246, 16.371],
    [48.234, 16.332], [48.22, 16.332], [48.215, 16.314], [48.198, 16.303], [48.197, 16.282], [48.149, 16.292], [48.126, 16.275], [48.087, 16.295],
    [48.075, 16.316], [48.06, 16.317], [48.009, 16.265], [48.0, 16.223], [47.959, 16.217], [47.937, 16.226], [47.922, 16.208], [47.933, 16.109],
    [47.972, 16.059], [47.974, 16.03], [48.005, 16.0], [48.027, 15.791],
  ],
  regions: ["AT-9", "AT-3"],
  names: [
    "vienna forest", "vienna woods", "wienerwald", "vienna", "wien", "klosterneuburg", "kahlenberg", "leopoldsberg", "hermannskogel", "purkersdorf",
    "gablitz", "mauerbach", "pressbaum", "tullnerbach", "wolfsgraben", "breitenfurt", "kaltenleutgeben", "perchtoldsdorf", "mödling", "moedling",
    "hinterbrühl", "gaaden", "heiligenkreuz", "alland", "baden", "bad vöslau", "altenmarkt", "klausen-leopoldsdorf", "neulengbach", "eichgraben",
    "altlengbach", "sankt andrä-wördern", "lainz", "lainzer tiergarten", "neuwaldegg", "hütteldorf", "neuwald", "schöpfl",
  ],
};

export const CHALLENGES: readonly Challenge[] = [VIENNA_FOREST];

export const goalsOf = ({ parts }: Challenge): Goal[] => parts.flatMap(({ goals }) => goals);

/** So far away, in kilometres, a challenge still counts as local. */
export const NEAR_KM = 50;
const KM_PER_DEGREE = 111.2;

/** Counts the borders that a line to the north crosses. */
export function isInside([lat, lon]: Spot, border: readonly Spot[]): boolean {
  let inside = false;
  border.forEach(([latA, lonA], corner) => {
    const [latB, lonB] = border[(corner + 1) % border.length]!;
    if (lonA > lon !== lonB > lon && lat < latA + ((lon - lonA) / (lonB - lonA)) * (latB - latA)) inside = !inside;
  });
  return inside;
}

/** Kilometres to the closest point of the border, or 0 inside it. The earth counts as flat, which is close enough nearby. */
export function distanceTo(spot: Spot, border: readonly Spot[]): number {
  if (isInside(spot, border)) return 0;
  const shrink = Math.cos((spot[0] * Math.PI) / 180);
  const flat = ([lat, lon]: Spot) => [(lon - spot[1]) * shrink * KM_PER_DEGREE, (lat - spot[0]) * KM_PER_DEGREE] as const;
  return Math.min(...border.map((corner, index) => {
    const [ax, ay] = flat(corner);
    const [bx, by] = flat(border[(index + 1) % border.length]!);
    const [dx, dy] = [bx - ax, by - ay];
    const along = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(ax + along * dx, ay + along * dy);
  }));
}

/** The challenges around a place, the closest first. */
export const challengesNear = (spot: Spot): { challenge: Challenge; km: number }[] =>
  CHALLENGES.map((challenge) => ({ challenge, km: distanceTo(spot, challenge.border) }))
    .filter(({ km }) => km <= NEAR_KM)
    .sort((a, b) => a.km - b.km);

/** A taxon as iNaturalist describes it. */
export interface Named {
  id: number;
  /** The scientific name. */
  name: string;
  /** Small for narrow groups: 10 is a species, 20 a genus. */
  rank_level: number;
  ancestor_ids: number[];
}

/** An observation of the player, as iNaturalist sends it. */
export interface LocalFind {
  id: number;
  /** Latitude and longitude with a comma between them. */
  location: string | null;
  /** What the identifications have in common. If they disagree on the species, that is only a group. */
  taxon: Named | null;
  user: { login: string };
  /** What the player and others suggest. One that was replaced or withdrawn is not `current`. */
  identifications: { current: boolean; user: { login: string }; taxon: Named | null }[];
  /** The day of the observation, such as 2026-12-31. */
  observed_on: string | null;
  /** Empty for a sound recording. The addresses are those of the small squares. */
  photos: { url: string | null }[];
  /** "research" once the community has confirmed it. */
  quality_grade: string;
}

const SPECIES = 10;
const isSpeciesName = (taxon: Named | null) => taxon !== null && taxon.rank_level <= SPECIES;

/**
 * The species of a find, or null while nobody has suggested one. Usually the observation has it. While the suggestions
 * disagree, it is the player's own, and else the latest. One outside the group that they have in common is outvoted.
 */
export function suggestedSpecies({ taxon, user, identifications }: LocalFind): Named | null {
  if (!taxon || isSpeciesName(taxon)) return taxon;
  const suggested = identifications.filter((one) => one.current && isSpeciesName(one.taxon) && one.taxon!.ancestor_ids.includes(taxon.id));
  return (suggested.find((one) => one.user.login === user.login) ?? suggested.at(-1))?.taxon ?? null;
}

/** A find that counts for a challenge. */
export interface Found {
  id: number;
  /** A species, or something within one, such as a subspecies. */
  taxon: Named;
  observed_on: string | null;
  /** The address of the small square of its first photo. A sound recording has none. */
  photo: string | null;
  /** The two levels of a goal: a find is on iNaturalist, and the community has confirmed the species. */
  confirmed: boolean;
}

/** Whether a find says more than another one: a confirmed one does, and else the later one. */
const isBetter = (find: Found, than: Found | undefined) => !than || (find.confirmed === than.confirmed ? find.id > than.id : find.confirmed);

const branchOf = ({ id, ancestor_ids }: Named) => [...ancestor_ids, id];

/** The species on the map that a find is of, or null if it is not on the map. */
export function speciesOnMap(country: Country, { taxon }: Found): number | null {
  const position = branchOf(taxon).flatMap((id) => country.positionOf.get(id) ?? []).at(-1);
  return position !== undefined && isSpecies(country, position) ? position : null;
}

export interface Progress {
  /** The best find for each goal that has one. */
  met: ReadonlyMap<GoalId, Found>;
  /** All finds for each of these goals, the latest first. */
  finds: ReadonlyMap<GoalId, readonly Found[]>;
  /** The best find for each taxon with one, by iNaturalist's id. A subspecies also stands for its species. */
  byTaxon: ReadonlyMap<number, Found>;
  confirmed: number;
  waiting: number;
}

/** What the finds of a player reach. Those without a suggested species are left out. */
export function progressOf(challenge: Challenge, finds: readonly LocalFind[]): Progress {
  const met = new Map<GoalId, Found>();
  const all = new Map<GoalId, Found[]>();
  const byTaxon = new Map<number, Found>();
  for (const one of [...finds].sort((a, b) => b.id - a.id)) {
    const [lat, lon] = (one.location ?? "").split(",").map(Number);
    const taxon = suggestedSpecies(one);
    if (!taxon || lat === undefined || lon === undefined || !isInside([lat, lon], challenge.border)) continue;
    const find: Found = {
      id: one.id, taxon, observed_on: one.observed_on, photo: one.photos.find(({ url }) => url)?.url ?? null,
      // The community can also agree that a find cannot be told apart further than its genus.
      confirmed: one.quality_grade === "research" && isSpeciesName(one.taxon),
    };
    const branch = branchOf(taxon);
    for (const { id, taxa, except } of goalsOf(challenge)) {
      if (!taxa.some((taxon) => branch.includes(taxon)) || except?.some((taxon) => branch.includes(taxon))) continue;
      if (isBetter(find, met.get(id))) met.set(id, find);
      all.set(id, [...(all.get(id) ?? []), find]);
      for (const taxon of branch) if (isBetter(find, byTaxon.get(taxon))) byTaxon.set(taxon, find);
    }
  }
  const confirmed = [...met.values()].filter((find) => find.confirmed).length;
  return { met, finds: all, byTaxon, confirmed, waiting: met.size - confirmed };
}

/** The species on the map that count for a goal, those recorded most around the challenge first. `views` are those of its regions. */
export function speciesOf(country: Country, { taxa, listed = taxa, except = [] }: Goal, views: readonly AreaView[]): number[] {
  const { id, parent } = country.file.taxa;
  const isIn = (taxon: number) => {
    for (let at = taxon; at !== ROOT; at = parent[at]!) if (listed.includes(id[at]!)) return true;
    return false;
  };
  const records = (taxon: number) => views.reduce((sum, view) => sum + view.records[taxon]!, 0);
  const all: number[] = [];
  for (let taxon = country.firstSpecies; taxon < country.size; taxon++) if (!except.includes(id[taxon]!) && isIn(taxon)) all.push(taxon);
  return all.sort((a, b) => records(b) - records(a));
}

/**
 * Asks iNaturalist for a player's finds that count, confirmed or not. Those that are not yet reach the first level of a goal.
 * They need a date, a place and a photo or sound, and to be wild.
 */
export async function readLocalFinds(challenge: Challenge, login: string, get: Get): Promise<LocalFind[]> {
  const lats = challenge.border.map(([lat]) => lat);
  const lons = challenge.border.map(([, lon]) => lon);
  const finds: LocalFind[] = [];
  for (let page = 0; page < PAGES; page++) {
    const query = new URLSearchParams({
      user_id: login, quality_grade: "research,needs_id", taxon_id: goalsOf(challenge).flatMap(({ taxa }) => taxa).join(","),
      swlat: String(Math.min(...lats)), nelat: String(Math.max(...lats)), swlng: String(Math.min(...lons)), nelng: String(Math.max(...lons)),
      order_by: "id", order: "desc", per_page: String(PER_PAGE), fields: FIELDS,
      ...(finds.length > 0 && { id_below: String(finds.at(-1)!.id) }),
    });
    const response = await get(`${API}?${query}`);
    if (!response.ok) throw new Error(`iNaturalist answered ${response.status}`);
    const { results } = (await response.json()) as { results: LocalFind[] };
    finds.push(...results);
    if (results.length < PER_PAGE) break;
  }
  return finds;
}
