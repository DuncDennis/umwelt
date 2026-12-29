import { createContext, useContext } from "react";
import type { Country, Language, PhotoFile } from "../data/country";
import type { Backdrop } from "../lab/looks";
import type { Texts } from "../text";
import type { Colours } from "../world/light";

/** What every part of the page needs. */
export interface AppData {
  country: Country;
  photos: PhotoFile;
  language: Language;
  /** The colours of the land on the map. */
  colours: Colours;
  /** What lies around the land on the map. */
  backdrop: Backdrop;
  /** The colour that a species has on the map. */
  inkOf: (species: number) => string;
  /** All texts in that language. */
  t: Texts;
}

export const AppContext = createContext<AppData | null>(null);

export function useApp(): AppData {
  const app = useContext(AppContext);
  if (!app) throw new Error("useApp needs an AppContext");
  return app;
}
