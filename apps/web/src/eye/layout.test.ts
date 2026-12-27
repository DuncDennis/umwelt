import { RANKS } from "@umwelt/game-core";
import { expect, test } from "vitest";
import raw from "../../public/data/DE.json?raw";
import {
  KINGDOMS, ROOT, indexCountry, isSpecies, presentChildren, speciesBelow, viewArea, type CountryFile,
} from "../data/country";
import { between, frame } from "./camera";
import { layOut } from "./layout";
import { FOUND, glowOf } from "./light";

const country = indexCountry(JSON.parse(raw) as CountryFile, KINGDOMS);
const view = viewArea(country, country.file.country.id);
const layout = layOut(country, view);

test("every species has exactly one hexagon", () => {
  const species = speciesBelow(country, view, ROOT);
  expect(layout.cells).toHaveLength(species.length);
  expect(new Set(layout.speciesAt)).toEqual(new Set(species));
  expect(species.every((taxon) => layout.speciesAt[layout.cellOf[taxon]!] === taxon)).toBe(true);
});

test("every group is one connected area", () => {
  const broken: number[] = [];
  const check = (group: number) => {
    const area = new Set(speciesBelow(country, view, group).map((species) => layout.cellOf[species]!));
    const queue = [[...area][0]!];
    area.delete(queue[0]!);
    for (const cell of queue) {
      for (const next of layout.beside.subarray(cell * 6, cell * 6 + 6)) if (area.delete(next)) queue.push(next);
    }
    if (area.size > 0) broken.push(group);
    for (const child of presentChildren(country, view, group)) if (!isSpecies(country, child)) check(child);
  };
  presentChildren(country, view, ROOT).forEach(check);
  expect(broken).toEqual([]);
});

test("a hexagon gets brighter with every unlocked group", () => {
  const species = speciesBelow(country, view, ROOT)[0]!;
  const path: number[] = [];
  for (let taxon = species; taxon !== ROOT; taxon = country.file.taxa.parent[taxon]!) path.unshift(taxon);
  expect(path).toHaveLength(RANKS.length);
  const glows = path.map((_, i) => glowOf(country, new Set(path.slice(0, i)))[species]);
  expect(glows).toEqual(path.map((_, i) => i));
  expect(glowOf(country, new Set(path))[species]).toBe(FOUND);
});

test("the camera holds a whole group and moves without a jump", () => {
  const cells = speciesBelow(country, view, presentChildren(country, view, ROOT)[2]!).map((species) => layout.cellOf[species]!);
  const near = frame(layout, cells);
  for (const cell of cells) {
    const { x, y } = layout.cells[cell]!;
    expect(Math.hypot(x - near.x, y - near.y)).toBeLessThan(near.reach);
  }
  const far = { x: 0, y: 0, reach: layout.radius };
  expect(between(far, near, 0)).toEqual(far);
  expect(between(far, near, 1).x).toBeCloseTo(near.x);
  expect(between(far, near, 1).reach).toBeCloseTo(near.reach);
});
