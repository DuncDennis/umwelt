import { isSpecies, type Country } from "../data/country";
import { licenceName } from "../data/photos";
import PLACES from "../data/place-ids.json";
import type { OtherFind, SavedFind } from "./finds";

const API = "https://api.inaturalist.org/v2/observations";
const USERS = "https://api.inaturalist.org/v2/users";
const PER_PAGE = 200;
const HOUR_MS = 3_600_000;
/** After this long, everything is read again. It catches what the list of changes leaves out. */
const REREAD_MS = 7 * 24 * HOUR_MS;

/** The region with each of iNaturalist's place ids, and the country for places where the state is not known. */
const REGION_AT = new Map(Object.entries(PLACES.areas).map(([region, place]) => [place, region]));
const COUNTRY_AT = new Map(Object.entries(PLACES.countries).map(([one, place]) => [place, one]));

export interface Player {
  /** The username as iNaturalist writes it. */
  login: string;
  /** Address of the profile picture. */
  icon_url: string | null;
}

export interface Observation {
  id: number;
  observed_on: string | null;
  updated_at: string;
  taxon: { id: number; name: string; ancestor_ids: number[] };
  /** Latitude and longitude with a comma between them. Null when it is private. */
  location: string | null;
  place_ids: number[] | null;
  place_guess: string | null;
  obscured: boolean;
  photos: { url: string | null; license_code: string | null }[];
  /** Some old recordings lie on SoundCloud and have no address. */
  sounds: { file_url: string | null; license_code: string | null; hidden: boolean }[];
  user: Player;
}

const PLAYER = "user:(login:!t,icon_url:!t)";
const FIELDS =
  `(id:!t,observed_on:!t,updated_at:!t,location:!t,place_ids:!t,place_guess:!t,obscured:!t,photos:(url:!t,license_code:!t),sounds:(file_url:!t,license_code:!t,hidden:!t),taxon:(id:!t,name:!t,ancestor_ids:!t),${PLAYER})`;

/** Goes up when a copy holds more than before, such as the coordinates. Older copies are then read again. */
export const RECORDS_VERSION = 8;

/** A copy of a player's records. Reading them again from iNaturalist gives the same. */
export interface Records {
  version: typeof RECORDS_VERSION;
  /** The finds of species on the map, in the order of their upload. */
  finds: SavedFind[];
  /** The finds of other species. Challenges count them, and they help to notice when something was deleted. */
  others: OtherFind[];
  /** The latest change that is included, on the clock of iNaturalist. */
  changed: string | null;
  /** When everything was last read, in milliseconds. */
  readAt: number;
}

export class UnknownPlayer extends Error {}

export interface Connection {
  /** Sends a request once it is its turn. */
  get: (url: string) => Promise<Response>;
  now: () => number;
  /** Called after each page with the number of records read so far and the number to read. */
  onProgress: (done: number, all: number) => void;
}

/**
 * Reads a player's public observations in Central Europe that the community has confirmed to be of a species.
 * This needs no sign-in. With an earlier copy it asks only for what changed since. When the numbers then disagree,
 * something was deleted or no longer qualifies, and it reads everything again.
 */
