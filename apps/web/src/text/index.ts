import { useCallback, useEffect, useState } from "react";
import type { Chapter, Goal, Season } from "@umwelt/game-core";
import type { Language } from "../data/country";
import { de } from "./de";
import { en, type Texts } from "./en";

export type { Texts };
export const TEXTS: Record<Language, Texts> = { en, de };

const KEY = "umwelt.language";

/** The language chosen last, or the one of the browser. */
function preferred(): Language {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === "en" || saved === "de") return saved;
  } catch {
    // Private windows may refuse to read. The browser's own language is a good guess then.
  }
  return navigator.language.startsWith("de") ? "de" : "en";
}

/** The language of all texts and names, and a switch to the other one. */
export function useLanguage(): readonly [Language, () => void] {
  const [language, setLanguage] = useState(preferred);
  // Screen readers and hyphenation depend on it.
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);
  const toggle = useCallback(() => {
    const other = language === "en" ? "de" : "en";
    setLanguage(other);
    try {
      localStorage.setItem(KEY, other);
    } catch {
      // Without storage the choice lasts until the page closes.
    }
  }, [language]);
  return [language, toggle];
}

export const chapterText = (t: Texts, { id }: Chapter) => t.chapters[id as keyof Texts["chapters"]];
export const goalText = (t: Texts, { id }: Goal) => t.goals[id as keyof Texts["goals"]];

export const seasonText = (t: Texts, { id }: Season) => t.seasons.texts[id as keyof Texts["seasons"]["texts"]];

export interface Area {
  id: string;
  name: string;
  local: string;
}

export function areaName({ name, local }: Area, language: Language): string {
  return language === "de" ? local : name;
}

/** "in Bavaria". Saarland takes an article in German. */
export function inArea(area: Area, language: Language): string {
  return language === "de" && area.id === "DE-SL" ? "im Saarland" : `in ${areaName(area, language)}`;
}

/** The same name after "typical of" or "typisch für". */
export function ofArea(area: Area, language: Language): string {
  return language === "de" && area.id === "DE-SL" ? "das Saarland" : areaName(area, language);
}
