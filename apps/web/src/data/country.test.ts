import { describe, expect, it } from "vitest";
import {
  ROOT, indexCountry, lineage, presentChildren, settle, speciesBelow, tierOf, tierTotals, viewArea, type CountryFile,
} from "./country";

/** Animals > Chordates > Birds > two families, and one plant. One is only found in the south. */
const file: CountryFile = {
  country: { id: "XX", name: "Testland", local: "Testland" },
  ranks: ["kingdom", "phylum", "class", "family", "species"],
  taxa: {
    id: [1, 47126, 2, 3, 100, 101, 200, 201, 202, 300],
    parent: [-1, -1, 0, 2, 3, 3, 4, 4, 5, 1],
    rank: [0, 0, 1, 2, 3, 3, 4, 4, 4, 4],
    name: ["Animalia", "Plantae", "Chordata", "Aves", "Paridae", "Laridae", "a", "b", "c", "p"],
    en: Array(10).fill(""),
    de: Array(10).fill(""),
  },
  areas: [
    { id: "XX-NO", name: "North", local: "Nord", species: [0, 1, 2], records: [900, 200, 5] },
    { id: "XX-SO", name: "South", local: "Süd", species: [0, 2], records: [100, 900] },
  ],
};
const country = indexCountry(file);
const [A, B, C, P] = [6, 7, 8, 9];

describe("a region's view of the tree", () => {
  it("adds the areas up for the whole country", () => {
    const view = viewArea(country, "XX");
    expect([view.records[A], view.records[B], view.records[C], view.records[P]]).toEqual([1000, 200, 900, 5]);
    expect(view.totals).toMatchObject({ records: 2105, species: 4 });
  });

  it("leaves out kingdoms that are not in play", () => {
    const animals = indexCountry(file, [1]);
    const view = viewArea(animals, "XX");
    expect(view.totals).toMatchObject({ records: 2100, species: 3 });
    expect(presentChildren(animals, view, ROOT)).toEqual([0]);
    expect(animals.positionOf.has(300)).toBe(false);
    expect(animals.positionOf.get(200)).toBe(A);
  });

  it("rolls species and tiers up to every rank", () => {
    const view = viewArea(country, "XX");
    expect(view.species[0]).toBe(3);
    expect(tierTotals(view, 0).reduce((a, b) => a + b)).toBe(3);
    expect(tierTotals(view, ROOT).reduce((a, b) => a + b)).toBe(4);
    expect(view.best[0]).toBe(A);
  });

  it("shows only what is recorded in the area", () => {
    const south = viewArea(country, "XX-SO");
    expect(speciesBelow(country, south, ROOT)).toEqual([C, A]);
    expect(presentChildren(country, south, ROOT)).toEqual([0]);
  });

  it("rates a species by the area and compares it only with its own group", () => {
    expect(tierOf(viewArea(country, "XX-NO"), B)).toBe("uncommon");
    expect(tierOf(viewArea(country, "XX-SO"), C)).toBe("common");
    expect(tierOf(viewArea(country, "XX-NO"), P)).toBe("common");
  });

  it("skips ranks with a single branch", () => {
    expect(settle(country, viewArea(country, "XX"), 0)).toBe(3);
    expect(lineage(country, A)).toEqual([0, 2, 3, 4, A]);
  });
});
