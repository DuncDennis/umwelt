import type { Country } from "../data/country";
import type { SavedFind } from "./finds";

const HOST = "https://www.inaturalist.org";
const PER_PAGE = 200;
/** iNaturalist asks for about one request per second and small volumes. */
const PAGES = 5;
const PAUSE_MS = 1000;

const GERMANY = 7207;

/** iNaturalist's place ids of the German states. */
export const PLACES: Record<string, number> = {
  "DE-BW": 12870, "DE-BY": 12871, "DE-BE": 12872, "DE-BB": 9190, "DE-HB": 12873, "DE-HH": 12874,
  "DE-HE": 12875, "DE-NI": 13378, "DE-MV": 7852, "DE-NW": 12876, "DE-RP": 12877, "DE-SL": 12878,
  "DE-SN": 12879, "DE-ST": 12880, "DE-SH": 8247, "DE-TH": 12881,
};

export interface Observation {
  id: number;
  observed_on: string | null;
  quality_grade: "research" | "needs_id" | "casual";
  taxon: { id: number; ancestry: string | null } | null;
}

type Fetch = (url: string) => Promise<Response>;

async function read(login: string, place: number, get: Fetch, wait: () => Promise<void>) {
  const all: Observation[] = [];
  for (let page = 1; page <= PAGES; page++) {
    if (page > 1) await wait();
    const query = new URLSearchParams({
      place_id: String(place), per_page: String(PER_PAGE), page: String(page), order_by: "observed_on", order: "desc",
    });
    const response = await get(`${HOST}/observations/${encodeURIComponent(login)}.json?${query}`);
    if (!response.ok) throw new Error(`iNaturalist answered ${response.status}`);
    const batch = (await response.json()) as Observation[];
    all.push(...batch);
    if (batch.length < PER_PAGE) return { all, complete: true };
  }
  return { all, complete: false };
}

const pause = () => new Promise<void>((resolve) => setTimeout(resolve, PAUSE_MS));

export interface Synced {
  finds: SavedFind[];
  /** False when the player has more observations than one visit reads. */
  complete: boolean;
}

/** Reads a player's public observations in Germany. This needs no sign-in. */
export async function readObservations(
  country: Country,
  login: string,
  area: string,
  started: string,
  get: Fetch = (url) => fetch(url),
  wait = pause,
): Promise<Synced> {
  const home = await read(login, PLACES[area]!, get, wait);
  await wait();
  const whole = await read(login, GERMANY, get, wait);
  const atHome = new Set(home.all.map(({ id }) => id));
  const every = new Map([...whole.all, ...home.all].map((one) => [one.id, one]));
  const finds = [...every.values()].flatMap((one) => {
    const find = toSaved(country, one, atHome.has(one.id) ? area : null, started);
    return find ? [find] : [];
  });
  finds.sort((a, b) => a.on.localeCompare(b.on) || a.observation! - b.observation!);
  return { finds, complete: home.complete && whole.complete };
}

/** Null for observations that are not wild, not dated or not identified. */
export function toSaved(country: Country, one: Observation, area: string | null, started: string): SavedFind | null {
  if (one.quality_grade === "casual" || !one.taxon || !one.observed_on) return null;
  // Subspecies count as their species, and taxa we do not know as the closest parent that we do.
  const steps = [...(one.taxon.ancestry ?? "").split("/").map(Number), one.taxon.id];
  const taxon = steps.findLast((id) => country.positionOf.has(id));
  if (taxon === undefined) return null;
  const status = one.observed_on < started ? "before" : one.quality_grade === "research" ? "counts" : "waiting";
  return { taxon, on: one.observed_on, from: "inaturalist", observation: one.id, area, status };
}

/**
 * Adds what is new. A find that got confirmed or renamed since the last visit counts as new,
 * so that it is celebrated now. Observations that were deleted disappear.
 */
export function merge(saved: readonly SavedFind[], { finds, complete }: Synced): { finds: SavedFind[]; counting: number } {
  const incoming = new Map(finds.map((find) => [find.observation!, find]));
  const kept = saved.flatMap((find) => {
    if (find.from !== "inaturalist") return [find];
    const now = incoming.get(find.observation!);
    if (!now) return complete ? [] : [find];
    if (now.taxon !== find.taxon || now.status !== find.status) return [];
    incoming.delete(find.observation!);
    // The player may have moved to the state where this was found.
    return [now.area === null ? find : now];
  });
  const fresh = [...incoming.values()];
  const counting = fresh.filter(({ status }) => status === "counts");
  return {
    finds: [...kept, ...fresh.filter(({ status }) => status !== "counts"), ...counting],
    counting: counting.length,
  };
}
