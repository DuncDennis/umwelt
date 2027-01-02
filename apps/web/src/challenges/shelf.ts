import { useCallback, useEffect, useMemo, useState } from "react";
import type { Challenge } from "./challenges";
import { BadFile, idOf, readFile, unpack, type ChallengeFile } from "./format";
import { REGIONS } from "./land";

/** The public challenges. Each is a file, and its name is the id. */
const own = import.meta.glob<unknown>("./files/*.json", { eager: true, import: "default" });
/** From easy to hard, as in issue 101. Others follow. */
const ORDER = ["vienna-forest", "on-the-doorstep", "six-habitats", "flower-visitors", "the-food-web", "night-shift", "travellers", "uninvited-guests", "secret-partners", "the-full-team"];
const placeIn = (id: string) => (ORDER.includes(id) ? ORDER.indexOf(id) : ORDER.length);

/** Files under their ids. */
export type List = Record<string, unknown>;
export const INCLUDED: List = Object.fromEntries(Object.entries(own)
  .map(([path, file]) => [path.slice("./files/".length, -".json".length), file] as const)
  .sort(([a], [b]) => placeIn(a) - placeIn(b)));

const isOnMap = (id: string) => REGIONS.some((region) => region === id || region.startsWith(`${id}-`));
/** Checks a challenge from a list or a link. It throws a BadFile as well if it names a region that is not on the map. */
export function playable(value: unknown): ChallengeFile {
  const file = readFile(value);
  if (!(file.regions ?? []).every(isOnMap)) throw new BadFile("A region is not on the map");
  return file;
}

/** A file that this version of the game cannot read is left out. It may be of a later format. */
export const readList = (list: List): Challenge[] => Object.entries(list).flatMap(([id, file]) => {
  try {
    return /^[a-z0-9-]{1,60}$/.test(id) ? { ...playable(file), id, secret: false } : [];
  } catch (error) {
    if (!(error instanceof BadFile)) throw error;
    return [];
  }
});

const KEPT_KEY = "umwelt.challenges";

function load(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null");
  } catch {
    return null;
  }
}
function save(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Without storage it lasts until the page closes.
  }
}
/** Until version 0.1.18, the progress of each player was stored. Now it follows from the finds. */
function forget(key: string) {
  try {
    localStorage.removeItem(key);
  } catch {
    // Then there is nothing to forget.
  }
}

/** A private challenge, which is all in its file. */
export const secretOf = (file: ChallengeFile): Challenge => ({ ...file, id: idOf(file), secret: true });

/** What the player has just made, with their username, if the game knows one, and the day. A private challenge in which nothing changed stays that of its maker. */
export function signed(file: ChallengeFile, from: Challenge | null, by: string, on: string): ChallengeFile {
  const { by: _, on: __, ...made } = file;
  if (from?.secret) {
    const { id: _, secret: __, ...before } = from;
    const { by: ___, on: ____, ...same } = before;
    if (JSON.stringify(same) === JSON.stringify(made)) return before;
  }
  return readFile({ ...made, ...(by && { by }), on });
}

/** A copy of any challenge under another name, made by the player. The names of places stay with the first one, so that the search leads there. */
export function copyOf({ id: _, secret: __, names: ___, ...file }: Challenge, title: string, by: string, on: string): ChallengeFile {
  return signed({ ...file, title }, null, by, on);
}

/** The challenges in a link. */
export const openCodes = (codes: readonly string[]): Promise<ChallengeFile[]> => Promise.all(codes.map(async (code) => playable(await unpack(code))));

const readKept = (): ChallengeFile[] => {
  const kept = load(KEPT_KEY);
  return Array.isArray(kept) ? kept.flatMap((file) => {
    try {
      return playable(file);
    } catch {
      return [];
    }
  }) : [];
};

const shared = readList(INCLUDED);

/** All challenges that the player sees: the public ones, and the private ones on this device. */
export function useShelf() {
  const [kept, setKept] = useState(readKept);
  useEffect(() => forget("umwelt.badges"), []);
  const secret = useMemo(() => kept.map(secretOf), [kept]);
  const change = useCallback((next: (kept: ChallengeFile[]) => ChallengeFile[]) => setKept((before) => {
    // Another window may have kept one since. Without storage there is only what this one knows.
    const now = next(load(KEPT_KEY) === null ? before : readKept());
    save(KEPT_KEY, now);
    return now;
  }), []);
  /** Keeps private challenges on this device. `instead` is the one that the first of them replaces. */
  const keep = useCallback((files: readonly ChallengeFile[], instead?: string) => change((kept) => {
    const ids = new Set([...files.map(idOf), instead]);
    return [...files, ...kept.filter((file) => !ids.has(idOf(file)))];
  }), [change]);
  const drop = useCallback((id: string) => change((kept) => kept.filter((file) => idOf(file) !== id)), [change]);
  return { shared, secret, keep, drop };
}
export type Shelf = ReturnType<typeof useShelf>;
