/**
 * A challenge as a file, and as a link that holds all of it. docs/challenges.md describes the format.
 * This file imports nothing, so that files can be checked with it outside of the game, too.
 */

export type Text = string | { en?: string; de?: string };
/** Latitude and longitude. */
export type Corner = readonly [number, number];

export interface GoalFile {
  /** Without a name, the goal has that of its first group or tag. */
  name?: Text;
  hint?: Text;
  /** A heading. Goals in a row with the same one stand together. */
  part?: Text;
  /** iNaturalist's ids. A species counts if it is one of them or in one of them. */
  taxa?: number[];
  /** Where to find these species in the data of the game, if that does not have one of `taxa`: it knows no tribes and no complexes. */
  shown?: number[];
  /** Species or groups in there that do not count after all. */
  not?: number[];
  /** A species has to have all of these tags of the game. */
  tags?: string[];
  /** One species for each tag of this layer is needed, instead of any species. */
  each?: "role" | "habitat";
  /** The id of the species on the picture. */
  picture?: number;
  /** The first and the last day on which a find has to be observed, such as 2027-05-01. Each can stand alone. */
  from?: string;
  to?: string;
}
export interface LevelFile {
  /** So many of the goals are needed. All of them without it. */
  goals?: number;
  /** So many different species are needed for each goal. One without it. */
  species?: number;
}
export interface ChallengeFile {
  format: 1;
  title: Text;
  about?: Text;
  tips?: { en?: string[]; de?: string[] };
  /** Who made it, if they want to be named. In a private one it is their username on iNaturalist. */
  by?: string;
  /** The day on which it was made, such as 2027-01-02. */
  on?: string;
  /** The name of a drawing of the game. It becomes the badge. */
  icon: string;
  /** One of these three says where finds count. Without them, all of Central Europe does. */
  border?: Corner[];
  circle?: [lat: number, lon: number, km: number];
  regions?: string[];
  /** Names that lead to its place, for villages that the place search does not know. In lower case. */
  names?: string[];
  levels: LevelFile[];
  goals: GoalFile[];
}

export const MOST = { title: 60, by: 40, about: 400, name: 80, hint: 200, tip: 240, tips: 8, goals: 30, taxa: 60, levels: 3, corners: 200, km: 300, regions: 40, names: 80 };
const ROLES = ["producer", "eater", "predator", "omnivore", "recycler", "parasite", "partner"];
const HABITATS = ["forest", "meadow", "freshwater", "wetland", "coast", "mountains", "rock", "town"];
const BADGES = ["poisonous", "venomous", "pollinator", "nocturnal", "migratory", "carnivorous", "threatened", "introduced"];
/** The names of all tags. tags.ts has to have the same ones, which a test makes sure of. */
export const TAG_NAMES: readonly string[] = [...ROLES, ...HABITATS, ...BADGES];

/** What is wrong with a file, for whoever wrote it. */
export class BadFile extends Error {}
const fail = (what: string): never => {
  throw new BadFile(what);
};
type Raw = Record<string, unknown>;
const isObject = (value: unknown): value is Raw => typeof value === "object" && value !== null && !Array.isArray(value);

/** Control characters, and those that turn the direction of a text around, have no place in a name. */
const words = (value: unknown, where: string, most: number): string => {
  const text = typeof value === "string" ? value.replace(/[\p{Cc}\p{Cf}\s]+/gu, " ").trim() : "";
  if (!text) fail(`${where} has no text`);
  return text.length > most ? fail(`${where} is longer than ${most} characters`) : text;
};
const text = (value: unknown, where: string, most: number): Text => {
  if (!isObject(value)) return words(value, where, most);
  const { en, de } = value;
  if (en === undefined && de === undefined) fail(`${where} has neither "en" nor "de"`);
  return { ...(en !== undefined && { en: words(en, where, most) }), ...(de !== undefined && { de: words(de, where, most) }) };
};
const list = <T>(value: unknown, where: string, most: number, read: (one: unknown, where: string) => T): T[] => {
  if (!Array.isArray(value) || value.length === 0) return fail(`${where} is not a list, or an empty one`);
  return value.length > most ? fail(`${where} has more than ${most} entries`) : value.map((one, i) => read(one, `${where}, entry ${i + 1}`));
};
const number = (value: unknown, where: string, least: number, most: number): number =>
  typeof value === "number" && value >= least && value <= most ? value : fail(`${where} is not a number from ${least} to ${most}`);
