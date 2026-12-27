import { createContext, useContext } from "react";
import type { Country, Language, PhotoFile } from "../data/country";
import type { Texts } from "../text";

export interface Atlas {
  country: Country;
  photos: PhotoFile;
  language: Language;
  /** All texts in that language. */
  t: Texts;
}

export const AtlasContext = createContext<Atlas | null>(null);

export function useAtlas(): Atlas {
  const atlas = useContext(AtlasContext);
  if (!atlas) throw new Error("useAtlas needs an AtlasContext");
  return atlas;
}
