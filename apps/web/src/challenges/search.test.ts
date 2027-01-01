import { describe, expect, it } from "vitest";
import raw from "../../public/data/CE.json?raw";
import rawTags from "../../public/data/CE-tags.json?raw";
import { indexCountry, isSpecies, viewsOf, type CountryFile } from "../data/country";
import { indexTags, type TagFile } from "../tags/tags";
import { en } from "../text/en";
import { speciesFor } from "./challenges";
import { keyOf, searchGoals, taxonOf } from "./search";

const country = indexCountry(JSON.parse(raw) as CountryFile);
const tags = indexTags(country, JSON.parse(rawTags) as TagFile);
const whole = viewsOf(country)(country.file.country.id);
const search = (query: string) => searchGoals(country, tags, whole, en.tags.names, query);
const { name, id } = country.file.taxa;
const latin = (query: string) => search(query).species.map((one) => name[one]);

describe("the search for goals", () => {
  it("finds a species in English, German and Latin, with or without hyphens", () => {
    for (const query of ["Great Spotted Woodpecker", "Buntspecht", "Dendrocopos major", "bunt-specht"]) expect(latin(query)[0]).toBe("Dendrocopos major");
  });
  it("finds all species of a group by the name of the group", () => {
    const { groups, species } = search("Spechte");
    const group = groups.find((goal) => name[taxonOf(country, goal)!] === "Picidae")!;
    const members = [...speciesFor(country, tags, group)].filter((one) => whole.records[one]);
    expect(members.length).toBeGreaterThan(5);
    expect(species).toEqual(expect.arrayContaining(members));
  });
  it("finds all species with a tag", () => {
    const { groups, species } = search("nocturnal");
    expect(groups[0]).toEqual({ tags: ["nocturnal"] });
    expect(species).toEqual(expect.arrayContaining(tags.having("nocturnal").filter((one) => whole.records[one])));
  });
  it("lists each species once, and only species", () => {
    const { species } = search("er");
    expect(new Set(species).size).toBe(species.length);
    expect(species.every((one) => isSpecies(country, one))).toBe(true);
  });
  it("waits for two letters", () => expect(search("b")).toEqual({ groups: [], species: [] }));
});

it("takes goals for the same if they count the same", () => {
  const goal = { taxa: [id[country.firstSpecies]!] };
  expect(keyOf({ ...goal, hint: "On old trees" })).toBe(keyOf(goal));
  expect(keyOf({ ...goal, tags: ["forest"] })).not.toBe(keyOf(goal));
  expect(taxonOf(country, goal)).toBe(country.firstSpecies);
  expect(taxonOf(country, { ...goal, tags: ["forest"] })).toBeNull();
});
