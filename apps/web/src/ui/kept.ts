import { useCallback, useState } from "react";

const kept = new Map<string, unknown>();

/** Like useState, but the value lasts until the app closes, also while another page shows. */
export function useKept<T>(name: string, start: T): [T, (next: T) => void] {
  const [value, setValue] = useState(() => (kept.has(name) ? (kept.get(name) as T) : start));
  const change = useCallback((next: T) => {
    kept.set(name, next);
    setValue(() => next);
  }, [name]);
  return [value, change];
}