const whole = (value: unknown, where: string, least = 1, most = 1e9): number =>
  Number.isInteger(value) ? number(value, where, least, most) : fail(`${where} is not a whole number`);
const tag = (value: unknown, where: string): string => (TAG_NAMES.includes(value as string) ? (value as string) : fail(`${where} is not a tag of the game`));
const day = (value: unknown, where: string): string => {
  const is = typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().startsWith(value);
  return is ? value : fail(`${where} is not a day such as 2027-01-02`);
};
/** Whether a time range ends before it starts. Days as text are in the order of time. */
export const isBackwards = ({ from, to }: Pick<GoalFile, "from" | "to">): boolean => from !== undefined && to !== undefined && from > to;
/** Around Central Europe. About ten metres are exact enough. */
const exact = (value: number) => Math.round(value * 1e4) / 1e4;
const lat = (value: unknown, where: string) => exact(number(value, `${where}, latitude`, 40, 60));
const lon = (value: unknown, where: string) => exact(number(value, `${where}, longitude`, 0, 30));
/** Leaves out what is not there, so that the same challenge always gives the same text. */
const some = <K extends string, T>(key: K, value: unknown, read: (value: unknown) => T) => (value === undefined ? {} : { [key]: read(value) }) as { [_ in K]?: T };

function readGoal(value: unknown, where: string): GoalFile {
  if (!isObject(value)) return fail(`${where} is not a goal`);
  const ids = (key: string) => (value: unknown) => list(value, `${where}, ${key}`, MOST.taxa, (one, where) => whole(one, where));
  const goal: GoalFile = {
    ...some("name", value["name"], (one) => text(one, `${where}, name`, MOST.name)),
    ...some("hint", value["hint"], (one) => text(one, `${where}, hint`, MOST.hint)),
    ...some("part", value["part"], (one) => text(one, `${where}, part`, MOST.name)),
    ...some("taxa", value["taxa"], ids("taxa")),
    ...some("shown", value["shown"], ids("shown")),
    ...some("not", value["not"], ids("not")),
    ...some("tags", value["tags"], (one) => list(one, `${where}, tags`, 4, tag)),
    ...some("each", value["each"], (one) => (one === "role" || one === "habitat" ? one : fail(`${where}, each is neither "role" nor "habitat"`))),
    ...some("picture", value["picture"], (one) => whole(one, `${where}, picture`)),
    ...some("from", value["from"], (one) => day(one, `${where}, from`)),
    ...some("to", value["to"], (one) => day(one, `${where}, to`)),
  };
  if (isBackwards(goal)) fail(`${where} ends before it starts`);
  return goal.taxa || goal.tags || goal.each ? goal : fail(`${where} has neither taxa nor tags`);
}

