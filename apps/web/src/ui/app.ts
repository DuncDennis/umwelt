import { createContext, useContext } from "react";
import type { Country, Language, PhotoFile } from "../data/country";
import type { Tags } from "../tags/tags";
import type { Texts } from "../text";
import type { Colours } from "../world/light";

/** What every part of the page needs. */
export interface AppData {
  country: Country;
  photos: PhotoFile;
  tags: Tags;
  language: Language;
  /** The colours of the land on the map. */
  colours: Colours;
  /** The colour that a species has on the map. */
  inkOf: (species: number) => string;
  /** The app is dark, see dark.ts. */
  dark: boolean;
  /** All texts in that language. */
  t: Texts;
}

export const AppContext = createContext<AppData | null>(null);

export function useApp(): AppData {
  const app = useContext(AppContext);
  if (!app) throw new Error("useApp needs an AppContext");
  return app;
}
