import { describe, expect, it } from "vitest";
import {
  ROOT, indexCountry, lineage, oneIn, presentChildren, recordsByRegion, settle, speciesBelow, tierOf, typicalOneIn, viewArea, type CountryFile,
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
  countries: [{ id: "XA", name: "Aland", local: "Aland" }, { id: "XB", name: "Beland", local: "Beland" }],
  areas: [
    { id: "XA-NO", name: "North", local: "Nord", species: [0, 1, 2], records: [900, 200, 5] },
    { id: "XA-SO", name: "South", local: "Süd", species: [0, 2], records: [90, 800] },
    { id: "XB", name: "Beland", local: "Beland", species: [0, 2], records: [10, 100] },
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

  it("adds the states up for each country", () => {
    expect(country.areas.map(({ id }) => id)).toEqual(["XX", "XA", "XB", "XA-NO", "XA-SO"]);
    expect(country.regions.map(({ id }) => id)).toEqual(["XA-NO", "XA-SO", "XB"]);
    expect([A, B, C, P].map((species) => viewArea(country, "XA").records[species])).toEqual([990, 200, 800, 5]);
    expect([A, B, C, P].map((species) => viewArea(country, "XB").records[species])).toEqual([10, 0, 100, 0]);
  });

  it("knows the records of a species in each region", () => {
    expect([A, B, C, P].map((species) => recordsByRegion(country, species))).toEqual([[900, 90, 10], [200, 0, 0], [0, 800, 100], [5, 0, 0]]);
  });

  it("leaves out kingdoms that are not in play", () => {
    const animals = indexCountry(file, [1]);
    const view = viewArea(animals, "XX");
    expect(view.totals).toMatchObject({ records: 2100, species: 3 });
    expect(presentChildren(animals, view, ROOT)).toEqual([0]);
    expect(animals.positionOf.has(300)).toBe(false);
    expect(animals.positionOf.get(200)).toBe(A);
  });

  it("rolls species up to every rank", () => {
    const view = viewArea(country, "XX");
    expect(view.species[0]).toBe(3);
    expect(view.best[0]).toBe(A);
  });

  it("shows only what is recorded in the area", () => {
    const south = viewArea(country, "XA-SO");
    expect(speciesBelow(country, south, ROOT)).toEqual([C, A]);
    expect(presentChildren(country, south, ROOT)).toEqual([0]);
  });

  it("rates a species by the records of its kingdom in the area", () => {
    const north = viewArea(country, "XA-NO");
    expect([A, B, P].map((species) => tierOf(north, species))).toEqual(["common", "uncommon", "common"]);
    expect([A, B, P].map((species) => oneIn(country, north, species))).toEqual([1100 / 900, 5.5, 1]);
    expect(typicalOneIn(country, north, 1)).toBe(1);
    expect(tierOf(viewArea(country, "XA-SO"), C)).toBe("common");
  });

  it("skips ranks with a single branch", () => {
    expect(settle(country, viewArea(country, "XX"), 0)).toBe(3);
    expect(lineage(country, A)).toEqual([0, 2, 3, 4, A]);
  });
});
