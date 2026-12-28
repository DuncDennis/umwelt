import { useCallback, useEffect, useState } from "react";
import type { Goal, Level, Season } from "@umwelt/game-core";
import type { Area, Language } from "../data/country";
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

/** Rounds odds such as 1 in 12,345 to two digits. */
export function formatOdds(oneIn: number, t: Texts): string {
  const digits = Math.max(0, Math.floor(Math.log10(oneIn)) - 1);
  return t.number(Math.round(oneIn / 10 ** digits) * 10 ** digits);
}

export const levelText = (t: Texts, { id }: Level) => t.levels[id as keyof Texts["levels"]];
export const goalText = (t: Texts, { id }: Goal) => t.goals[id as keyof Texts["goals"]];

export const seasonText = (t: Texts, { id }: Season) => t.seasons.texts[id as keyof Texts["seasons"]["texts"]];

export function areaName({ name, local }: Area, language: Language): string {
  return language === "de" ? local : name;
}

/** Areas whose German name takes an article, after "in" and after "für". */
const WITH_ARTICLE: Record<string, readonly [string, string]> = {
  "DE-SL": ["im Saarland", "das Saarland"],
  "AT-1": ["im Burgenland", "das Burgenland"], "AT-6": ["in der Steiermark", "die Steiermark"],
  CH: ["in der Schweiz", "die Schweiz"],
  "CH-AG": ["im Aargau", "den Aargau"], "CH-JU": ["im Jura", "den Jura"], "CH-TG": ["im Thurgau", "den Thurgau"],
  "CH-TI": ["im Tessin", "das Tessin"], "CH-VD": ["in der Waadt", "die Waadt"], "CH-VS": ["im Wallis", "das Wallis"],
  "CZ-VY": ["in der Vysočina", "die Vysočina"],
  "PL-PK": ["im Karpatenvorland", "das Karpatenvorland"],
  SK: ["in der Slowakei", "die Slowakei"],
};

/** "in Bavaria". */
export function inArea(area: Area, language: Language): string {
  return (language === "de" && WITH_ARTICLE[area.id]?.[0]) || `in ${areaName(area, language)}`;
}

/** The same name after "typical of" or "typisch für". */
export function ofArea(area: Area, language: Language): string {
  return (language === "de" && WITH_ARTICLE[area.id]?.[1]) || areaName(area, language);
}
