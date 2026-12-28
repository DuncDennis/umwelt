import { isSpecies, type Country } from "../data/country";
import { licenceName } from "../data/photos";
import { hasSpecies, type SavedFind } from "./finds";

const API = "https://api.inaturalist.org/v2/observations";
const PER_PAGE = 200;
const HOUR_MS = 3_600_000;
/** After this long, everything is read again. It catches what the list of changes leaves out. */
const REREAD_MS = 7 * 24 * HOUR_MS;

/** iNaturalist's number for the rank of species. Subspecies and the like are lower. */
const SPECIES_LEVEL = 10;

/** iNaturalist's place ids of the countries on the map: Germany, then the others as in PLACES. */
const COUNTRIES = [7207, 8057, 7236, 8263, 8147, 8264, 7800, 8267, 7399, 8228];

/** iNaturalist's place ids of the regions on the map. */
export const PLACES: Record<string, number> = {
  "DE-BW": 12870, "DE-BY": 12871, "DE-BE": 12872, "DE-BB": 9190, "DE-HB": 12873, "DE-HH": 12874,
  "DE-HE": 12875, "DE-NI": 13378, "DE-MV": 7852, "DE-NW": 12876, "DE-RP": 12877, "DE-SL": 12878,
  "DE-SN": 12879, "DE-ST": 12880, "DE-SH": 8247, "DE-TH": 12881,
  AT: 8057, CH: 7236, LI: 8263, LU: 8147, CZ: 8264, PL: 7800, SK: 8267, HU: 7399, SI: 8228,
};
const REGION_AT = new Map(Object.entries(PLACES).map(([region, place]) => [place, region]));

export interface Observation {
  id: number;
  observed_on: string | null;
  updated_at: string;
  quality_grade: "research" | "needs_id" | "casual";
  taxon: { id: number; name: string; rank_level: number; ancestor_ids: number[] } | null;
  place_ids: number[] | null;
  place_guess: string | null;
  obscured: boolean;
  photos: { url: string | null; license_code: string | null }[];
}

const FIELDS =
  "(id:!t,observed_on:!t,updated_at:!t,quality_grade:!t,place_ids:!t,place_guess:!t,obscured:!t,photos:(url:!t,license_code:!t),taxon:(id:!t,name:!t,rank_level:!t,ancestor_ids:!t))";

/** Goes up when a copy holds more than before, such as more countries. Older copies are then read again. */
export const RECORDS_VERSION = 4;

/** A copy of a player's records. Reading them again from iNaturalist gives the same. */
export interface Records {
  version: typeof RECORDS_VERSION;
  login: string;
  /** In the order of their upload. */
  finds: SavedFind[];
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
 * Reads a player's public, wild and identified observations in Central Europe. This needs no sign-in.
 * With an earlier copy it asks only for what changed since. When the numbers then disagree,
 * something was deleted or no longer qualifies, and it reads everything again.
 */
export async function readRecords(country: Country, login: string, old: Records | null, connection: Connection): Promise<Records> {
  const { get, now, onProgress } = connection;
  const request = async (more: Record<string, string>) => {
    const query = new URLSearchParams({
      user_id: login, place_id: COUNTRIES.join(","), verifiable: "true", taxon_id: country.kingdoms.join(","),
      order_by: "id", order: "asc", per_page: String(PER_PAGE), fields: FIELDS, ...more,
    });
    const response = await get(`${API}?${query}`);
    if (response.status === 422 && (await response.text()).includes("Unknown user_id")) throw new UnknownPlayer(login);
    if (!response.ok) throw new Error(`iNaturalist answered ${response.status}`);
    return (await response.json()) as { total_results: number; results: Observation[] };
  };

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

  const collect = (into: Map<number, SavedFind>, observations: Observation[], changed: string | null) => {
    for (const one of observations) {
      const find = toSaved(country, one);
      if (find) into.set(one.id, find);
      if (changed === null || Date.parse(one.updated_at) > Date.parse(changed)) changed = one.updated_at;
    }
    return { finds: [...into.values()].sort((a, b) => a.observation! - b.observation!), changed };
  };

  if (old?.changed && old.login === login && now() - old.readAt < REREAD_MS) {
    // Changes may reach the search a little late, so the last hour is asked for again.
    const since = new Date(Date.parse(old.changed) - HOUR_MS).toISOString();
    const news = await readAll({ updated_since: since }, false);
    const next = collect(new Map(old.finds.map((find) => [find.observation!, find])), news, old.changed);
    const { total_results } = await request({ per_page: "1", fields: "(id:!t)" });
    if (total_results === next.finds.length) return { ...old, ...next };
  }
  const readAt = now();
  return { version: RECORDS_VERSION, login, readAt, ...collect(new Map(), await readAll({}, true), null) };
}

/** Null for observations that are not wild or not identified. */
export function toSaved(country: Country, one: Observation): SavedFind | null {
  if (one.quality_grade === "casual" || !one.taxon) return null;
  // Subspecies count as their species, and taxa we do not know as the closest parent that we do.
  const taxon = [...one.taxon.ancestor_ids, one.taxon.id].findLast((id) => country.positionOf.has(id));
  if (taxon === undefined) return null;
  const place = one.place_ids?.find((id) => REGION_AT.has(id));
  return {
    taxon,
    ...(one.taxon.rank_level <= SPECIES_LEVEL && !isSpecies(country, country.positionOf.get(taxon)!) && { unlisted: one.taxon.name }),
    on: one.observed_on,
    observation: one.id,
    area: place === undefined ? null : REGION_AT.get(place)!,
    confirmed: one.quality_grade === "research",
    ...(one.place_guess && { place: one.place_guess }),
    ...(one.obscured && { rough: true }),
    photos: one.photos.flatMap(({ url, license_code }) => (url ? { url, licence: licenceName(license_code) } : [])),
  };
}

/** The confirmed finds of a species on the map that were not there before, or were unconfirmed or something else. */
export function newlyConfirmed(country: Country, old: readonly SavedFind[], now: readonly SavedFind[]): SavedFind[] {
  const before = new Map(old.map((find) => [find.observation!, find]));
  return now.filter((find) => {
    const was = before.get(find.observation!);
    return find.confirmed && hasSpecies(country, find) && !(was?.confirmed && was.taxon === find.taxon);
  });
}
