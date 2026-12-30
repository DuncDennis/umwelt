import { RANKS } from "@umwelt/game-core";
import { expect, test } from "vitest";
import plan from "../../public/data/CE-world.json?raw";
import raw from "../../public/data/CE.json?raw";
import {
  KINGDOMS, ROOT, indexCountry, isSpecies, lineage, presentChildren, settle, speciesBelow, viewArea, type CountryFile,
} from "../data/country";
import { labOf, type Rgb } from "../hex/color";
import { glimpseOf, groupsWithin } from "./ahead";
import { between, covers, drifted, driftOf, frame, keepInside } from "./camera";
import { STEPS, X, Y, cellAtGrid, cellsWithin } from "./grid";
import { labelsOf, spotOf, symbolWidth } from "./labels";
import { around, layoutOf } from "./layout";
import { FOUND, LOCKED, OPEN, OUTSIDE, averagesOf, darknessOf, glowOf, groundOf, isNamed, patchesOf, regionsOf, shade, tintsOf } from "./light";
import { outlineOf } from "./outline";
import { planWorld, type Relatives, type Tree } from "./plan";
import { sceneOf } from "./scene";
import tree from "./tree.json?raw";
import { branchNear, branchToward, pickPictures } from "./pick";

const country = indexCountry(JSON.parse(raw) as CountryFile, KINGDOMS);
const view = viewArea(country, country.file.country.id);
const layout = layoutOf(country, JSON.parse(plan) as number[]);
const relatives = JSON.parse(tree) as Relatives;
const { rank } = country.file.taxa;
interface Place { x: number; y: number; cells: number[] }
const cellsOf = (group: number) => speciesBelow(country, view, group).map((species) => layout.cellOf[species]!);

