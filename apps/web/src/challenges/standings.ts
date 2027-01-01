import { useCallback, useState } from "react";
import { NOT_STARTED, type Standing } from "./Badge";
import type { Challenge, Progress } from "./challenges";

const KEY = "umwelt.badges";

/** By username and the id of the challenge. */
type Kept = Record<string, Record<string, Standing>>;

/** What a badge shows. */
export const standingFor = ({ needed }: Pick<Challenge, "needed">, { confirmed, waiting }: Pick<Progress, "confirmed" | "waiting">): Standing => ({
  confirmed: Math.min(1, confirmed / needed), found: Math.min(1, (confirmed + waiting) / needed), level: confirmed >= needed ? 1 : 0, levels: 1,
});

function readKept(): Kept {
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) ?? "null") as Kept | null;
    return kept && typeof kept === "object" ? kept : {};
  } catch {
    return {};
  }
}

/** How far a player was with each challenge when that was last read, so that the map shows the badges at once. */
export function useStandings(login: string) {
  const [kept, setKept] = useState(readKept);
  const report = useCallback((challenge: Challenge, progress: Progress) => {
    if (!login) return;
    // Another window may have written something since.
    const all = readKept();
    const next = { ...all, [login]: { ...all[login], [challenge.id]: standingFor(challenge, progress) } };
    setKept(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      // Without storage the badges last until the page closes.
    }
  }, [login]);
  const standingOf = useCallback((id: string): Standing => kept[login]?.[id] ?? NOT_STARTED, [kept, login]);
  return { standingOf, report };
}

/** Removes what is kept for an account. */
export function forgetStandings(login: string) {
  try {
    const { [login]: _, ...rest } = readKept();
    localStorage.setItem(KEY, JSON.stringify(rest));
  } catch {
    // Then nothing was kept either.
  }
}
