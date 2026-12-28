import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { play, type Outcome } from "@umwelt/game-core";
import { viewArea, type AreaView, type Country } from "../data/country";
import { turn } from "../data/pace";
import { ONLINE } from "../host";
import { toFind, usualRegion, type SavedFind, type ViewOf } from "./finds";
import { RECORDS_VERSION, UnknownPlayer, newlyConfirmed, readRecords, type Records } from "./inaturalist";

/** What the player chose on this device. Progress is not in here, because it follows from the finds. */
export interface Save {
  version: 2;
  /** The iNaturalist username, or empty in the practice world. */
  login: string;
  /** Pretend finds for trying the game without a username. */
  practice: SavedFind[];
}

/** What a visit to iNaturalist is doing or how it ended. */
export type Sync =
  | { state: "idle" }
  | { state: "reading"; login: string; done: number; all: number }
  | { state: "failed" | "unknown"; login: string };

/** A find with what it brought. */
export interface Celebration {
  find: SavedFind;
  outcome: Outcome;
}

const SAVE_KEY = "umwelt.game";
const RECORDS_KEY = "umwelt.records";
/** Coming back to the open app looks for new finds, but not more often than this. */
const REFRESH_MS = 5 * 60_000;
/** More finds than this at once are added without a show for each. */
const MOST_CELEBRATIONS = 5;

export function today(): string {
  const now = new Date();
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((part) => String(part).padStart(2, "0")).join("-");
}

function load(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null");
  } catch {
    return null;
  }
}

function store(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Private windows may refuse to store. The game then lasts until the page closes.
  }
}

/** Version 1 kept a start date and mixed practice with real finds. Only the choices are worth keeping. */
function readSave(country: Country): Save {
  const fresh: Save = { version: 2, login: "", practice: [] };
  const saved = load(SAVE_KEY) as Partial<Omit<Save, "version">> & { version: number } | null;
  if (saved?.version !== 1 && saved?.version !== 2) return fresh;
  const { login = "", practice = [] } = saved;
  return { version: 2, login, practice: practice.filter(({ taxon }) => country.positionOf.has(taxon)) };
}

function readCopy(country: Country, login: string): Records | null {
  const saved = load(RECORDS_KEY) as Records | null;
  // A later taxonomy may have dropped a taxon. Then everything is read again.
  return saved?.version === RECORDS_VERSION && saved.login === login && saved.finds.every(({ taxon }) => country.positionOf.has(taxon)) ? saved : null;
}

/** `region` is where the player is, or null when that is not known. */
export function useGame(country: Country, region: string | null) {
  const [save, setSave] = useState(() => readSave(country));
  const [records, setRecords] = useState(() => (save.login ? readCopy(country, save.login) : null));
  const [sync, setSync] = useState<Sync>({ state: "idle" });
  const [celebrations, setCelebrations] = useState<Celebration[]>([]);

  useEffect(() => store(SAVE_KEY, save), [save]);
  useEffect(() => store(RECORDS_KEY, records), [records]);
  const latest = useRef(records);
  latest.current = records;

  const viewOf: ViewOf = useMemo(() => {
    const cache = new Map<string, AreaView>();
    return (area) => {
      if (!cache.has(area)) cache.set(area, viewArea(country, area));
      return cache.get(area)!;
    };
  }, [country]);

  /** Works out what new finds bring on top of the ones before them. */
  const celebrate = useCallback((before: readonly SavedFind[], fresh: readonly SavedFind[]) => {
    const { outcomes } = play([...before, ...fresh].map((find) => toFind(country, viewOf, find)));
    const all = fresh.map((find, i) => ({ find, outcome: outcomes[before.length + i]! }));
    setCelebrations(all.slice(-MOST_CELEBRATIONS));
  }, [country, viewOf]);

  const visit = useRef<{ stop: () => void; at: number }>({ stop: () => {}, at: -Infinity });

  /** Reads the player's records from iNaturalist. The world of a new player opens once that worked. */
  const read = useCallback(async (login: string) => {
    visit.current.stop();
    const abort = new AbortController();
    visit.current = { stop: () => abort.abort(), at: Date.now() };
    setSync({ state: "reading", login, done: 0, all: 0 });
    const old = latest.current?.login === login ? latest.current : null;
    try {
      const next = await readRecords(country, login, old, {
        // The browser would otherwise repeat an answer for five minutes and hide new finds.
        get: async (url) => {
          await turn();
          return fetch(url, { signal: abort.signal, cache: "no-store" });
        },
        now: Date.now,
        onProgress: (done, all) => !abort.signal.aborted && setSync({ state: "reading", login, done, all }),
      });
      if (abort.signal.aborted) return;
      // Most visits bring nothing new. The same list then saves working out the whole game again.
      const same = old !== null && JSON.stringify(old.finds) === JSON.stringify(next.finds);
      setRecords(same ? { ...next, finds: old.finds } : next);
      setSave((save) => ({ ...save, login, practice: [] }));
      setSync({ state: "idle" });
      const fresh = old ? newlyConfirmed(country, old.finds, next.finds) : [];
      if (fresh.length > 0) celebrate(next.finds.filter((find) => !fresh.includes(find)), fresh);
    } catch (error) {
      if (!abort.signal.aborted) setSync({ state: error instanceof UnknownPlayer ? "unknown" : "failed", login });
    }
  }, [country, celebrate]);

  // Opening the app, or coming back to it, looks for new finds.
  useEffect(() => {
    if (!ONLINE || !save.login) return;
    const refresh = () => {
      if (document.visibilityState === "visible" && Date.now() - visit.current.at > REFRESH_MS) void read(save.login);
    };
    refresh();
    document.addEventListener("visibilitychange", refresh);
    return () => document.removeEventListener("visibilitychange", refresh);
  }, [save.login, read]);

  /** Leaves the player's world for the practice world. Nothing is lost, because iNaturalist has the records. */
  const leave = useCallback(() => {
    visit.current.stop();
    visit.current = { stop: () => {}, at: -Infinity };
    setRecords(null);
    setSync({ state: "idle" });
    setSave((save) => ({ ...save, login: "", practice: [] }));
  }, []);

  const practise = useCallback((fresh: SavedFind[]) => {
    celebrate(save.practice, fresh);
    setSave((save) => ({ ...save, practice: [...save.practice, ...fresh] }));
  }, [save.practice, celebrate]);

  const celebrated = useCallback(() => setCelebrations([]), []);

  const finds = save.login ? records?.finds ?? NONE : save.practice;
  /** The player's region. It decides what the game suggests, not what a find is worth. */
  const area = useMemo(() => region ?? usualRegion(finds) ?? "DE-BY", [region, finds]);
  const journey = useMemo(() => play(finds.map((find) => toFind(country, viewOf, find))), [country, viewOf, finds]);

  const unlocked = useMemo(
    () => new Set([...journey.unlocked].map((id) => country.positionOf.get(id)!)),
    [country, journey],
  );
  const found = useMemo(() => {
    const counts = new Map<number, number>();
    for (const id of journey.species) {
      for (let at = country.positionOf.get(id)!; at >= 0; at = country.file.taxa.parent[at]!) {
        counts.set(at, (counts.get(at) ?? 0) + 1);
      }
    }
    return counts;
  }, [country, journey]);

  return {
    area, login: save.login, finds, sync, celebrations,
    read, leave, practise, celebrated,
    viewOf, journey, unlocked, found,
  };
}

const NONE: SavedFind[] = [];

export type Game = ReturnType<typeof useGame>;