test("the saved plan is up to date (npm run world -w @umwelt/web)", () => {
  expect(JSON.stringify(planWorld(country, view, relatives)) === plan).toBe(true);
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

test("groups in one class share a border with their closest relatives", () => {
  const { positionOf } = country;
  const membersOf = (branch: Tree): number[] => (typeof branch === "number" ? [positionOf.get(branch)!] : branch.flatMap(membersOf));
  const apart: number[][] = [];
  const check = (branch: Tree) => {
    if (typeof branch === "number") return;
    branch.forEach(check);
    if (branch.length !== 2) return;
    const [land, other] = branch.map((side) => new Set(membersOf(side).flatMap(cellsOf))) as [Set<number>, Set<number>];
    if (![...land].some((cell) => STEPS.some((step) => other.has(cell + step)))) apart.push(membersOf(branch));
  };
  for (const [group, branch] of Object.entries(relatives)) {
    const position = positionOf.get(Number(group));
    if (position !== undefined && rank[position]! >= RANKS.indexOf("class")) check(branch);
  }
  expect(apart).toEqual([]);
});

test("the sea separates continents, phyla and classes", () => {
  const top = (species: number) => lineage(country, species).filter((taxon) => rank[taxon]! <= RANKS.indexOf("class")).join();
  const touching = layout.cellOf.filter((cell, taxon) =>
    cell >= 0 && STEPS.some((step) => layout.speciesAt[cell + step]! >= 0 && top(layout.speciesAt[cell + step]!) !== top(taxon)));
  expect(touching).toHaveLength(0);
});

test("the kingdoms lie as in the logo: animals above, plants on the left, fungi on the right", () => {
  const [animals, plants, fungi] = presentChildren(country, view, ROOT).map((kingdom) => {
    const cells = cellsOf(kingdom);
    const mean = (along: Float32Array) => cells.reduce((sum, cell) => sum + along[cell]!, 0) / cells.length;
    return { x: mean(X), y: mean(Y), cells };
  }) as [Place, Place, Place];
  expect(Math.min(plants.y, fungi.y)).toBeGreaterThan(animals.y);
  expect(plants.x).toBeLessThan(animals.x);
  expect(fungi.x).toBeGreaterThan(plants.x);
  // Wide water lies between them.
  const kingdomAt = (cell: number) => (layout.speciesAt[cell]! < 0 ? ROOT : lineage(country, layout.speciesAt[cell]!)[0]!);
  for (const { cells } of [animals, plants]) expect(around(cells, 12).every(([cell]) => kingdomAt(cell) === ROOT || kingdomAt(cell) === kingdomAt(cells[0]!))).toBe(true);
});

test("a region is a branch of the focus, and everything else is outside", () => {
  const [animals, plants] = presentChildren(country, view, ROOT) as [number, number];
  const species = view.best[plants]!;
  const path = lineage(country, species);
  expect(regionsOf(country, ROOT)[species]).toBe(plants);
  expect(regionsOf(country, animals)[species]).toBe(ROOT);
  expect(regionsOf(country, animals)[animals]).toBe(ROOT);
  expect(regionsOf(country, path[2]!)[species]).toBe(path[3]);
  expect(regionsOf(country, path.at(-2)!)[species]).toBe(species);
});

test("only the branches of the focus react to the pointer, and the sea beside them", () => {
  const [animals, plants] = presentChildren(country, view, ROOT) as [number, number];
  const branch = new Int32Array(layout.speciesAt.length).fill(-1);
  for (const child of presentChildren(country, view, animals)) for (const cell of cellsOf(child)) branch[cell] = child;
  for (const child of presentChildren(country, view, animals)) expect(branchNear(layout, branch, cellsOf(child)[0]!, 3)).toBe(child);
  expect(cellsOf(plants).every((cell) => branchNear(layout, branch, cell, 3) === null)).toBe(true);
  const coast = (group: number) => cellsOf(group).flatMap((cell) => STEPS.map((step) => cell + step)).find((cell) => layout.speciesAt[cell]! < 0)!;
  expect(branch[coast(animals)]).toBe(-1);
  expect(lineage(country, branchNear(layout, branch, coast(animals), 1)!)[0]).toBe(animals);
  expect(branchNear(layout, branch, coast(plants), 1)).toBeNull();
});

test("a find unlocks its own branch at every level, and nothing beside it", () => {
  const path = lineage(country, view.best[presentChildren(country, view, ROOT)[0]!]!);
  const species = path.at(-1)!;
  const unlocked = new Set(path);
  expect(path).toHaveLength(RANKS.length);
  [ROOT, ...path.slice(0, -1)].forEach((focus, i) => {
    const glow = glowOf(country, regionsOf(country, focus), unlocked);
    for (const region of presentChildren(country, view, focus)) {
      const states = new Set(speciesBelow(country, view, region).filter((one) => one !== species).map((one) => glow[one]!));
      if (region === path[i]) expect([...states].every((state) => state === OPEN)).toBe(true);
      else expect([...states]).toEqual([LOCKED]);
      expect(isNamed(country, unlocked, region)).toBe(focus === ROOT || focus === path.at(-2) || region === path[i]);
    }
    expect(glow[species]).toBe(FOUND);
    const inside = new Set(speciesBelow(country, view, focus));
    for (const one of speciesBelow(country, view, ROOT)) expect(glow[one] === OUTSIDE).toBe(!inside.has(one));
  });
});

test("a find tells the names of all species in its genus, and of no others", () => {
  const genus = speciesBelow(country, view, ROOT).map((one) => lineage(country, one).at(-2)!).find((one) => view.species[one]! > 5)!;
  const [found, ...others] = speciesBelow(country, view, genus) as [number, ...number[]];
  const unlocked = new Set(lineage(country, found));
  const named = speciesBelow(country, view, ROOT).filter((one) => isNamed(country, unlocked, one));
  expect(new Set(named)).toEqual(new Set([found, ...others]));
  // They still count as not found.
  const glow = glowOf(country, regionsOf(country, genus), unlocked);
  expect(others.every((one) => glow[one] === LOCKED)).toBe(true);
});

test("the map is as fine as what is unlocked, at every level", () => {
  const path = lineage(country, view.best[presentChildren(country, view, ROOT)[0]!]!);
  const species = speciesBelow(country, view, ROOT);
  const unlocked = new Set(path);
  [ROOT, ...path.slice(0, -1)].forEach((focus) => {
    const patches = patchesOf(country, regionsOf(country, focus), unlocked);
    const inside = new Set(speciesBelow(country, view, focus));
    for (const one of species) {
      const own = lineage(country, one);
      const firstLocked = own.slice(own.indexOf(focus) + 1).find((taxon) => !unlocked.has(taxon));
      expect(patches[one]).toBe(inside.has(one) ? firstLocked ?? one : ROOT);
    }
  });
  const groups = new Set(species.flatMap((one) => lineage(country, one).slice(0, -1)));
  const all = patchesOf(country, regionsOf(country, ROOT), groups);
  expect(species.every((one) => all[one] === one)).toBe(true);
});

test("the deeper a group is locked, the closer it is to its true colour", () => {
  const path = lineage(country, view.best[presentChildren(country, view, ROOT)[0]!]!);
  const dark = path.slice(1).map((group) => darknessOf(country, group));
  expect(dark).toEqual([...dark].sort((a, b) => b - a));
  expect(new Set(dark).size).toBe(dark.length);
  expect(dark[0]).toBeLessThan(1);
  expect(dark.at(-1)).toBe(0);
});

test("the colour of a group is the average of its species", () => {
  const tints = tintsOf(country, view, layout);
  const averages = averagesOf(country, layout, tints);
  for (const group of presentChildren(country, view, ROOT)) {
    const all = speciesBelow(country, view, group);
    expect(averages.hue[group]).toBeCloseTo(all.reduce((sum, one) => sum + tints.hue[one]!, 0) / all.length, 2);
    expect(averages.hue[all[0]!]).toBe(tints.hue[all[0]!]);
  }
});

test("a zoom stops in front of a locked branch", () => {
  const { parent } = country.file.taxa;
  const only = parent.findIndex((above, taxon) =>
    above !== ROOT && !isSpecies(country, taxon) && view.species[taxon]! > 0 && presentChildren(country, view, above).length === 1);
  const above = parent[only]!;
  expect(settle(country, view, above)).not.toBe(above);
  expect(settle(country, view, above, () => false)).toBe(above);
});

test("the camera holds a whole group and moves without a jump", () => {
  const cells = cellsOf(presentChildren(country, view, ROOT)[2]!);
  const height = 1.2;
  const near = frame(cells, height);
  for (const cell of cells) {
    expect(Math.abs(X[cell]! - near.x)).toBeLessThan(near.reach);
    expect(Math.abs(Y[cell]! - near.y)).toBeLessThan(near.reach * height);
  }
  // The legend lies on the lower edge, and the group stays above it.
  const foot = 0.15;
  const above = frame(cells, height, foot);
  for (const cell of cells) {
    expect(above.y - Y[cell]!).toBeLessThan(above.reach * height);
    expect(Y[cell]! - above.y).toBeLessThan(above.reach * (height - 2 * foot));
  }
  const far = { x: 0, y: 0, reach: 150 };
  expect(between(far, near, 0)).toEqual(far);
  expect(between(far, near, 1).x).toBeCloseTo(near.x);
  expect(between(far, near, 1).reach).toBeCloseTo(near.reach);
});

test("a zoom under the fingers stays on the map and can fade a jump", () => {
  const height = 1.2;
  const [outer, camera] = [{ x: 3, y: -5, reach: 40 }, { x: 60, y: -5, reach: 12 }];
  const kept = keepInside(camera, outer, height);
  expect(kept).toEqual({ x: 31, y: -5, reach: 12 });
  expect(covers(outer, kept, height)).toBe(true);
  expect(keepInside({ ...camera, reach: 90 }, outer, height)).toEqual(outer);
  const back = drifted(outer, driftOf(camera, outer));
  expect(back.x).toBeCloseTo(camera.x);
  expect(back.y).toBeCloseTo(camera.y);
  expect(back.reach).toBeCloseTo(camera.reach);
});

test("fingers zoom into the branch below them, and rather into one that opens", () => {
  const [animals, plants, fungi] = presentChildren(country, view, ROOT) as [number, number, number];
  const regions = [animals, plants, fungi].map((taxon) => ({ taxon, cells: cellsOf(taxon) }));
  const cell = cellsOf(plants)[0]!;
  const toward = (reach: number, ...open: number[]) => branchToward(regions, X[cell]!, Y[cell]!, reach, (branch) => open.includes(branch));
  expect(toward(3, animals, plants, fungi)).toBe(plants);
  expect(toward(3, animals)).toBe(plants);
  expect(toward(500, animals)).toBe(animals);
  expect(branchToward(regions, 9000, 0, 3, (branch) => branch === fungi)).toBe(fungi);
  expect(branchToward(regions, 9000, 0, 3, () => false)).toBeNull();
});

test("an outline goes once around an area and its lakes", () => {
  const middle = layout.cellOf[country.firstSpecies]!;
  const ring = STEPS.map((step) => middle + step);
  expect(outlineOf(new Set([middle])).map(({ length }) => length / 2)).toEqual([6]);
  expect(outlineOf(new Set([middle, ...ring])).map(({ length }) => length / 2)).toEqual([18]);
  expect(outlineOf(new Set(ring)).map(({ length }) => length / 2).sort((a, b) => a - b)).toEqual([6, 18]);
});

test("neighbouring groups differ in colour, the more the higher their rank", () => {
  const { hue, light } = tintsOf(country, view, layout);
  const gaps = new Map<number, number[]>();
  for (const cell of layout.cellOf) {
    if (cell < 0) continue;
    for (const step of STEPS) {
      const [a, b] = [layout.speciesAt[cell]!, layout.speciesAt[cell + step]!];
      if (b < 0) continue;
      const [own, other] = [lineage(country, a), lineage(country, b)];
      const split = own.findIndex((taxon, i) => taxon !== other[i]);
      if (split < 0) continue;
      const level = rank[own[split]!]!;
      if (!gaps.has(level)) gaps.set(level, []);
      gaps.get(level)!.push(Math.hypot((hue[a]! - hue[b]!) * 0.0028, light[a]! - light[b]!));
    }
  }
  const typical = (name: "order" | "family" | "genus") => {
    const all = gaps.get(RANKS.indexOf(name))!.sort((a, b) => a - b);
    return all[all.length >> 1]!;
  };
  expect(typical("order")).toBeGreaterThan(typical("family"));
  expect(typical("family")).toBeGreaterThan(typical("genus"));
  expect(typical("genus")).toBeGreaterThan(0.015);
});

test("locked land is darker than any unlocked land of its kingdom", () => {
  const tints = tintsOf(country, view, layout);
  const averages = averagesOf(country, layout, tints);
  const brightness = (css: string) => labOf(css.match(/\d+/g)!.map(Number) as unknown as Rgb)[0];
  for (const kingdom of presentChildren(country, view, ROOT)) {
    const ground = groundOf(country.file.taxa.id[kingdom]!);
    const species = speciesBelow(country, view, kingdom);
    const groups = [...new Set(species.flatMap((one) => lineage(country, one)))];
    const darkest = Math.min(...species.map((one) => brightness(shade(ground, OPEN, tints.hue[one]!, tints.light[one]! - 0.008, tints.chroma[one]!))));
    expect(Math.max(...groups.map((one) => brightness(shade(ground, LOCKED, averages.hue[one]!, averages.light[one]!, averages.chroma[one]!))))).toBeLessThan(darkest);
  }
});

test("every find in view has a picture, and nothing else has", () => {
  const beetles = speciesBelow(country, view, country.positionOf.get(47208)!);
  const camera = frame(beetles.map((species) => layout.cellOf[species]!), 1);
  const glow = glowOf(country, regionsOf(country, ROOT), new Set(beetles.filter((_, i) => i % 10 === 0)));
  const all = [...pickPictures(layout, glow, camera, 1)];
  expect(all.length).toBe(Math.ceil(beetles.length / 10));
  expect(all.every((species) => glow[species] === FOUND)).toBe(true);
  const some = pickPictures(layout, glow, { ...camera, reach: camera.reach / 3 }, 1).size;
  expect(some).toBeGreaterThan(0);
  expect(some).toBeLessThan(all.length);
});

test("every region has a symbol that stays on its own land and lets it show", () => {
  const [width, height] = [390, 470];
  const groups = [ROOT];
  for (const group of groups) groups.push(...presentChildren(country, view, group).filter((child) => !isSpecies(country, child)));
  const wrong: number[] = [];
  for (const group of new Set(groups.map((one) => settle(country, view, one)))) {
    const scene = sceneOf(country, view, layout, group);
    const camera = frame(scene.regions.flatMap(({ cells }) => cells), height / width);
    const scale = width / 2 / camera.reach;
    const labels = labelsOf(scene, layout, group, glowOf(country, regionsOf(country, group), new Set()), false, camera, width, height);
    if (labels.length !== scene.regions.length) wrong.push(group);
    for (const { taxon, x, y, symbol } of labels) {
      const { cells } = scene.regions.find((region) => region.taxon === taxon)!;
      const [wx, wy, radius] = [camera.x + (x - width / 2) / scale, camera.y + (y - height / 2) / scale, symbol / 2 / scale];
      const gap = (cell: number) => Math.hypot(X[cell]! - wx, Y[cell]! - wy);
      const own = new Set(cells);
      // No hexagon beside the region is covered beyond its rim.
      if (cellsWithin(wx - radius - 1, wx + radius + 1, wy - radius - 1, wy + radius + 1).some((cell) => !own.has(cell) && gap(cell) < radius + 0.49)) wrong.push(taxon);
      if (cells.length === 1 && symbol > 0.61 * Math.sqrt(3) * scale) wrong.push(taxon);
    }
  }
  expect(wrong).toEqual([]);
}, 30_000);

test("a symbol stands at the centre of mass, or on the closest land where it fits", () => {
  const at = (q: number, r: number) => cellAtGrid(q, r);
  const pair = [at(0, 0), at(1, 0)];
  expect(spotOf(pair, 0.7)).toEqual({ x: expect.closeTo(Math.sqrt(3) / 2), y: 0, radius: 0.7 });
  // With a find on one of the two, it goes to the other one.
  expect(spotOf(pair, 0.7, (cell) => cell === pair[0])).toMatchObject({ x: expect.closeTo(Math.sqrt(3)), y: 0 });
  expect(spotOf(pair, 0.7, () => true)).toBeNull();
  // The middle of a ring is a lake.
  const ring = around([at(0, 0)], 4).filter(([, steps]) => steps > 1).map(([cell]) => cell);
  const spot = spotOf(ring, 2)!;
  expect(ring.some((cell) => X[cell] === spot.x && Y[cell] === spot.y)).toBe(true);
  expect(Math.hypot(spot.x, spot.y)).toBeLessThan(5.3);
  // An island far away does not pull it into the sea.
  expect(spotOf([...pair, at(20, 0)], 0.7)).toEqual(spotOf(pair, 0.7));
});

test("a symbol grows with its region, up to a limit", () => {
  const widths = [1, 2, 5, 20, 100, 1000, 10_000].map((count) => symbolWidth(count, 17));
  expect(widths).toEqual([...widths].sort((a, b) => a - b));
  expect(widths[0]).toBeCloseTo(0.6 * 17);
  expect(widths.at(-1)).toBe(64);
});

test("a glimpse of a group has the view of its level, so that pictures made ahead have the right size", () => {
  const unlocked = new Set(speciesBelow(country, view, ROOT).filter((_, i) => i % 40 === 0));
  const groups = [...groupsWithin(country, view, ROOT, (branch) => (isSpecies(country, branch) ? null : settle(country, view, branch)))];
  for (const group of groups.filter((_, i) => i % 50 === 0)) {
    const { regions, single } = sceneOf(country, view, layout, group);
    const glimpse = glimpseOf(country, view, layout, unlocked, group, 0.9);
    expect(glimpse.camera).toEqual(frame(regions.flatMap(({ cells }) => cells), 0.9));
    expect(glimpse.single).toBe(single);
    expect(glimpse.finds.every((species) => unlocked.has(species))).toBe(true);
  }
  // Closer levels come first.
  expect(groups.slice(0, 3).sort()).toEqual(country.childrenOf(ROOT).map((kingdom) => settle(country, view, kingdom)).sort());
});
