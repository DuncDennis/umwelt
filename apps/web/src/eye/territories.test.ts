import { describe, expect, it } from "vitest";
import { KINGDOMS, ROOT, indexCountry, lineage, settle, viewArea } from "../data/country";
import { CELLS, FOUND, divide, glowOf, lineUp, piecesOf, territoriesOf } from "./territories";
import raw from "../../public/data/DE.json?raw";

const country = indexCountry(JSON.parse(raw), KINGDOMS);
const view = viewArea(country, "DE");
const lineup = lineUp(country, view);
const at = (id: number) => country.positionOf.get(id)!;
const [ANIMALS, PLANTS, BIRCH, OAK, BLACKBIRD] = [1, 47126, 83992, 56133, 12716].map(at) as [number, number, number, number, number];

describe("territories", () => {
  it.each([["all life", ROOT], ["animals", ANIMALS], ["plants", settle(country, view, PLANTS)]])(
    "share every cell of the eye once for %s",
    (_, taxon) => {
      const territories = territoriesOf(country, view, { taxon, page: 0 });
      const cells = territories.flatMap((one) => one.cells);
      expect(cells.length).toBe(CELLS.length);
      expect(new Set(cells).size).toBe(CELLS.length);
      expect(territories.length).toBeLessThanOrEqual(8);
      for (const one of territories) {
        expect(one.cells).toContain(CELLS.indexOf(one.middle));
        expect(piecesOf(one.cells)).toHaveLength(1);
      }
    },
  );

  it("gives every branch at least one cell", () => {
    expect(divide([0, 1, 2, 3], [1000, 1, 1, 1]).map(({ length }) => length)).toEqual([1, 1, 1, 1]);
  });
});

describe("glow", () => {
  const territories = territoriesOf(country, view, { taxon: ROOT, page: 0 });
  const plants = territories.find(({ taxon }) => taxon === PLANTS)!;
  const animals = territories.find(({ taxon }) => taxon === ANIMALS)!;

  it("is dark before the first find", () => {
    expect(Math.max(...glowOf(country, lineup, territories, []))).toBe(0);
  });

  it("is brightest at the find, fades with kinship and stays inside the kingdom", () => {
    const glow = glowOf(country, lineup, territories, lineage(country, BIRCH));
    const own = plants.cells.map((cell) => glow[cell]!);
    expect(own.filter((value) => value === FOUND)).toHaveLength(1);
    const peak = own.indexOf(FOUND);
    for (let i = 1; i <= peak; i++) expect(own[i]!).toBeGreaterThanOrEqual(own[i - 1]!);
    for (let i = peak + 1; i < own.length; i++) expect(own[i]!).toBeLessThanOrEqual(own[i - 1]!);
    expect(Math.min(...own)).toBeGreaterThan(0);
    expect(animals.cells.every((cell) => glow[cell] === 0)).toBe(true);
  });

  it("puts relatives closer together than strangers", () => {
    const placeOf = (taxon: number) => plants.cells.findIndex(
      (cell) => glowOf(country, lineup, territories, [taxon])[cell] === FOUND,
    );
    expect(Math.abs(placeOf(BIRCH) - placeOf(OAK))).toBeLessThan(plants.cells.length / 10);
    expect(placeOf(BLACKBIRD)).toBe(-1);
  });

  it("only shows what lies inside the opened branch", () => {
    const inBirds = territoriesOf(country, view, { taxon: at(3), page: 0 });
    expect(Math.max(...glowOf(country, lineup, inBirds, lineage(country, BIRCH)))).toBe(0);
    expect(Math.max(...glowOf(country, lineup, inBirds, lineage(country, BLACKBIRD)))).toBe(FOUND);
  });
});
