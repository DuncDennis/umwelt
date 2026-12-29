import { RANKS } from "@umwelt/game-core";
import { expect, it } from "vitest";
import raw from "../../public/data/CE.json?raw";
import type { CountryFile } from "../data/country";
import { darkWoodcutOf, woodcutOf } from "./woodcuts";

const { taxa } = JSON.parse(raw) as CountryFile;
const groups = taxa.name.filter((_, taxon) => ["kingdom", "phylum", "class"].includes(RANKS[taxa.rank[taxon]!]!));

it.each(["locked", ...groups])("has a woodcut of %s in both sizes", (name) => {
  expect(woodcutOf(name)).toBeTruthy();
  expect(woodcutOf(name, true)).toBeTruthy();
  expect(woodcutOf(name, true)).not.toBe(woodcutOf(name));
});

it("has a woodcut of every order with at least 8 species", () => {
  const species = new Map<number, number>();
  taxa.name.forEach((_, taxon) => {
    if (RANKS[taxa.rank[taxon]!] !== "species") return;
    let above = taxon;
    while (above >= 0 && RANKS[taxa.rank[above]!] !== "order") above = taxa.parent[above]!;
    if (above >= 0) species.set(above, (species.get(above) ?? 0) + 1);
  });
  const large = [...species].filter(([, count]) => count >= 8).map(([order]) => taxa.name[order]!);
  expect(large.length).toBeGreaterThan(90);
  expect(large.filter((name) => !woodcutOf(name) || !woodcutOf(name, true))).toEqual([]);
});

it("has a dark print of every woodcut but the lock", () => {
  const drawn = taxa.name.filter((name) => woodcutOf(name));
  expect(drawn.length).toBeGreaterThan(groups.length);
  expect(drawn.filter((name) => !darkWoodcutOf(name))).toEqual([]);
});
