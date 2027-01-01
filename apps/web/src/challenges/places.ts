import type { Challenge, Spot } from "./challenges";

/** Sends a request once it is its turn. */
export type Get = (url: string) => Promise<Response>;

/** Where the player looks for challenges. */
export interface Place {
  /** What was typed or picked. Null for the location of the device, and for the place of a challenge. */
  name: string | null;
  /** Set if a typed name belongs to a challenge. */
  challenge?: string;
  spot: Spot;
}

const KEY = "umwelt.place";
const HITS = 5;

/** The place from the last visit. */
export function keptPlace(): Place | null {
  try {
    const place = JSON.parse(localStorage.getItem(KEY) ?? "null") as Place | null;
    return Array.isArray(place?.spot) && place.spot.every(Number.isFinite) ? place : null;
  } catch {
    return null;
  }
}

export function keepPlace(place: Place): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(place));
  } catch {
    // Without storage the place lasts until the page closes.
  }
}

/** About a kilometre. More is not needed to find a challenge, so more is not kept either. */
export const roughly = ([lat, lon]: Spot): Spot => [Math.round(lat * 100) / 100, Math.round(lon * 100) / 100];

/** Asks the device where it is. The browser asks the player first. */
export const locate = (): Promise<Place> =>
  new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error("No location"));
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ name: null, spot: roughly([coords.latitude, coords.longitude]) }),
      reject,
      { maximumAge: 10 * 60_000, timeout: 15_000 },
    );
  });

/** Whether the player has allowed the location before, so that asking for it shows no question. */
export const mayLocate = (): Promise<boolean> =>
  Promise.resolve(navigator.permissions?.query({ name: "geolocation" })).then((status) => status?.state === "granted", () => false);

/** A typed place that belongs to a challenge, without asking anyone. */
export function knownPlace(typed: string, challenges: readonly Challenge[]): Place | null {
  const name = typed.trim().toLowerCase();
  const challenge = challenges.find(({ names }) => names?.includes(name));
  const corners = challenge?.border ?? (challenge?.circle && [challenge.circle]);
  if (!challenge || !corners) return null;
  const middle = (axis: 0 | 1) => corners.reduce((sum, corner) => sum + corner[axis], 0) / corners.length;
  return { name: typed.trim(), challenge: challenge.id, spot: roughly([middle(0), middle(1)]) };
}

/** The places that iNaturalist knows under a name. */
export async function searchPlaces(typed: string, get: Get): Promise<Place[]> {
  const response = await get(`https://api.inaturalist.org/v1/places/autocomplete?${new URLSearchParams({ q: typed.trim() })}`);
  if (!response.ok) throw new Error(`iNaturalist answered ${response.status}`);
  const { results } = (await response.json()) as { results: { display_name: string; location: string | null }[] };
  return results.flatMap(({ display_name: name, location }) => {
    const [lat, lon] = (location ?? "").split(",").map(Number);
    return Number.isFinite(lat) && Number.isFinite(lon) ? [{ name, spot: [lat!, lon!] as const }] : [];
  }).slice(0, HITS);
}