/** Checks a challenge from outside and keeps only what belongs to the format. Throws a BadFile. */
export function readFile(value: unknown): ChallengeFile {
  if (!isObject(value)) return fail("This is not a challenge");
  if (value["format"] !== 1) fail("This is a format that the game does not know");
  const goals = list(value["goals"], "goals", MOST.goals, readGoal);
  const levels = list(value["levels"], "levels", MOST.levels, (level, where): LevelFile => {
    if (!isObject(level)) return fail(`${where} is not a level`);
    return {
      ...some("goals", level["goals"], (one) => whole(one, `${where}, goals`, 1, goals.length)),
      ...some("species", level["species"], (one) => whole(one, `${where}, species`, 1, 10_000)),
    };
  });
  const needs = levels.map(({ goals: needed = goals.length, species = 1 }) => [needed, species] as const);
  needs.forEach(([needed, species], i) => {
    const before = needs[i - 1];
    if (before && (needed < before[0] || species < before[1] || (needed === before[0] && species === before[1]))) fail(`Level ${i + 1} is not harder than the one before`);
  });
  if (["border", "circle", "regions"].filter((key) => value[key] !== undefined).length > 1) fail("Only one of border, circle and regions is possible");
  const tips = value["tips"];
  const some_tips = (key: "en" | "de") => (isObject(tips) ? some(key, tips[key], (all) => list(all, `tips, ${key}`, MOST.tips, (one, where) => words(one, where, MOST.tip))) : {});
  return {
    format: 1,
    title: text(value["title"], "title", MOST.title),
    ...some("about", value["about"], (one) => text(one, "about", MOST.about)),
    ...(isObject(tips) && { tips: { ...some_tips("en"), ...some_tips("de") } }),
    ...some("by", value["by"], (one) => words(one, "by", MOST.by)),
    ...some("on", value["on"], (one) => day(one, "on")),
    icon: words(value["icon"], "icon", 40),
    ...some("border", value["border"], (one) => {
      const corners = list(one, "border", MOST.corners, (corner, where): Corner => (Array.isArray(corner) && corner.length === 2 ? [lat(corner[0], where), lon(corner[1], where)] : fail(`${where} is not a corner`)));
      return corners.length < 3 ? fail("border has fewer than three corners") : corners;
    }),
    ...some("circle", value["circle"], (one): [number, number, number] =>
      Array.isArray(one) && one.length === 3 ? [lat(one[0], "circle"), lon(one[1], "circle"), number(one[2], "circle, kilometres", 0.5, MOST.km)] : fail("circle is not [latitude, longitude, kilometres]")),
    ...some("regions", value["regions"], (one) => list(one, "regions", MOST.regions, (region, where) => (typeof region === "string" && /^[A-Z]{2}(-[A-Z0-9]{1,3})?$/.test(region) ? region : fail(`${where} is not the id of a region`)))),
    ...some("names", value["names"], (one) => list(one, "names", MOST.names, (name, where) => words(name, where, MOST.name).toLowerCase())),
    levels,
    goals,
  };
}

/** A link longer than this is no challenge. */
const LONGEST = 16_000;
/** A short text can unpack to a huge one. */
const LARGEST = 100_000;

const through = (bytes: Uint8Array<ArrayBuffer>, step: CompressionStream | DecompressionStream) => new Blob([bytes]).stream().pipeThrough(step);

/** The challenge as letters, digits, - and _, for a link. */
export async function pack(file: ChallengeFile): Promise<string> {
  const bytes = new Uint8Array(await new Response(through(new TextEncoder().encode(JSON.stringify(file)), new CompressionStream("deflate-raw"))).arrayBuffer());
  return btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join("")).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

/** The challenge from its letters. Throws a BadFile, also if only a part of the link arrived. */
export async function unpack(code: string): Promise<ChallengeFile> {
  if (code.length > LONGEST) fail("The link is too long");
  let value: unknown;
  try {
    const bytes = Uint8Array.from(atob(code.replaceAll("-", "+").replaceAll("_", "/")), (letter) => letter.charCodeAt(0));
    const reader = through(bytes, new DecompressionStream("deflate-raw")).pipeThrough(new TextDecoderStream()).getReader();
    let text = "";
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      text += value;
      if (text.length > LARGEST) {
        void reader.cancel();
        throw new Error("Too large");
      }
    }
    value = JSON.parse(text);
  } catch {
    fail("The link is not complete");
  }
  return readFile(value);
}

/** What a link leads to: a challenge of the public list by its id, or private ones as a whole. */
export type Linked = { id: string } | { codes: string[] };
const PUBLIC = "challenge";
const PRIVATE = "private";

/** What follows the # of a link, or null if that is something else. Messengers may put words around the link. */
export function readLink(link: string): Linked | null {
  const [, kind, rest] = /(?:^|#|\s)(challenge|private)=([\w.-]+)/.exec(link) ?? [];
  if (!kind || !rest) return null;
  return kind === PUBLIC ? { id: rest } : { codes: rest.split(".").filter(Boolean) };
}
export const publicLink = (home: string, id: string) => `${home}#${PUBLIC}=${id}`;
export const privateLink = (home: string, codes: readonly string[]) => `${home}#${PRIVATE}=${codes.join(".")}`;

/** The same challenge has the same id on every device. It follows from all that the file says. */
export function idOf(file: ChallengeFile): string {
  let [a, b] = [0xdeadbeef, 0x41c6ce57];
  for (const letter of JSON.stringify(file)) {
    const code = letter.codePointAt(0)!;
    a = Math.imul(a ^ code, 2654435761);
    b = Math.imul(b ^ code, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return `private-${(4294967296 * (2097151 & b) + (a >>> 0)).toString(36)}`;
}
