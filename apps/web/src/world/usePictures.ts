import { useCallback, useEffect, useRef, useState } from "react";
import { tilesOf, type Tile } from "../hex/FacetPhoto";
import { useApp } from "../ui/app";

/** Pictures that arrive within this time are drawn together. */
const GATHER_MS = 150;

/**
 * The pictures of species, loaded when they are first asked for and null until then. `loaded` changes when more have
 * arrived. A new drawing would cut a zoom short, so pictures that arrive while the map moves wait for its end.
 */
export function usePictures(moving: boolean) {
  const { country, photos } = useApp();
  const pictures = useRef(new Map<string, Tile[] | null>());
  const gathering = useRef(0);
  const [arrived, setArrived] = useState(0);
  const [loaded, setLoaded] = useState(0);
  useEffect(() => {
    if (!moving) setLoaded(arrived);
  }, [moving, arrived]);
  useEffect(() => () => clearTimeout(gathering.current), []);

  const pictureOf = useCallback((species: number, rings: number): Tile[] | null => {
    const key = `${species}/${rings}`;
    if (!pictures.current.has(key)) {
      pictures.current.set(key, null);
      tilesOf(country, photos, species, rings).then(
        (tiles) => {
          pictures.current.set(key, tiles);
          gathering.current ||= window.setTimeout(() => {
            gathering.current = 0;
            setArrived((count) => count + 1);
          }, GATHER_MS);
        },
        () => {},
      );
    }
    return pictures.current.get(key) ?? null;
  }, [country, photos]);
  return { pictureOf, loaded };
}
