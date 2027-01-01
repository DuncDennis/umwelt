import { describe, expect, it } from "vitest";
import raw from "../../public/data/CE.json?raw";
import { indexCountry, type CountryFile } from "../data/country";
import { iconOf } from "./Badge";
import { CHALLENGES, type Spot } from "./challenges";
import { ALL, AROUND, LINES, REGIONS, SEA, areaAt, areasOf, grid, kmTo, outlineOf, partAt, pathTo, pointAt, project, regionAt, shapeOf, titleOf, type Mapped } from "./land";
import { BADGE, markAt, marksOf } from "./marks";

const MUNICH: Spot = [48.137, 11.575];
const CATHEDRAL: Spot = [48.2085, 16.373];
const KAHLENBERG: Spot = [48.2745, 16.3344];
const PARIS: Spot = [48.857, 2.352];

const forest: Mapped = { id: "forest", title: { en: "Forest", de: "Wald" }, icon: "beech", border: CHALLENGES[0]!.border };
const garden: Mapped = { id: "garden", title: "Garten", icon: "squirrel", circle: [48.164, 11.605, 3] };
const birds: Mapped = { ...garden, id: "birds" };
const zoo: Mapped = { id: "zoo", title: "Zoo", icon: "stag", circle: [48.168, 16.215, 3.5] };
const city: Mapped = { id: "city", title: "City", icon: "town", regions: ["DE-HH"] };
const alps: Mapped = { id: "alps", title: "Alps", icon: "gentian", regions: ["CH"] };
const small: Mapped = { id: "small", title: "Small", icon: "flower", regions: ["LI"] };
const areas = areasOf([forest, garden, birds, zoo, city, alps, small]);
const named = (id: string) => areas.find((area) => area.id === id)!;
const idAt = (spot: Spot) => {
  const { x, y } = project(spot);
  return REGIONS[regionAt(x, y)];
};

describe("the land", () => {
  it("has the regions of the species data", () => {
    const country = indexCountry(JSON.parse(raw) as CountryFile);
    expect([...REGIONS]).toEqual(country.regions.map(({ id }) => id));
  });
  it("puts places into their region", () => {
    expect([MUNICH, CATHEDRAL, [52.52, 13.4], [47.11, 9.58], [50.06, 19.94], [46.05, 14.51]].map((spot) => idAt(spot as Spot)))
      .toEqual(["DE-BY", "AT-9", "DE-BE", "LI", "PL-MA", "SI-LJ"]);
    expect(idAt(PARIS)).toBeUndefined();
  });
  it("keeps distances", () => {
    const [a, b] = [project(MUNICH), project(CATHEDRAL)];
    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeCloseTo(355, -1);
  });
  it("has the same region on a border line as on the grid", () => {
    for (let cell = 0; cell < grid.region.length; cell += 97) {
      const { x, y } = pointAt(cell);
      expect(regionAt(x, y)).toBe(grid.region[cell]);
    }
  });
  it("gives every region its size", () => {
    const size = (id: string) => named(id).size;
    // In square kilometres
    expect(size("AT")).toBeGreaterThan(83_879 * 0.98);
    expect(size("AT")).toBeLessThan(83_879 * 1.02);
    expect(size("DE-BY")).toBeGreaterThan(70_542 * 0.98);
    expect(size("DE-BY")).toBeLessThan(70_542 * 1.02);
  });
  it("is outlined in closed loops", () => {
    for (const region of [SEA, AROUND, ...REGIONS.keys()]) {
      const ends = new Map<string, number>();
      for (const { sides, corners } of LINES) {
        if (!sides.includes(region)) continue;
        for (const end of [corners.slice(0, 2), corners.slice(-2)].map(String)) ends.set(end, (ends.get(end) ?? 0) + 1);
      }
      expect([...ends.values()].every((count) => count % 2 === 0)).toBe(true);
    }
    const loops = (ids: string[]) => outlineOf(new Set(ids.map((id) => REGIONS.indexOf(id)))).split("M").length - 1;
    // Around Brandenburg and around Berlin in it
    expect(loops(["DE-BB"])).toBe(2);
    expect(loops(["DE-BB", "DE-BE"])).toBe(1);
  });
});

