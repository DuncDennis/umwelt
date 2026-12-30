import { useCallback, useEffect, useRef, useState } from "react";
import { photoOf, portraitOf } from "../hex/portrait";
import { inTurn } from "../hex/turns";
import { useApp } from "../ui/app";
import { rester } from "./rest";

/** Pictures that arrive within this time are drawn together. */
const GATHER_MS = 150;

/**
 * The pictures of species, loaded when they are first asked for and null until then. `loaded` changes when more have
 * arrived. `moving` tells whether the map does.
 */
export function usePictures(moving: () => boolean) {
  const { country, photos, inkOf } = useApp();
  const pictures = useRef(new Map<string, ImageBitmap | null>());
  const gathering = useRef(0);
  const [loaded, setLoaded] = useState(0);
  useEffect(() => () => clearTimeout(gathering.current), []);
  /** While the map moves, pictures wait, because every frame is needed for the zoom. */
  const isMoving = useRef(moving);
  isMoving.current = moving;
  const [rest] = useState(() => rester(() => isMoving.current()));

  /** `radius` is from the middle to a corner, in pixels of the drawing. */
  const pictureOf = useCallback((species: number, radius: number): ImageBitmap | null => {
    const key = `${species}/${radius}`;
    if (!pictures.current.has(key)) {
      pictures.current.set(key, null);
      photoOf(country, photos, species, 2 * radius).then(async (photo) => {
        await rest();
        return inTurn(() => portraitOf(photo, inkOf(species), radius));
      }).then(
        async (drawing) => {
          pictures.current.set(key, await drawing);
          gathering.current ||= window.setTimeout(async () => {
            await rest();
            gathering.current = 0;
            setLoaded((count) => count + 1);
          }, GATHER_MS);
        },
        () => {},
      );
    }
    return pictures.current.get(key) ?? null;
  }, [country, photos, inkOf, rest]);
  return { pictureOf, loaded };
}
