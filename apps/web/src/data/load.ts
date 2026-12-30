import { useEffect, useState } from "react";
import { withPhoto } from "../host";
import { fileOf, setPictured, useLab } from "../lab";
import type { Shore } from "../world/layout";
import { KINGDOMS, indexCountry, type Country, type CountryFile, type PhotoFile } from "./country";

export interface Loaded {
  country: Country;
  photos: PhotoFile;
  /** The place of each species on the world map. See world/layout.ts. */
  plan: number[];
  shores: Shore[];
}

async function load<T>(file: string): Promise<T> {
  const response = await fetch(`${import.meta.env.BASE_URL}data/${file}`);
  if (!response.ok) throw new Error(`${file}: ${response.status}`);
  return response.json() as Promise<T>;
}

const known: { country?: Country; photos?: PhotoFile } = {};

/** The species data, null while it loads, or "failed". */
export function useCountry(): Loaded | "failed" | null {
  const file = fileOf(useLab());
  const [data, setData] = useState<Loaded | "failed" | null>(null);
  useEffect(() => {
    Promise.all([load<CountryFile>("CE.json"), load<PhotoFile>("CE-photos.json"), load<number[] | { plan: number[]; shores: Shore[] }>(file), withPhoto.then(setPictured)]).then(
      ([file, photos, plan]) => setData({ country: (known.country ??= indexCountry(file, KINGDOMS)), photos: (known.photos ??= photos), ...(Array.isArray(plan) ? { plan, shores: [] } : plan) }),
      () => setData("failed"),
    );
  }, [file]);
  return data;
}
