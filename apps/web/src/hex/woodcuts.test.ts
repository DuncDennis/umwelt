import { RANKS } from "@umwelt/game-core";
import { expect, it } from "vitest";
import raw from "../../public/data/CE.json?raw";
import type { CountryFile } from "../data/country";
import { shapeOf } from "./icons";
import { darkWoodcutOf, woodcutOf } from "./woodcuts";

const { taxa } = JSON.parse(raw) as CountryFile;
const groups = taxa.name.filter((_, taxon) => ["kingdom", "phylum", "class"].includes(RANKS[taxa.rank[taxon]!]!));

it.each(["locked", ...groups])("has a woodcut of %s in both sizes", (name) => {
  expect(woodcutOf(name)).toBeTruthy();
  expect(woodcutOf(name, true)).toBeTruthy();
  expect(woodcutOf(name, true)).not.toBe(woodcutOf(name));
});

it.each(groups)("has a dark woodcut of %s", (name) => {
  expect(darkWoodcutOf(name)).toBeTruthy();
  expect(darkWoodcutOf(name)).not.toBe(woodcutOf(name));
});

it("leaves the groups below to the other icons", () => {
  expect(woodcutOf("Passeriformes")).toBeUndefined();
  expect(shapeOf("Passeriformes")).toBeTruthy();
});
