import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { play, type Outcome } from "@umwelt/game-core";
import { viewsOf, type Country } from "../data/country";
import { turn } from "../data/pace";
import { ONLINE } from "../host";
import { checked, dropAccount, fromOldRecords, sameLogin, storeAccount, type Account, type OldRecords } from "./accounts";
import { toFind, type SavedFind } from "./finds";
import { UnknownPlayer, newFinds, readRecords } from "./inaturalist";

/** What the player chose on this device. Progress is not in here, because it follows from the finds. */
interface Save {
  version: 3;
  /** The username of the open account, or empty in the practice world. */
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
/** Until version 2, the records of the only account were here. */
const OLD_RECORDS_KEY = "umwelt.records";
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

/** Version 1 kept a start date and mixed practice with real finds. Only the choices are worth keeping. */
function readSave(country: Country): Save {
  const saved = load(SAVE_KEY) as { version?: number; login?: string; practice?: SavedFind[] } | null;
  if (![1, 2, 3].includes(saved?.version ?? 0)) return { version: 3, login: "", practice: [] };
  const { login = "", practice = [] } = saved!;
  return { version: 3, login, practice: practice.filter(({ taxon }) => country.positionOf.has(taxon)) };
}

/** The accounts from the device, with the one of earlier versions if there is one. */
function firstAccounts(country: Country, stored: readonly Account[], login: string): Account[] {
  const accounts = stored.map((account) => checked(country, account));
  if (!login || accounts.some((account) => sameLogin(account.login, login))) return accounts;
  const old = load(OLD_RECORDS_KEY) as OldRecords | null;
  const known = old?.version === 5 && old.login === login;
  return [...accounts, known ? fromOldRecords(country, old) : { login, icon: null, records: null }];
}

export function useGame(country: Country, stored: readonly Account[]) {
  const [save, setSave] = useState(() => readSave(country));
  const [accounts, setAccounts] = useState(() => firstAccounts(country, stored, save.login));
  const [sync, setSync] = useState<Sync>({ state: "idle" });
  const [celebrations, setCelebrations] = useState<Celebration[]>([]);
  const { login, practice } = save;
  const account = accounts.find((one) => one.login === login) ?? null;

  useEffect(() => {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(save));
    } catch {
      // Private windows may refuse to store. The game then lasts until the page closes.
    }
  }, [save]);
  const latest = useRef(accounts);
  latest.current = accounts;
  // Moves the account of earlier versions to the others. The old copy goes once the new one is safe.
  useEffect(() => {
    if (load(OLD_RECORDS_KEY) === null) return;
    void Promise.all(latest.current.map(storeAccount)).then((done) => done.every(Boolean) && localStorage.removeItem(OLD_RECORDS_KEY));
  }, []);

  const viewOf = useMemo(() => viewsOf(country), [country]);

  /** Works out what new finds bring on top of the ones before them. */
  const celebrate = useCallback((before: readonly SavedFind[], fresh: readonly SavedFind[]) => {
    const { outcomes } = play([...before, ...fresh].map((find) => toFind(country, viewOf, find)));
    const all = fresh.map((find, i) => ({ find, outcome: outcomes[before.length + i]! }));
    setCelebrations(all.slice(-MOST_CELEBRATIONS));
  }, [country, viewOf]);

  /** The visit to iNaturalist that is under way, and when each account was last asked for. */
  const visit = useRef<AbortController | null>(null);
  const visited = useRef(new Map<string, number>());

  const stop = useCallback(() => {
    visit.current?.abort();
    visit.current = null;
    setSync({ state: "idle" });
  }, []);

  /** Reads a player's records from iNaturalist and then opens their world. An unknown player becomes a new account. */
  const read = useCallback(async (asked: string) => {
    visit.current?.abort();
    const abort = new AbortController();
    visit.current = abort;
    const old = latest.current.find((one) => sameLogin(one.login, asked)) ?? null;
    if (old) visited.current.set(old.login, Date.now());
    setSync({ state: "reading", login: asked, done: 0, all: 0 });
    try {
      const { player, records } = await readRecords(country, asked, old?.records ?? null, {
        // The browser would otherwise repeat an answer for five minutes and hide new finds.
        get: async (url) => {
          await turn();
          return fetch(url, { signal: abort.signal, cache: "no-store" });
        },
        now: Date.now,
        onProgress: (done, all) => !abort.signal.aborted && setSync({ state: "reading", login: asked, done, all }),
      });
      const next: Account = { login: player.login, icon: player.icon_url, records };
      if (abort.signal.aborted) return;
      visit.current = null;
      visited.current.set(next.login, Date.now());
      // Most visits bring nothing new. The same list then saves working out the whole game again.
      if (old?.records && JSON.stringify(old.records.finds) === JSON.stringify(records.finds)) records.finds = old.records.finds;
      setAccounts((accounts) => (old ? accounts.map((one) => (one.login === old.login ? next : one)) : [...accounts, next]));
      setSave((save) => ({ ...save, login: next.login }));
      setSync({ state: "idle" });
      if (old && old.login !== next.login) void dropAccount(old.login);
      void storeAccount(next);
      const fresh = old?.records ? newFinds(old.records.finds, records.finds) : [];
      if (fresh.length > 0) celebrate(records.finds.filter((find) => !fresh.includes(find)), fresh);
    } catch (error) {
      if (abort.signal.aborted) return;
      visit.current = null;
      setSync({ state: error instanceof UnknownPlayer ? "unknown" : "failed", login: asked });
    }
  }, [country, celebrate]);

  // Opening the app or an account, or coming back to it, looks for new finds.
  useEffect(() => {
    if (!ONLINE || !login) return;
    const refresh = () => {
      const due = Date.now() - (visited.current.get(login) ?? -Infinity) > REFRESH_MS;
      if (document.visibilityState === "visible" && due && !visit.current) void read(login);
    };
    refresh();
    document.addEventListener("visibilitychange", refresh);
    return () => document.removeEventListener("visibilitychange", refresh);
  }, [login, read]);

  /** Opens the world of an account on the device, or the practice world. */
  const open = useCallback((login: string) => {
    stop();
    // What was not shown yet belongs to the world that closes.
    setCelebrations([]);
    setSave((save) => ({ ...save, login }));
  }, [stop]);

  /** Deletes all that the device holds about a player. */
  const remove = useCallback((gone: string) => {
    void dropAccount(gone);
    const left = latest.current.filter((one) => one.login !== gone);
    setAccounts(left);
    visited.current.delete(gone);
    if (gone === login) open(left[0]?.login ?? "");
  }, [login, open]);

  const practise = useCallback((fresh: SavedFind[]) => {
    celebrate(practice, fresh);
    setSave((save) => ({ ...save, practice: [...save.practice, ...fresh] }));
  }, [practice, celebrate]);
  const forgetPractice = useCallback(() => setSave((save) => ({ ...save, practice: [] })), []);

  const celebrated = useCallback(() => setCelebrations([]), []);

  const finds = login ? account?.records?.finds ?? NONE : practice;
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
    login, account, accounts, practice, finds, sync, celebrations,
    read, open, remove, practise, forgetPractice, celebrated,
    viewOf, journey, species: journey.species, unlocked, found,
  };
}

const NONE: SavedFind[] = [];

export type Game = ReturnType<typeof useGame>;
