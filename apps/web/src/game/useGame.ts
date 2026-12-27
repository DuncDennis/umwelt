import { useCallback, useMemo, useState } from "react";
import { play, type Find } from "@umwelt/game-core";
import { viewArea, type AreaView, type Country } from "../data/country";
import { toFind, type SavedFind, type ViewOf } from "./finds";

export interface Save {
  version: 1;
  /** The player's state. */
  area: string;
  /** The day the journey started. */
  started: string;
  login: string;
  finds: SavedFind[];
}

const KEY = "umwelt.game";

export function today(): string {
  const now = new Date();
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((part) => String(part).padStart(2, "0")).join("-");
}

function read(country: Country): Save {
  const fresh: Save = { version: 1, area: "DE-BY", started: today(), login: "", finds: [] };
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null") as Save | null;
    if (saved?.version !== 1) return fresh;
    // A later taxonomy may have dropped a taxon.
    return { ...fresh, ...saved, finds: saved.finds.filter(({ taxon }) => country.positionOf.has(taxon)) };
  } catch {
    return fresh;
  }
}

export function useGame(country: Country) {
  const [save, setSave] = useState(() => read(country));

  const update = useCallback((change: Partial<Save>) => {
    setSave((old) => {
      const next = { ...old, ...change };
      try {
        localStorage.setItem(KEY, JSON.stringify(next));
      } catch {
        // Private windows may refuse to store. The game then lasts until the page closes.
      }
      return next;
    });
  }, []);

  const viewOf: ViewOf = useMemo(() => {
    const cache = new Map<string, AreaView>();
    return (area) => {
      if (!cache.has(area)) cache.set(area, viewArea(country, area));
      return cache.get(area)!;
    };
  }, [country]);

  const finds: Find[] = useMemo(
    () => save.finds.map((find) => toFind(country, viewOf, find)),
    [country, viewOf, save.finds],
  );
  const journey = useMemo(() => play(finds), [finds]);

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

  return { save, update, viewOf, journey, unlocked, found };
}

export type Game = ReturnType<typeof useGame>;
