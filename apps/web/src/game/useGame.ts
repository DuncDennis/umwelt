import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { forgetStandings } from "../challenges/standings";
import { unlock } from "@umwelt/game-core";
import { viewsOf, type Country } from "../data/country";
import { turn } from "../data/pace";
import type { Tags } from "../tags/tags";
import { ONLINE } from "../host";
import { checked, dropAccount, fromOldRecords, sameLogin, storeAccount, type Account, type OldRecords } from "./accounts";
import { countsOf, everyFind, newsOf, pathOf, type NewFind, type SavedFind } from "./finds";
import { UnknownPlayer, newFinds, readRecords } from "./inaturalist";

/** A pretend find. A real one has an observation id, and its account remembers which of those the player has not looked at. */
interface PracticeFind extends SavedFind {
  unseen?: true;
}

/** What the player chose on this device. What is unlocked is not in here, because it follows from the finds. */
interface Save {
  version: 3;
  /** The username of the open account, or empty in the practice world. */
  login: string;
  /** Pretend finds for trying the game without a username. */
  practice: PracticeFind[];
  /** The day on which every species was unlocked in the practice world. Missing while only the pretend finds count. */
  everything?: string;
}

/** What a visit to iNaturalist is doing or how it ended. */
export type Sync =
  | { state: "idle" }
  | { state: "reading"; login: string; done: number; all: number }
  | { state: "failed" | "unknown"; login: string };

const SAVE_KEY = "umwelt.game";
/** Until version 2, the records of the only account were here. */
const OLD_RECORDS_KEY = "umwelt.records";
/** Coming back to the open app looks for new finds, but not more often than this. */
const REFRESH_MS = 5 * 60_000;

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
  const saved = load(SAVE_KEY) as { version?: number; login?: string; practice?: PracticeFind[]; everything?: string } | null;
  if (![1, 2, 3].includes(saved?.version ?? 0)) return { version: 3, login: "", practice: [] };
  const { login = "", practice = [], everything } = saved!;
  return { version: 3, login, practice: practice.filter(({ taxon }) => country.positionOf.has(taxon)), ...(everything && { everything }) };
}

/** The accounts from the device, with the one of earlier versions if there is one. */
function firstAccounts(country: Country, stored: readonly Account[], login: string): Account[] {
  const accounts = stored.map((account) => checked(country, account));
  if (!login || accounts.some((account) => sameLogin(account.login, login))) return accounts;
  const old = load(OLD_RECORDS_KEY) as OldRecords | null;
  const known = old?.version === 5 && old.login === login;
  return [...accounts, known ? fromOldRecords(country, old) : { login, icon: null, records: null }];
}