export async function readRecords(country: Country, login: string, old: Records | null, connection: Connection): Promise<{ player: Player; records: Records }> {
  const { get, now, onProgress } = connection;
  const ask = async (query: Record<string, string>) => {
    const response = await get(`${API}?${new URLSearchParams({ user_id: login, ...query })}`);
    if (response.status === 422 && (await response.text()).includes("Unknown user_id")) throw new UnknownPlayer(login);
    if (!response.ok) throw new Error(`iNaturalist answered ${response.status}`);
    return (await response.json()) as { total_results: number; results: Observation[] };
  };
  const request = (more: Record<string, string>) =>
    ask({
      place_id: Object.values(PLACES.countries).join(","), taxon_id: country.kingdoms.join(","), quality_grade: "research", hrank: "species",
      order_by: "id", order: "asc", per_page: String(PER_PAGE), fields: FIELDS, ...more,
    });

  const readAll = async (more: Record<string, string>, report: boolean) => {
    const all: Observation[] = [];
    let total = 0;
    for (;;) {
      const last = all.at(-1);
      const page = await request(last ? { ...more, id_above: String(last.id) } : more);
      if (!last) total = page.total_results;
      all.push(...page.results);
      if (report) onProgress(all.length, Math.max(total, all.length));
      if (page.results.length < PER_PAGE) return all;
    }
  };

  const collect = (into: Map<number, SavedFind | OtherFind>, observations: Observation[], changed: string | null) => {
    for (const one of observations) {
      into.set(one.id, toSaved(country, one) ?? toOther(one));
      if (changed === null || Date.parse(one.updated_at) > Date.parse(changed)) changed = one.updated_at;
    }
    const all = [...into].sort(([a], [b]) => a - b).map(([, find]) => find);
    return { finds: all.filter((find): find is SavedFind => !("groups" in find)), others: all.filter((find) => "groups" in find), changed };
  };

  if (old?.changed && now() - old.readAt < REREAD_MS) {
    // Changes may reach the search a little late, so the last hour is asked for again.
    const since = new Date(Date.parse(old.changed) - HOUR_MS).toISOString();
    const news = await readAll({ updated_since: since }, false);
    const before = new Map<number, SavedFind | OtherFind>([...old.finds, ...old.others].map((find) => [find.observation!, find]));
    const next = collect(before, news, old.changed);
    const { total_results, results } = await request({ per_page: "1", fields: `(id:!t,${PLAYER})` });
    if (total_results === next.finds.length + next.others.length && results[0]) return { player: results[0].user, records: { ...old, ...next } };
  }
  const readAt = now();
  const all = await readAll({}, true);
  // Without a single record that counts, any other observation tells the name and the picture.
  const player = all[0]?.user ?? (await ask({ per_page: "1", fields: `(id:!t,${PLAYER})` })).results[0]?.user ?? { login, icon_url: null };
  return { player, records: { version: RECORDS_VERSION, readAt, ...collect(new Map(), all, null) } };
}

/** Asks only who a player is. */
export async function readPlayer(login: string, get: Connection["get"]): Promise<Player> {
  const response = await get(`${USERS}/${encodeURIComponent(login)}?${new URLSearchParams({ fields: "(login:!t,icon_url:!t)" })}`);
  if (response.status === 404) throw new UnknownPlayer(login);
  if (!response.ok) throw new Error(`iNaturalist answered ${response.status}`);
  const [player] = ((await response.json()) as { results: Player[] }).results;
  // It takes a number for the id of a player.
  if (player?.login.toLowerCase() !== login.toLowerCase()) throw new UnknownPlayer(login);
  return player!;
}

/** The region of an observation, or the country if the state is not known. */
export function areaOf({ place_ids }: Pick<Observation, "place_ids">): string | null {
  const at = (areas: ReadonlyMap<number, string>) => place_ids?.flatMap((id) => areas.get(id) ?? [])[0];
  return at(REGION_AT) ?? at(COUNTRY_AT) ?? null;
}

export function spotOf({ location }: Pick<Observation, "location">): readonly [number, number] | null {
  const [lat, lon] = (location ?? "").split(",").map(Number);
  return location && Number.isFinite(lat) && Number.isFinite(lon) ? [lat!, lon!] : null;
}

const toOther = (one: Observation): OtherFind => {
  const [spot, photo] = [spotOf(one), one.photos.find(({ url }) => url)?.url];
  const { id, name, ancestor_ids } = one.taxon;
  return { taxon: id, name, groups: ancestor_ids.filter((group) => group !== id), on: one.observed_on, observation: one.id, area: areaOf(one), ...(spot && { spot }), ...(photo && { photo }) };
};

/** Null for a species that is not on the map. */
export function toSaved(country: Country, one: Observation): SavedFind | null {
  // Subspecies count as their species.
  const taxon = [...one.taxon.ancestor_ids, one.taxon.id].findLast((id) => country.positionOf.has(id));
  if (taxon === undefined || !isSpecies(country, country.positionOf.get(taxon)!)) return null;
  const sounds = one.sounds.flatMap(({ file_url: url, license_code, hidden }) => (url && !hidden ? { url, licence: licenceName(license_code) } : []));
  const spot = spotOf(one);
  return {
    taxon,
    on: one.observed_on,
    observation: one.id,
    area: areaOf(one),
    ...(one.place_guess && { place: one.place_guess }),
    ...(one.obscured && { rough: true }),
    ...(spot && { spot }),
    photos: one.photos.flatMap(({ url, license_code }) => (url ? { url, licence: licenceName(license_code) } : [])),
    ...(sounds.length > 0 && { sounds }),
  };
}

/** The finds that were not there before, or were of another species. */
export function newFinds(old: readonly SavedFind[], now: readonly SavedFind[]): SavedFind[] {
  const before = new Map(old.map(({ observation, taxon }) => [observation, taxon]));
  return now.filter(({ observation, taxon }) => before.get(observation) !== taxon);
}
