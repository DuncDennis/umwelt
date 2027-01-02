import { describe, expect, it } from "vitest";
import raw from "../../public/data/CE.json?raw";
import rawTags from "../../public/data/CE-tags.json?raw";
import { indexCountry, lineage, viewArea, type CountryFile } from "../data/country";
import { LAYERS, indexTags, type TagFile } from "../tags/tags";
import { castOf } from "./cast";
import { pictureOf, speciesFor, type Goal } from "./challenges";
import { FEW, MOST_SHOWN, piecesOf } from "./collage";
import { INCLUDED, readList } from "./shelf";

const country = indexCountry(JSON.parse(raw) as CountryFile);
const tags = indexTags(country, JSON.parse(rawTags) as TagFile);
const whole = viewArea(country, country.file.country.id);
const cast = (goals: readonly Goal[], views = [whole]) => castOf(country, tags, goals, whole, views, MOST_SHOWN);
const BIRDS = 3;

describe.each(readList(INCLUDED))("the collage of $id", ({ goals }) => {
  const species = cast(goals);
  it("is full, has nobody twice and only species that count", () => {
    expect(species.length).toBeGreaterThan(MOST_SHOWN / 2);
    expect(new Set(species).size).toBe(species.length);
    for (const one of species) expect(goals.some((goal) => speciesFor(country, tags, goal).has(one) || pictureOf(country, whole, goal) === one)).toBe(true);
  });
  it("starts with one species for each goal, or for each tag that it asks for", () => {
    const first = species.slice(0, goals.reduce((sum, { each }) => sum + (each ? LAYERS[each].length : 1), 0));
    for (const goal of goals) expect(first.some((one) => speciesFor(country, tags, goal).has(one))).toBe(true);
  });
});

it("shows the one species of a goal, and nothing for a goal without any on the map", () => {
  expect(cast([{ taxa: [13094] }])).toEqual([country.positionOf.get(13094)]);
  expect(cast([{ taxa: [999_999_999] }])).toEqual([]);
});

it("takes birds of many families, and only those that are there", () => {
  const vienna = viewArea(country, "AT-9");
  const birds = cast([{ taxa: [BIRDS] }], [vienna]).slice(0, 15);
  for (const one of birds) expect(vienna.records[one]).toBeGreaterThan(0);
  const orders = birds.map((one) => lineage(country, one).find((step) => country.file.ranks[country.file.taxa.rank[step]!] === "order"));
  expect(new Set(orders).size).toBeGreaterThan(7);
});

describe.each([[374, 234], [304, 190], [444, 278]])("on a card of %i × %i pixels", (width, height) => {
  it("has room for every number of species, with all of them in sight up to 15", () => {
    for (let count = 1; count <= MOST_SHOWN; count++) {
      const pieces = piecesOf(count, width, height);
      if (count <= FEW) expect(pieces.length).toBe(count);
      else expect(pieces.slice(0, Math.min(count, 15)).every(({ seen }) => seen > 0.7)).toBe(true);
      // A find shows its sign at least on the species that are in full sight.
      expect(pieces.slice(0, Math.min(count, 15)).every(({ sign }) => sign !== null)).toBe(true);
    }
  });
  it("has few enough places that a large group fills all of them", () => {
    expect(piecesOf(MOST_SHOWN, width, height).length).toBeLessThanOrEqual(MOST_SHOWN);
  });
});
