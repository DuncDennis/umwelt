import { useCallback, useEffect, useRef, useState } from "react";
import { photoOf, portraitOf } from "../hex/portrait";
import { inTurn } from "../hex/turns";
import { useApp } from "../ui/app";
import { rester } from "./rest";

/** Pictures that arrive within this time are drawn together. */
const GATHER_MS = 150;
/** So many pictures come onto the map while it still moves. More of them would take frames from the zoom, and wait until it rests. */
const FEW = 100;
/** So many photos are loaded at once ahead of time. A browser loads six from the same place, and the others stay free for what is on the map. */
const LANES = 4;
/** Nothing is made ahead any more once all pictures have so many pixels together. Each pixel takes four bytes of memory. */
const MOST_PIXELS = 20_000_000;

/**
 * The pictures of species, loaded when they are first asked for and null until then. `loaded` changes when more have
 * arrived. `prepare` loads some ahead of time. `moving` tells whether the map moves.
 */
export function usePictures(moving: () => boolean) {
  const { country, photos, inkOf } = useApp();
  const pictures = useRef(new Map<string, ImageBitmap>());
  /** The pixels of all of them. */
  const pixels = useRef(0);
  const loading = useRef(new Map<string, Promise<void>>());
  /** What could not be loaded. Those hexagons stay white. */
  const missing = useRef(new Set<string>());
  /** What the map asked for and does not have yet. */
  const wanted = useRef(new Set<string>());
  const gathering = useRef(0);
  const [loaded, setLoaded] = useState(0);
  useEffect(() => () => clearTimeout(gathering.current), []);
  const isMoving = useRef(moving);
  isMoving.current = moving;
  const [rest] = useState(() => rester(() => isMoving.current()));

  /** Lets the map draw what has arrived: soon, or at once if nothing is missing any more. */
  const tell = useCallback(() => {
    const done = wanted.current.size === 0;
    if (gathering.current && !done) return;
    clearTimeout(gathering.current);
    gathering.current = window.setTimeout(async () => {
      if (wanted.current.size > FEW) await rest();
      gathering.current = 0;
      setLoaded((count) => count + 1);
    }, done ? 0 : GATHER_MS);
  }, [rest]);

  /** `radius` is from the middle to a corner, in pixels of the drawing. */
  const load = useCallback((species: number, radius: number): Promise<void> => {
    const key = `${species}/${radius}`;
    const known = loading.current.get(key);
    if (known) return known;
    const work = async () => {
      try {
        const photo = await photoOf(country, photos, species, 2 * radius);
        if (wanted.current.size > FEW) await rest();
        const picture = await inTurn(() => portraitOf(photo, inkOf(species), radius));
        pictures.current.set(key, picture);
        pixels.current += picture.width * picture.height;
      } catch {
        missing.current.add(key);
      }
      if (wanted.current.delete(key)) tell();
    };
    const result = work();
    loading.current.set(key, result);
    return result;
  }, [country, photos, inkOf, rest, tell]);

  const pictureOf = useCallback((species: number, radius: number): ImageBitmap | null => {
    const key = `${species}/${radius}`;
    const picture = pictures.current.get(key);
    if (picture) return picture;
    if (missing.current.has(key)) return null;
    wanted.current.add(key);
    void load(species, radius);
    return null;
  }, [load]);

  /** Loads pictures before the map asks for them, in the pauses between two zooms, until `goesOn` says no. */
  const prepare = useCallback(async (species: readonly number[], radius: number, goesOn: () => boolean) => {
    const left = [...species];
    await Promise.all(Array.from({ length: LANES }, async () => {
      while (left.length > 0) {
        await rest();
        if (!goesOn() || pixels.current > MOST_PIXELS) return;
        const next = left.shift();
        if (next !== undefined) await load(next, radius);
      }
    }));
  }, [load, rest]);
  return { pictureOf, prepare, rest, loaded };
}