describe("the areas with challenges", () => {
  it("count a challenge once in each area", () => {
    expect(areas[ALL]!.all.size).toBe(7);
    expect(named("AT").all.size).toBe(2);
    expect(named("DE").all.size).toBe(3);
    expect(named("DE-BY").all.size).toBe(2);
    expect(named("DE-BE").all.size).toBe(0);
  });
  it("have a place on both sides of a border", () => {
    expect(named("AT-9").all).toContain(0);
    expect(named("AT-3").all).toContain(0);
    expect(named("AT-1").all).not.toContain(0);
  });
  it("share a place between challenges with the same border", () => {
    const places = named("DE-BY").inner.map((index) => areas[index]!);
    expect(places.map(({ own }) => own)).toEqual([[1, 2]]);
  });
  it("hold whole countries and states without a place", () => {
    expect(named("DE-HH").own).toEqual([4]);
    expect(named("CH").own).toEqual([5]);
    expect(named("CH-ZH").all.size).toBe(0);
    expect(named("LI").inner).toEqual([]);
  });
  it("lead from Central Europe inwards", () => {
    const place = named("AT-3").inner[0]!;
    expect(pathTo(areas, place).map((index) => areas[index]!.kind)).toEqual(["all", "country", "state", "place"]);
  });
  it("are found at a spot, down to the smallest place", () => {
    expect(areas[areaAt(areas, KAHLENBERG)!]!.own).toEqual([0]);
    expect(areas[areaAt(areas, [48.168, 16.215])!]!.own).toEqual([3]);
    expect(areas[areaAt(areas, CATHEDRAL)!]!.id).toBe("AT-9");
    expect(areas[areaAt(areas, [47.11, 9.58])!]!.id).toBe("LI");
    expect(areaAt(areas, PARIS)).toBeNull();
  });
  it("can be hit from a little away", () => {
    const { x, y } = project([47.11, 9.58]);
    expect(partAt(areas, ALL, x, y, 0)).toBe(named("LI").index);
    expect(partAt(areas, ALL, -5000, 0, 3)).toBeNull();
  });
});

describe("a challenge on the map", () => {
  it("is as far away as its place", () => {
    expect(kmTo(areas, 0, KAHLENBERG)).toBe(0);
    expect(kmTo(areas, 0, CATHEDRAL)).toBeGreaterThan(1);
    expect(kmTo(areas, 0, CATHEDRAL)).toBeLessThan(9);
    expect(kmTo(areas, 0, MUNICH)).toBeGreaterThan(280);
  });
  it("has a circle of its size, however small", () => {
    for (const km of [0.1, 20]) {
      const made = areasOf([{ ...garden, circle: [48.1, 11.5, km] }]);
      const place = made.find(({ kind }) => kind === "place")!;
      expect(place.size / (Math.PI * km ** 2)).toBeCloseTo(1, 1);
      expect(shapeOf(place).match(/M/g)).toHaveLength(1);
    }
  });
  it("shows the title in the language that it has", () => {
    expect(titleOf(forest, "de")).toBe("Wald");
    expect(titleOf(garden, "en")).toBe("Garten");
    expect(titleOf({ ...garden, title: { de: "Nur deutsch" } }, "en")).toBe("Nur deutsch");
  });
  it("has the drawing of a group or a tag, or a tree", () => {
    expect(iconOf("beech")).toContain("Fagales");
    expect(iconOf("town")).toContain("town");
    expect(iconOf("no such drawing")).toBe(iconOf("tree"));
    for (const { icon } of CHALLENGES) expect(iconOf(icon)).not.toBe(iconOf("no such drawing"));
  });
});

describe("the symbols", () => {
  const camera = { x: project(KAHLENBERG).x, y: project(KAHLENBERG).y, reach: 60 };
  const marks = marksOf(areas, named("AT-3").index, (target) => `Name ${target}`, camera, 390, 370);
  it("do not cover each other, and can be hit", () => {
    expect(marks).toHaveLength(2);
    const [a, b] = marks as [(typeof marks)[0], (typeof marks)[0]];
    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(BADGE);
    expect(markAt(marks, a.x, a.y)).toBe(a);
    expect(markAt(marks, 5, 5)).toBeUndefined();
  });
  it("are the badges themselves where a challenge holds in the whole area", () => {
    expect(marksOf(areas, named("DE-HH").index, () => "", camera, 390, 370).map(({ target }) => target)).toEqual([~4]);
  });
});
