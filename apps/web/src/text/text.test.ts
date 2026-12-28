import { LEVELS, RANKS, SEASONS, TIERS, TITLES } from "@umwelt/game-core";
import { describe, expect, it } from "vitest";
import raw from "../../public/data/CE.json?raw";
import { GROUPS, ROOT, commonName, indexCountry, shortName, type CountryFile } from "../data/country";
import { TEXTS, inArea, ofArea } from "./index";

const country = indexCountry(JSON.parse(raw) as CountryFile);
const { taxa } = country.file;

describe.each(["en", "de"] as const)("texts in %s", (language) => {
  const t = TEXTS[language];

  it("cover all levels and goals and nothing else", () => {
    expect(Object.keys(t.levels)).toEqual(LEVELS.map(({ id }) => id));
    expect(Object.keys(t.goals)).toEqual(LEVELS.flatMap(({ goals }) => goals.map(({ id }) => id)));
  });

  it("cover all seasons", () => {
    expect(Object.keys(t.seasons.texts)).toEqual(SEASONS.map(({ id }) => id));
  });

  it("cover all ranks, tiers, groups and titles", () => {
    expect(t.ranks).toHaveLength(RANKS.length);
    expect(Object.keys(t.tiers)).toEqual([...TIERS]);
    for (const group of [...GROUPS, 0] as const) expect(t.groups[group] && t.oneIn[group]).toBeTruthy();
    TITLES.forEach((_, level) => expect(t.game.level(level)).not.toContain("undefined"));
    for (let rank = 0; rank < RANKS.length - 1; rank++) expect(t.locked.group(rank)).not.toContain("undefined");
  });
});

/** All fixed texts with their place in the file. */
function flat(value: unknown, path = ""): [string, string][] {
  if (typeof value === "string") return [[path, value]];
  if (typeof value === "function") return [];
  return Object.entries(value as object).flatMap(([key, one]) => flat(one, `${path}/${key}`));
}

it("has no text left in English", () => {
  const english = new Map(flat(TEXTS.en));
  const same = flat(TEXTS.de).filter(([path, text]) => text !== "" && english.get(path) === text).map(([path]) => path);
  // "Region" is the same word in both.
  expect(same).toEqual(["/atlas/region"]);
});

it("uses only names of the chosen language, or else scientific ones", () => {
  for (const language of ["en", "de"] as const) {
    for (let taxon = 0; taxon < country.size; taxon++) {
      expect([taxa[language][taxon], taxa.name[taxon]]).toContain(commonName(country, taxon, language));
    }
  }
  expect(commonName(country, ROOT, "de")).toBe("Alles Leben");
});

it("shortens long names", () => {
  expect(shortName("Gulls, Buttonquails, Sandpipers and Allies", "en")).toBe("Gulls & allies");
  expect(shortName("Prinien, Seidensänger & Buschsänger", "de")).toBe("Prinien u. a.");
  expect(shortName("Sägehorn-, Schenkel- & Hosenbienen", "de")).toBe("Sägehorn-, Schenkel- & Hosenbienen");
  expect(shortName("Krabbentaucher  (Gattung)", "de")).toBe("Krabbentaucher");
});

it("writes numbers, dates and places the German way", () => {
  const { de } = TEXTS;
  expect(de.speciesOutOf(75, 10150)).toBe("75 von 10.150 Arten");
  expect(de.card.typical("Bayern", 5)).toContain("5,0-mal");
  expect(de.card.found(1, "2026-12-27")).toBe("Einmal gefunden, zuerst am 27. Dezember 2026.");
  const place = (id: string) => inArea(country.areas.find((area) => area.id === id)!, "de");
  expect(place("DE-BY")).toBe("in Bayern");
  expect(place("DE-SL")).toBe("im Saarland");
  expect(place("CH")).toBe("in der Schweiz");
  expect(place("CZ")).toBe("in Tschechien");
  expect(place("AT-6")).toBe("in der Steiermark");
  expect(ofArea(country.regions.find(({ id }) => id === "CH-VS")!, "de")).toBe("das Wallis");
});
