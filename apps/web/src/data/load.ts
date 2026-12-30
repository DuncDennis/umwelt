import { useEffect, useState } from "react";
import { KINGDOMS, indexCountry, type Country, type CountryFile, type PhotoFile } from "./country";
import { loadKept } from "./kept";

export interface Loaded {
  country: Country;
  photos: PhotoFile;
  /** The place of each species on the world map. See world/layout.ts. */
  plan: number[];
}

/** From vite.config.ts. */
declare const DATA_HASHES: Record<"CE.json" | "CE-photos.json" | "CE-world.json", string>;

const load = <T>(file: keyof typeof DATA_HASHES) => loadKept<T>(`${import.meta.env.BASE_URL}data/${file}`, DATA_HASHES[file]);

/** The species data, null while it loads, or "failed". */
export function useCountry(): Loaded | "failed" | null {
  const [data, setData] = useState<Loaded | "failed" | null>(null);
  useEffect(() => {
    Promise.all([load<CountryFile>("CE.json"), load<PhotoFile>("CE-photos.json"), load<number[]>("CE-world.json")]).then(
      ([file, photos, plan]) => setData({ country: indexCountry(file, KINGDOMS), photos, plan }),
      () => setData("failed"),
    );
  }, []);
  return data;
}
