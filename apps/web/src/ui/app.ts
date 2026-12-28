import { createContext, useContext } from "react";
import type { Country, Language, PhotoFile } from "../data/country";
import type { Texts } from "../text";

/** What every part of the page needs. */
export interface AppData {
  country: Country;
  photos: PhotoFile;
  language: Language;
  /** All texts in that language. */
  t: Texts;
}

export const AppContext = createContext<AppData | null>(null);

export function useApp(): AppData {
  const app = useContext(AppContext);
  if (!app) throw new Error("useApp needs an AppContext");
  return app;
}
