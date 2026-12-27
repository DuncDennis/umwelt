import { useEffect, useState } from "react";
import { KINGDOMS, indexCountry, type Country, type CountryFile, type PhotoFile } from "./country";

export interface Loaded {
  country: Country;
  photos: PhotoFile;
}

async function load<T>(file: string): Promise<T> {
  const response = await fetch(`${import.meta.env.BASE_URL}data/${file}`);
  if (!response.ok) throw new Error(`${file}: ${response.status}`);
  return response.json() as Promise<T>;
}

/** The species data, null while it loads, or "failed". */
export function useCountry(): Loaded | "failed" | null {
  const [data, setData] = useState<Loaded | "failed" | null>(null);
  useEffect(() => {
    Promise.all([load<CountryFile>("DE.json"), load<PhotoFile>("DE-photos.json")]).then(
      ([file, photos]) => setData({ country: indexCountry(file, KINGDOMS), photos }),
      () => setData("failed"),
    );
  }, []);
  return data;
}
