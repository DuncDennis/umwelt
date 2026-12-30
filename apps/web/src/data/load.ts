import { useEffect, useState } from "react";
import { KINGDOMS, indexCountry, type Country, type CountryFile, type PhotoFile } from "./country";
import { indexTags, type TagFile, type Tags } from "../tags/tags";
import { loadKept } from "./kept";

export interface Loaded {
  country: Country;
  photos: PhotoFile;
  /** The place of each species on the world map. See world/layout.ts. */
  plan: number[];
  /** Role, habitats and badges of each species. */
  tags: Tags;
}

/** From vite.config.ts. */
declare const DATA_HASHES: Record<"CE.json" | "CE-photos.json" | "CE-world.json" | "CE-tags.json", string>;

const load = <T>(file: keyof typeof DATA_HASHES) => loadKept<T>(`${import.meta.env.BASE_URL}data/${file}`, DATA_HASHES[file]);

/** The species data, null while it loads, or "failed". */
export function useCountry(): Loaded | "failed" | null {
  const [data, setData] = useState<Loaded | "failed" | null>(null);
  useEffect(() => {
    Promise.all([load<CountryFile>("CE.json"), load<PhotoFile>("CE-photos.json"), load<number[]>("CE-world.json"), load<TagFile>("CE-tags.json")]).then(
      ([file, photos, plan, tags]) => {
        const country = indexCountry(file, KINGDOMS);
        setData({ country, photos, plan, tags: indexTags(country, tags) });
      },
      () => setData("failed"),
    );
  }, []);
  return data;
}
