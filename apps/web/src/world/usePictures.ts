import { useCallback, useEffect, useRef, useState } from "react";
import { tilesOf, type Tile } from "../hex/FacetPhoto";
import { useApp } from "../ui/app";

/** Pictures that arrive within this time are drawn together. */
const GATHER_MS = 150;
/** Pictures of species that were not found load this many at a time. */
const AT_ONCE = 12;

/**
 * The pictures of species, loaded when they are first asked for and null until then. `loaded` changes when more have
 * arrived. A new drawing would cut a zoom short, so pictures that arrive while the map moves wait for its end.
 * Pictures of species that were not found, which only the test button leads to, wait until `load` is called after a
 * drawing. `forget` drops those that still wait.
 */
export function usePictures(moving: boolean, found: ReadonlyMap<number, number>) {
  const { country, photos } = useApp();
  const pictures = useRef(new Map<string, Tile[] | null>());
  const gathering = useRef(0);
  /** Most important last. */
  const waiting = useRef<(() => Promise<void>)[]>([]);
  const loading = useRef(0);
  const [arrived, setArrived] = useState(0);
  const [loaded, setLoaded] = useState(0);
  useEffect(() => {
    if (!moving) setLoaded(arrived);
  }, [moving, arrived]);
  useEffect(() => () => clearTimeout(gathering.current), []);

  const pictureOf = useCallback((species: number, rings: number): Tile[] | null => {
    const key = `${species}/${rings}`;
    const own = found.has(species);
    const start = () => {
      pictures.current.set(key, null);
      return tilesOf(country, photos, species, rings, !own).then(
        (tiles) => {
          pictures.current.set(key, tiles);
          gathering.current ||= window.setTimeout(() => {
            gathering.current = 0;
            setArrived((count) => count + 1);
          }, GATHER_MS);
        },
        () => {},
      );
    };
    if (!pictures.current.has(key)) {
      if (own) void start();
      else waiting.current.push(start);
    }
    return pictures.current.get(key) ?? null;
  }, [country, photos, found]);

  const forget = useCallback(() => {
    waiting.current = [];
  }, []);
  const load = useCallback(() => {
    while (loading.current < AT_ONCE && waiting.current.length > 0) {
      loading.current++;
      void waiting.current.pop()!().finally(() => {
        loading.current--;
        load();
      });
    }
  }, []);
  return { pictureOf, forget, load, loaded };
}
