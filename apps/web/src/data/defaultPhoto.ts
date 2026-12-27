import { ONLINE } from "../host";
import { turn } from "./pace";
import { licenceName, type OnlinePhoto } from "./photos";

const API = "https://api.inaturalist.org/v2/taxa";
const FIELDS = "(id:!t,default_photo:(id:!t,url:!t,license_code:!t,attribution:!t,attribution_name:!t))";
/** The API takes this many taxa at once. */
const MOST = 30;
/** Taxa that are asked for within this time share a request. */
const GATHER_MS = 60;

const KEY = "umwelt.photos";
/** iNaturalist sometimes chooses another photo, so the copy on the device does not last forever. */
const KEEP_MS = 30 * 24 * 3_600_000;

interface TaxonAnswer {
  id: number;
  default_photo: { id: number; url: string | null; license_code: string | null; attribution: string; attribution_name?: string | null } | null;
}

interface Copy {
  since: number;
  /** By taxon id. */
  photos: Record<number, OnlinePhoto>;
}

let copy: Copy | null = null;

function readCopy(): Copy {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null") as Copy | null;
    if (saved && Date.now() - saved.since < KEEP_MS) return saved;
  } catch {
    // Without a copy, the photos are asked for again.
  }
  return { since: Date.now(), photos: {} };
}

function writeCopy() {
  try {
    localStorage.setItem(KEY, JSON.stringify(copy));
  } catch {
    // Private windows may refuse to store.
  }
}

export function toDefaultPhoto({ default_photo: photo }: TaxonAnswer): OnlinePhoto | null {
  if (!photo?.url) return null;
  return {
    url: photo.url,
    licence: licenceName(photo.license_code),
    author: photo.attribution_name || photo.attribution,
    source: `https://www.inaturalist.org/photos/${photo.id}`,
  };
}

interface Waiting {
  resolve: (photo: OnlinePhoto | null) => void;
  reject: (reason: unknown) => void;
}
const queue = new Map<number, Waiting>();
const asked = new Map<number, Promise<OnlinePhoto | null>>();
let busy = false;

async function work() {
  busy = true;
  await new Promise((resolve) => setTimeout(resolve, GATHER_MS));
  while (queue.size > 0) {
    await turn();
    // What was asked for last is what the player looks at now.
    const batch = [...queue].slice(-MOST);
    for (const [taxon] of batch) queue.delete(taxon);
    try {
      const query = new URLSearchParams({ per_page: String(MOST), fields: FIELDS });
      const response = await fetch(`${API}/${batch.map(([taxon]) => taxon).join(",")}?${query}`);
      if (!response.ok) throw new Error(`iNaturalist answered ${response.status}`);
      const { results } = (await response.json()) as { results: TaxonAnswer[] };
      const photos = new Map(results.map((one) => [one.id, toDefaultPhoto(one)]));
      for (const [taxon, { resolve }] of batch) {
        const photo = photos.get(taxon) ?? null;
        if (photo) copy!.photos[taxon] = photo;
        resolve(photo);
      }
      writeCopy();
    } catch (error) {
      for (const [taxon, { reject }] of batch) {
        asked.delete(taxon);
        reject(error);
      }
    }
  }
  busy = false;
}

/** The photo that iNaturalist shows first for a taxon. Null when it has none. Rejects without a connection. */
export function defaultPhoto(taxon: number): Promise<OnlinePhoto | null> {
  if (!ONLINE) return Promise.resolve(null);
  copy ??= readCopy();
  const known = copy.photos[taxon];
  if (known) return Promise.resolve(known);
  let answer = asked.get(taxon);
  const waiting = queue.get(taxon);
  if (waiting) {
    // Asked for again, so it is on the screen now and goes to the front.
    queue.delete(taxon);
    queue.set(taxon, waiting);
  }
  if (!answer) {
    answer = new Promise((resolve, reject) => queue.set(taxon, { resolve, reject }));
    asked.set(taxon, answer);
    if (!busy) void work();
  }
  return answer;
}

/** Asks for the photos of many taxa ahead of time. Whatever the player looks at meanwhile still goes first. */
export function prepareDefaultPhotos(taxa: Iterable<number>) {
  for (const taxon of taxa) defaultPhoto(taxon).catch(() => {});
}
