import { useEffect, useState } from "react";
import { lineage, type Country, type Language } from "./country";

/**
 * A short text on a group, adapted from the introduction of a Wikipedia article: the text, the title of
 * the article, and "en" when a German text is translated from the English article.
 */
export type GroupText = [text: string, article: string, from?: "en"];

/** All life on iNaturalist, the taxon above the kingdoms. Here it is the ROOT and has no position. */
export const LIFE_ID = 48460;

/** The files written by pipeline/texts.py: texts by iNaturalist taxon id, with one on all life. Not every group has one. */
export interface TextFile {
  [taxon: number]: GroupText;
  /** What a kingdom is. */
  kingdoms?: GroupText;
}

const files = new Map<Language, Promise<TextFile>>();

function loadTexts(language: Language): Promise<TextFile> {
  let file = files.get(language);
  if (!file) {
    file = fetch(`${import.meta.env.BASE_URL}data/CE-texts-${language}.json`).then((response) => {
      if (!response.ok) throw new Error(`texts: ${response.status}`);
      return response.json() as Promise<TextFile>;
    });
    // The next card that opens tries again.
    file.catch(() => files.delete(language));
    files.set(language, file);
  }
  return file;
}

/** The texts in one language, undefined while they load, or "failed" without a connection. */
export function useGroupTexts(language: Language): TextFile | "failed" | undefined {
  const [loaded, setLoaded] = useState<{ language: Language; file: TextFile | "failed" } | null>(null);
  useEffect(() => {
    let current = true;
    loadTexts(language).then(
      (file) => current && setLoaded({ language, file }),
      () => current && setLoaded({ language, file: "failed" }),
    );
    return () => {
      current = false;
    };
  }, [language]);
  // After a switch of the language, the old text must not stay for a moment.
  return loaded?.language === language ? loaded.file : undefined;
}

/** The text on a group, or else the one on the closest group above it that has one. */
export function textFor(country: Country, texts: TextFile, taxon: number): { about: number; text: GroupText } | null {
  const about = lineage(country, taxon).findLast((step) => texts[country.file.taxa.id[step]!]);
  return about === undefined ? null : { about, text: texts[country.file.taxa.id[about]!]! };
}

/** The article that a text comes from. Its history names the authors. */
export function articleUrl([, article, from]: GroupText, language: Language): string {
  return `https://${from ?? language}.wikipedia.org/wiki/${encodeURIComponent(article.replaceAll(" ", "_"))}`;
}
