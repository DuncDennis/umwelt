import { useCallback, useEffect, useMemo, useState } from "react";
import { PUBLIC_LIST } from "../host";
import type { Challenge } from "./challenges";
import { BadFile, idOf, readFile, unpack, type ChallengeFile } from "./format";
import { REGIONS } from "./land";

/** The public challenges that came with this version of the game. The list on the web replaces those with the same name and adds others. */
const own = import.meta.glob<unknown>("./files/*.json", { eager: true, import: "default" });
/** From easy to hard, as in issue 101. Others follow. */
const ORDER = ["vienna-forest", "on-the-doorstep", "six-habitats", "flower-visitors", "the-food-web", "night-shift", "travellers", "uninvited-guests", "secret-partners", "the-full-team"];

/** What the repository of the public challenges publishes: each file under its name. */
export type List = Record<string, unknown>;
export const INCLUDED: List = Object.fromEntries(Object.entries(own)
  .map(([path, file]) => [path.slice("./files/".length, -".json".length), file] as const)
  .sort(([a], [b]) => ORDER.indexOf(a) - ORDER.indexOf(b)));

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

const LIST_KEY = "umwelt.list";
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
const isList = (value: unknown): value is List => typeof value === "object" && value !== null && !Array.isArray(value);

/** A private challenge, which is all in its file. */
export const secretOf = (file: ChallengeFile): Challenge => ({ ...file, id: idOf(file), secret: true });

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

/** All challenges that the player sees: the public list, and the private ones on this device. */
export function useShelf() {
  const [list, setList] = useState<List>(() => {
    const before = load(LIST_KEY);
    return isList(before) ? before : {};
  });
  /** Whether the repository of the public challenges answered, so that one can be suggested there. */
  const [open, setOpen] = useState(false);
  const [kept, setKept] = useState(readKept);

  useEffect(() => {
    if (!PUBLIC_LIST) return;
    let current = true;
    void fetch(PUBLIC_LIST).then(async (response) => {
      const fresh: unknown = response.ok ? await response.json() : null;
      if (!current || !isList(fresh)) return;
      save(LIST_KEY, fresh);
      setOpen(true);
      // The same list again would make the map draw itself anew.
      setList((list) => (JSON.stringify(list) === JSON.stringify(fresh) ? list : fresh));
    }).catch(() => {
      // Then the list of the last visit stays.
    });
    return () => {
      current = false;
    };
  }, []);

  const shared = useMemo(() => readList({ ...INCLUDED, ...list }), [list]);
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
  return { shared, secret, open, keep, drop };
}
export type Shelf = ReturnType<typeof useShelf>;
