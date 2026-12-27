import { RANKS } from "@umwelt/game-core";
import { expect, test } from "vitest";
import plan from "../../public/data/DE-world.json?raw";
import raw from "../../public/data/DE.json?raw";
import {
  KINGDOMS, ROOT, indexCountry, isSpecies, lineage, presentChildren, speciesBelow, viewArea, type CountryFile,
} from "../data/country";
import { between, frame } from "./camera";
import { STEPS, X, Y } from "./grid";
import { layoutOf } from "./layout";
import { FOUND, glowOf } from "./light";
import { planWorld } from "./plan";
import { badgesFor, regionOf } from "./World";

const country = indexCountry(JSON.parse(raw) as CountryFile, KINGDOMS);
const view = viewArea(country, country.file.country.id);
const layout = layoutOf(country, JSON.parse(plan) as number[]);
const { rank } = country.file.taxa;
const cellsOf = (group: number) => speciesBelow(country, view, group).map((species) => layout.cellOf[species]!);

test("the saved plan is up to date (npm run world -w @umwelt/web)", () => {
  expect(JSON.stringify(planWorld(country, view)) === plan).toBe(true);
}, 20_000);

test("every species has exactly one hexagon of land", () => {
  const species = speciesBelow(country, view, ROOT);
  expect(species.every((taxon) => layout.speciesAt[layout.cellOf[taxon]!] === taxon)).toBe(true);
  expect(layout.speciesAt.filter((taxon) => taxon >= 0)).toHaveLength(species.length);
});

test("every group from the classes down is one connected region", () => {
  const broken: number[] = [];
  const check = (group: number) => {
    const region = new Set(cellsOf(group));
    const queue = [[...region][0]!];
    region.delete(queue[0]!);
    for (const cell of queue) for (const step of STEPS) if (region.delete(cell + step)) queue.push(cell + step);
    if (region.size > 0 && rank[group]! >= RANKS.indexOf("class")) broken.push(group);
    for (const child of presentChildren(country, view, group)) if (!isSpecies(country, child)) check(child);
  };
  presentChildren(country, view, ROOT).forEach(check);
  expect(broken).toEqual([]);
});

test("the sea separates continents, phyla and classes", () => {
  const top = (species: number) => lineage(country, species).filter((taxon) => rank[taxon]! <= RANKS.indexOf("class")).join();
  const touching = layout.cellOf.filter((cell, taxon) =>
    cell >= 0 && STEPS.some((step) => layout.speciesAt[cell + step]! >= 0 && top(layout.speciesAt[cell + step]!) !== top(taxon)));
  expect(touching).toHaveLength(0);
});

test("a region is a branch of the focus, or of the first group around both", () => {
  const [animals, plants] = presentChildren(country, view, ROOT) as [number, number];
  const species = view.best[plants]!;
  const path = lineage(country, species);
  expect(regionOf(country, ROOT, species)).toBe(plants);
  expect(regionOf(country, animals, species)).toBe(plants);
  expect(regionOf(country, path[2]!, species)).toBe(path[3]);
  expect(regionOf(country, path.at(-2)!, species)).toBe(species);
});

test("a hexagon gets brighter with every unlocked group", () => {
  const path = lineage(country, view.best[presentChildren(country, view, ROOT)[0]!]!);
  const species = path.at(-1)!;
  expect(path).toHaveLength(RANKS.length);
  expect(path.map((_, i) => glowOf(country, new Set(path.slice(0, i)))[species])).toEqual(path.map((_, i) => i));
  expect(glowOf(country, new Set(path))[species]).toBe(FOUND);
});

test("the camera holds a whole group and moves without a jump", () => {
  const cells = cellsOf(presentChildren(country, view, ROOT)[2]!);
  const height = 1.2;
  const near = frame(cells, height);
  for (const cell of cells) {
    expect(Math.abs(X[cell]! - near.x)).toBeLessThan(near.reach);
    expect(Math.abs(Y[cell]! - near.y)).toBeLessThan(near.reach * height);
  }
  const far = { x: 0, y: 0, reach: 150 };
  expect(between(far, near, 0)).toEqual(far);
  expect(between(far, near, 1).x).toBeCloseTo(near.x);
  expect(between(far, near, 1).reach).toBeCloseTo(near.reach);
});

test("pictures on the map belong to finds, the newest first, and never overlap", () => {
  const newest = speciesBelow(country, view, ROOT).filter((_, i) => i % 40 === 0);
  const glow = glowOf(country, new Set(newest.slice(1)));
  const camera = frame(newest.map((species) => layout.cellOf[species]!), 1);
  const size = 6;
  const badges = badgesFor(layout, newest, glow, camera, 1, size, []);
  expect(badges.length).toBeGreaterThan(20);
  expect(badges[0]!.species).toBe(newest[1]);
  expect(badges.every(({ species }) => glow[species] === FOUND)).toBe(true);
  for (const a of badges) {
    for (const b of badges) if (a !== b) expect(Math.hypot(X[a.cell]! - X[b.cell]!, Y[a.cell]! - Y[b.cell]!)).toBeGreaterThan(1.7 * size);
  }
  const name = { x: X[badges[0]!.cell]!, y: Y[badges[0]!.cell]!, halfWidth: 1, halfHeight: 1 };
  expect(badgesFor(layout, newest, glow, camera, 1, size, [name]).map(({ species }) => species)).not.toContain(newest[1]);
});

test("up close, every find has its picture", () => {
  const birds = speciesBelow(country, view, country.positionOf.get(3)!);
  const camera = frame(birds.map((species) => layout.cellOf[species]!), 1);
  expect(badgesFor(layout, birds, glowOf(country, new Set(birds)), camera, 1, 1, [])).toHaveLength(birds.length);
});