export function useGame(country: Country, tags: Tags, stored: readonly Account[]) {
  const [save, setSave] = useState(() => readSave(country));
  const [accounts, setAccounts] = useState(() => firstAccounts(country, stored, save.login));
  const [sync, setSync] = useState<Sync>({ state: "idle" });
  /** Whether new finds came in whose page has not been shown yet. */
  const [arrived, setArrived] = useState(false);
  const { login, practice, everything } = save;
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
  const opened = useRef(login);
  opened.current = login;
  // Moves the account of earlier versions to the others. The old copy goes once the new one is safe.
  useEffect(() => {
    if (load(OLD_RECORDS_KEY) === null) return;
    void Promise.all(latest.current.map(storeAccount)).then((done) => done.every(Boolean) && localStorage.removeItem(OLD_RECORDS_KEY));
  }, []);

  const viewOf = useMemo(() => viewsOf(country), [country]);

  const pathsOf = useCallback(
    (finds: readonly SavedFind[]) => finds.map(({ taxon }) => pathOf(country, country.positionOf.get(taxon)!)),
    [country],
  );

  /** The visit to iNaturalist that is under way, and when each account was last asked for. */
  const visit = useRef<{ login: string; abort: AbortController } | null>(null);
  const visited = useRef(new Map<string, number>());
  /** The account that was opened during a visit to another one. Its own visit comes after that. */
  const waiting = useRef("");

  const stop = useCallback(() => {
    visit.current?.abort.abort();
    visit.current = null;
    setSync({ state: "idle" });
  }, []);

  /** Reads a player's records from iNaturalist. A player who is not on the device yet becomes a new account, and their world opens. */
  const read = useCallback(async (asked: string) => {
    visit.current?.abort.abort();
    const abort = new AbortController();
    visit.current = { login: asked, abort };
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
      if (abort.signal.aborted) return;
      visit.current = null;
      const fresh = old?.records ? newFinds(old.records.finds, records.finds) : [];
      const isOpen = !old || old.login === opened.current;
      const next: Account = { login: player.login, icon: player.icon_url, records, syncedAt: Date.now() };
      // The player may have looked at some during the visit.
      const now = old && latest.current.find((one) => one.login === old.login);
      const unseen = new Set([...(now?.unseen ?? []), ...fresh.map(({ observation }) => observation!)]);
      if (unseen.size > 0) next.unseen = records.finds.flatMap(({ observation }) => (unseen.has(observation!) ? observation! : []));
      if (!isOpen && (now?.arrived || fresh.length > 0)) next.arrived = true;
      visited.current.set(next.login, Date.now());
      // Most visits bring nothing new. The same list then saves working out the whole game again.
      if (old?.records && JSON.stringify(old.records.finds) === JSON.stringify(records.finds)) records.finds = old.records.finds;
      setAccounts((accounts) => (old ? accounts.map((one) => (one.login === old.login ? next : one)) : [...accounts, next]));
      if (isOpen) setSave((save) => ({ ...save, login: next.login }));
      setSync({ state: "idle" });
      if (old && old.login !== next.login) void dropAccount(old.login);
      void storeAccount(next);
      if (isOpen && fresh.length > 0) setArrived(true);
    } catch (error) {
      if (abort.signal.aborted) return;
      visit.current = null;
      setSync({ state: error instanceof UnknownPlayer ? "unknown" : "failed", login: asked });
    }
  }, [country]);

  const isDue = useCallback((login: string) => Date.now() - (visited.current.get(login) ?? -Infinity) > REFRESH_MS, []);
  // Opening the app or an account, or coming back to it, looks for new finds.
  useEffect(() => {
    if (!ONLINE || !login) return;
    const refresh = () => {
      if (document.visibilityState === "visible" && isDue(login) && !visit.current) void read(login);
    };
    if (visit.current) waiting.current = login;
    else refresh();
    document.addEventListener("visibilitychange", refresh);
    return () => document.removeEventListener("visibilitychange", refresh);
  }, [login, read, isDue]);
  useEffect(() => {
    if (sync.state === "reading" || !waiting.current) return;
    const next = waiting.current;
    waiting.current = "";
    if (next === login && isDue(next)) void read(next);
  }, [sync, login, read, isDue]);

  /** Opens the world of an account on the device, or the practice world. */
  const open = useCallback((login: string) => {
    // A visit to an account on the device goes on. One that would add an account ends, because it would open that one instead.
    const visiting = visit.current?.login;
    if (visiting === undefined || !latest.current.some((one) => sameLogin(one.login, visiting))) stop();
    setSave((save) => ({ ...save, login }));
    const account = latest.current.find((one) => one.login === login);
    setArrived(account?.arrived ?? false);
    if (!account?.arrived) return;
    const { arrived: _, ...shown } = account;
    setAccounts((accounts) => accounts.map((one) => (one.login === login ? shown : one)));
    void storeAccount(shown);
  }, [stop]);

  /** Deletes all that the device holds about a player. */
  const remove = useCallback((gone: string) => {
    // Otherwise the end of the visit would store the account again.
    if (visit.current && sameLogin(visit.current.login, gone)) stop();
    void dropAccount(gone);
    forgetStandings(gone);
    const left = latest.current.filter((one) => one.login !== gone);
    setAccounts(left);
    visited.current.delete(gone);
    if (gone === login) open(left[0]?.login ?? "");
  }, [login, open, stop]);

  /** All finds of the practice world. Those of an unlocked world are worked out, because storing thousands would fill the memory of the device. */
  const pretended = useMemo(() => {
    if (!everything) return practice;
    const picked = new Set(practice.map(({ taxon }) => taxon));
    return [...practice, ...everyFind(country, everything).filter(({ taxon }) => !picked.has(taxon))];
  }, [country, practice, everything]);
  const practise = useCallback((fresh: SavedFind[]) => {
    setSave((save) => ({ ...save, practice: [...save.practice, ...fresh.map((find) => ({ ...find, unseen: true as const }))] }));
    setArrived(true);
  }, []);
  /** Unlocks every species in the practice world, or leaves only the finds that were picked. There is no celebration, because it would list them all. */
  const unlockAll = useCallback((all: boolean) => setSave(({ everything: _, ...save }) => (all ? { ...save, everything: today() } : save)), []);
  const forgetPractice = useCallback(() => setSave(({ login }) => ({ version: 3, login, practice: [] })), []);

  const finds: readonly PracticeFind[] = login ? account?.records?.finds ?? NONE : pretended;
  const waitingFor = account?.unseen;
  /** The new finds at which the player has not looked yet, and what they brought. Those from iNaturalist and those from practice both come through here. */
  const news = useMemo(() => {
    const ids = new Set(waitingFor);
    const isNew = ({ observation, unseen }: PracticeFind) => unseen ?? (observation !== undefined && ids.has(observation));
    const fresh = finds.filter(isNew);
    return fresh.length === 0 ? NOTHING_NEW : newsOf(country, tags, finds.filter((find) => !isNew(find)), fresh);
  }, [country, tags, finds, waitingFor]);
  const announced = useCallback(() => setArrived(false), []);
  /** The player has looked at these new finds. */
  const see = useCallback((shown: readonly SavedFind[]) => {
    if (!login) {
      const taxa = new Set(shown.map(({ taxon }) => taxon));
      const isSeen = ({ unseen, taxon }: PracticeFind) => unseen && taxa.has(taxon);
      return setSave((save) => (save.practice.some(isSeen)
        ? { ...save, practice: save.practice.map((find) => (isSeen(find) ? (({ unseen: _, ...seen }) => seen)(find) : find)) }
        : save));
    }
    const ids = new Set(shown.map(({ observation }) => observation));
    const account = latest.current.find((one) => one.login === login);
    if (!account?.unseen?.some((id) => ids.has(id))) return;
    const next: Account = { ...account, unseen: account.unseen.filter((id) => !ids.has(id)) };
    setAccounts((accounts) => accounts.map((one) => (one.login === login ? next : one)));
    void storeAccount(next);
  }, [login]);

  const world = useMemo(() => unlock(pathsOf(finds)), [pathsOf, finds]);

  const unlocked = useMemo(
    () => new Set([...world.unlocked].map((id) => country.positionOf.get(id)!)),
    [country, world],
  );
  const found = useMemo(() => countsOf(country, [...world.species].map((id) => country.positionOf.get(id)!)), [country, world]);

  return {
    login, account, accounts, practice, allUnlocked: everything !== undefined, finds, sync, news, arrived: arrived && news.length > 0,
    read, open, remove, practise, unlockAll, forgetPractice, announced, see,
    viewOf, species: world.species, unlocked, found,
  };
}

const NONE: SavedFind[] = [];
const NOTHING_NEW: NewFind[] = [];

export type Game = ReturnType<typeof useGame>;
