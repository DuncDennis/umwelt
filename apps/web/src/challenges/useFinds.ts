import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Country } from "../data/country";
import { turn } from "../data/pace";
import type { Game } from "../game/useGame";
import { ONLINE } from "../host";
import { confirmedFinds, readWaiting, type Found } from "./challenges";

const get = async (url: string) => {
  await turn();
  return fetch(url, { cache: "no-store" });
};

const NOTHING: readonly Found[] = [];
/** The waiting finds of each player that were read last, so that coming back to the page does not start without them. */
export const lastRead = new Map<string, readonly Found[]>();

/**
 * All finds of the player. The confirmed ones are on the device. Those that wait are read when the page opens, and when
 * the player comes back to the app. Nothing about challenges is stored, because all of it follows from the finds.
 */
export function useFinds(country: Country, { login, finds, account, read: readConfirmed }: Game) {
  const [waiting, setWaiting] = useState(() => ({ login, finds: lastRead.get(login) ?? NOTHING }));
  const [state, setState] = useState<"reading" | "failed" | "read">("read");
  const latest = useRef(0);
  const read = useCallback(async () => {
    const mine = ++latest.current;
    setWaiting({ login, finds: lastRead.get(login) ?? NOTHING });
    setState("read");
    if (!ONLINE || !login) return;
    setState("reading");
    try {
      const finds = await readWaiting(country, login, get);
      lastRead.set(login, finds);
      if (mine !== latest.current) return;
      setWaiting({ login, finds });
      setState("read");
    } catch {
      if (mine === latest.current) setState("failed");
    }
  }, [country, login]);
  useEffect(() => {
    void read();
    const again = () => document.visibilityState === "visible" && void read();
    document.addEventListener("visibilitychange", again);
    return () => {
      latest.current++;
      document.removeEventListener("visibilitychange", again);
    };
  }, [read]);

  const others = account?.records?.others;
  const all = useMemo(() => {
    const confirmed = confirmedFinds(country, finds, login ? others ?? [] : []);
    if (waiting.login !== login) return confirmed;
    // One that was confirmed in the meantime is in both.
    const ids = new Set(confirmed.map(({ id }) => id));
    return [...confirmed, ...waiting.finds.filter(({ id }) => !ids.has(id))];
  }, [country, finds, others, waiting, login]);
  /** Asks for the confirmed finds as well. */
  const refresh = useCallback(() => {
    void read();
    if (ONLINE && login) void readConfirmed(login);
  }, [read, readConfirmed, login]);
  return { finds: all, state, refresh };
}
