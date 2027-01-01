import { describe, expect, it } from "vitest";
import raw from "../../public/data/CE.json?raw";
import { indexCountry, type CountryFile } from "../data/country";
import { iconOf } from "./Badge";
import type { Spot } from "./challenges";
import viennaForest from "./files/vienna-forest.json";
import { GAP, clustersOf, shownAt } from "./clusters";
import { AROUND, LANDS, LINES, REGIONS, SEA, grid, holdsAt, isCovered, isIn, kmTo, outlineOf, pointAt, project, regionAt, shapeOf, sitesOf, spotAt, titleOf, type Mapped } from "./land";
import { namesOf } from "./names";

const MUNICH: Spot = [48.137, 11.575];
const CATHEDRAL: Spot = [48.2085, 16.373];
const KAHLENBERG: Spot = [48.2745, 16.3344];
const PARIS: Spot = [48.857, 2.352];

const forest: Mapped = { id: "forest", title: { en: "Forest", de: "Wald" }, icon: "beech", border: viennaForest.border as unknown as Spot[] };
const garden: Mapped = { id: "garden", title: "Garten", icon: "squirrel", circle: [48.164, 11.605, 3] };
const birds: Mapped = { ...garden, id: "birds" };
const zoo: Mapped = { id: "zoo", title: "Zoo", icon: "stag", circle: [48.168, 16.215, 3.5] };
const city: Mapped = { id: "city", title: "City", icon: "town", regions: ["DE-HH"] };
const alps: Mapped = { id: "alps", title: "Alps", icon: "gentian", regions: ["CH"] };
const small: Mapped = { id: "small", title: "Small", icon: "flower", regions: ["LI"] };
const all = [forest, garden, birds, zoo, city, alps, small];
const sites = sitesOf(all);
const landOf = (id: string) => LANDS.find((land) => land.id === id)!;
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
  it("finds the way back from the map to the earth", () => {
    for (const spot of [MUNICH, CATHEDRAL, PARIS, [50.4, 14.6], [54.9, 8.3]] as Spot[]) {
      const [lat, lon] = spotAt(project(spot));
      expect(lat).toBeCloseTo(spot[0], 6);
      expect(lon).toBeCloseTo(spot[1], 6);
    }
  });
  it("has the same region on a border line as on the grid", () => {
    for (let cell = 0; cell < grid.region.length; cell += 97) {
      const { x, y } = pointAt(cell);
      expect(regionAt(x, y)).toBe(grid.region[cell]);
    }
  });
  it("gives every region its size", () => {
    const size = (id: string) => landOf(id).size;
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

describe("the place of a challenge", () => {
  it("is named after the states that it lies in, or the land that it was made for", () => {
    expect(sites.map(({ where }) => where)).toEqual([["AT-3", "AT-9"], ["DE-BY"], ["DE-BY"], ["AT-3", "AT-9"], ["DE-HH"], ["CH"], ["LI"]]);
  });
  it("has its badge inside, also if it crosses a border", () => {
    sites.forEach((site) => expect(holdsAt(site, site.spot.x, site.spot.y)).toBe(true));
  });
  it("keeps the badges of one area apart", () => {
    const [a, b] = [sites[1]!.spot, sites[2]!.spot];
    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(1.5);
  });
  it("is as far away as its border", () => {
    expect(kmTo(sites[0]!, KAHLENBERG)).toBe(0);
    expect(kmTo(sites[0]!, CATHEDRAL)).toBeGreaterThan(1);
    expect(kmTo(sites[0]!, CATHEDRAL)).toBeLessThan(9);
    expect(kmTo(sites[0]!, MUNICH)).toBeGreaterThan(280);
    expect(kmTo(sites[5]!, [46.95, 7.45])).toBe(0);
  });
  it("has the size of its circle, however small", () => {
    for (const km of [0.1, 20]) {
      const [site] = sitesOf([{ ...garden, circle: [48.1, 11.5, km] }]);
      expect(site!.size / (Math.PI * km ** 2)).toBeCloseTo(1, 1);
      expect(shapeOf(site!).match(/M/g)).toHaveLength(1);
    }
  });
  it("is on a part of the map that shows some of it", () => {
    const around = (spot: Spot, km: number) => {
      const { x, y } = project(spot);
      return { left: x - km, right: x + km, top: y - km, bottom: y + km };
    };
    expect(sites.map((site) => isIn(site, around(KAHLENBERG, 3)))).toEqual([true, false, false, false, false, false, false]);
    // Inside Switzerland, between the points that stand for it
    expect(isIn(sites[5]!, around([46.95, 7.45], 0.2))).toBe(true);
  });
  it("can only be looked for in Central Europe", () => {
    expect([MUNICH, [47.11, 9.58], PARIS].map((spot) => isCovered(spot as Spot))).toEqual([true, true, false]);
  });
});

describe("a challenge", () => {
  it("shows the title in the language that it has", () => {
    expect(titleOf(forest, "de")).toBe("Wald");
    expect(titleOf(garden, "en")).toBe("Garten");
    expect(titleOf({ ...garden, title: { de: "Nur deutsch" } }, "en")).toBe("Nur deutsch");
  });
  it("has the drawing of a group or a tag, or a tree", () => {
    expect(iconOf("beech")).toContain("Fagales");
    expect(iconOf("town")).toContain("town");
    expect(iconOf("no such drawing")).toBe(iconOf("tree"));
  });
});

describe("the numbers on the map", () => {
  const clusters = clustersOf(sites.map(({ spot }) => spot));
  const scales = [0.05, 0.1, 0.3, 0.7, 1.5, 4, 10, 39];
  it("count every challenge once, at any zoom", () => {
    for (const scale of scales) {
      const members = shownAt(clusters, scale).flatMap(({ members }) => members);
      expect(members.toSorted((a, b) => a - b)).toEqual([...all.keys()]);
    }
  });
  it("come apart when the map gets closer, until each challenge has its badge", () => {
    const counts = scales.map((scale) => shownAt(clusters, scale).length);
    expect(counts).toEqual(counts.toSorted((a, b) => a - b));
    expect(counts[0]).toBe(1);
    // The closest view, on a phone
    expect(counts.at(-1)).toBe(all.length);
  });
  it("stand for what is too close, and do not cover each other", () => {
    for (const scale of scales) {
      const shown = shownAt(clusters, scale);
      shown.forEach((a, i) => shown.slice(i + 1).forEach((b) => expect(Math.hypot(a.x - b.x, a.y - b.y) * scale).toBeGreaterThan(GAP * 0.8)));
    }
  });
  it("leave room for names", () => {
    const camera = { ...sites[0]!.spot, reach: 25 };
    const shown = shownAt(clusters, 390 / 2 / 25);
    const names = namesOf(shown, camera, 390, 370, (challenge) => titleOf(all[challenge]!, "en"), (id) => id);
    expect(names.map(({ text }) => text)).toContain("Forest");
    expect(names.map(({ key }) => key)).toContain("AT-9");
    expect(namesOf([], { x: 0, y: 0, reach: 600 }, 390, 370, String, (id) => id).every(({ kind }) => kind === "country")).toBe(true);
  });
});
