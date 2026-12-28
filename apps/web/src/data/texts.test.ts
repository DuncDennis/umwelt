import { describe, expect, it } from "vitest";
import raw from "../../public/data/CE.json?raw";
import rawDe from "../../public/data/CE-texts-de.json?raw";
import rawEn from "../../public/data/CE-texts-en.json?raw";
import { KINGDOMS, genusTotal, indexCountry, isSpecies, speciesTotal, viewArea, type CountryFile } from "./country";
import { LIFE_ID, articleUrl, textFor, type TextFile } from "./texts";

const country = indexCountry(JSON.parse(raw) as CountryFile, KINGDOMS);
const files = { en: JSON.parse(rawEn) as TextFile, de: JSON.parse(rawDe) as TextFile };
const at = (id: number) => country.positionOf.get(id)!;
const BIRDS = 3;

describe.each(["en", "de"] as const)("info texts in %s", (language) => {
  const texts = files[language];

  it("belong to all life, its kingdoms or groups in play and name their article", () => {
    for (const [id, [text, article, from]] of Object.entries(texts)) {
      const taxon = country.positionOf.get(Number(id));
      expect(id === "kingdoms" || Number(id) === LIFE_ID || (taxon !== undefined && !isSpecies(country, taxon)), id).toBe(true);
      expect(text.length, id).toBeGreaterThan(20);
      expect(text, id).not.toMatch(/<\/?\w+>|mw-parser|[{}]|\.\.\.$/);
      expect(article, id).toBeTruthy();
      expect(from === undefined || language === "de", id).toBe(true);
    }
  });

  it("cover every group, by its own text or by one above it", () => {
    for (const taxon of country.positionOf.values()) {
      if (!isSpecies(country, taxon)) expect(textFor(country, texts, taxon)).not.toBeNull();
    }
  });

  it("cover all life and what a kingdom is", () => {
    expect(texts[LIFE_ID]).toBeDefined();
    expect(texts.kingdoms).toBeDefined();
  });

  it("cover all kingdoms, the birds and the insects themselves", () => {
    for (const id of [...KINGDOMS, BIRDS, 47158]) expect(textFor(country, texts, at(id))!.about).toBe(at(id));
  });
});

it("falls back to the closest group with a text", () => {
  const blackbird = at(12716);
  const texts: TextFile = { 1: ["Animals.", "Animal"], [BIRDS]: ["Birds.", "Bird"] };
  expect(textFor(country, texts, blackbird)).toEqual({ about: at(BIRDS), text: ["Birds.", "Bird"] });
  expect(textFor(country, texts, at(47126))).toBeNull();
});

it("links to the article in the language it was written in", () => {
  expect(articleUrl(["…", "Echte Drosseln"], "de")).toBe("https://de.wikipedia.org/wiki/Echte_Drosseln");
  expect(articleUrl(["…", "Bird", "en"], "de")).toBe("https://en.wikipedia.org/wiki/Bird");
});

it("counts the genera of a group", () => {
  const view = viewArea(country, "CE");
  const genera = genusTotal(country, view, at(BIRDS));
  expect(genera).toBeGreaterThan(50);
  expect(genera).toBeLessThan(speciesTotal(view, at(BIRDS)));
  // The family of the kingfishers, with one genus, and the genus itself.
  expect(genusTotal(country, view, at(2314))).toBeGreaterThan(0);
});
