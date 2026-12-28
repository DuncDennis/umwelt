import { describe, expect, it } from "vitest";
import { ROOT, indexCountry, viewArea, type CountryFile } from "../data/country";
import { MOST, REST, circleTowards, circlesOf, depthOf, inside, outside, pageTowards } from "./circles";

/** One kingdom with one class, which has 20 orders of 1 to 20 species each, and a second kingdom. */
function manyOrders() {
  const taxa: CountryFile["taxa"] = { id: [], parent: [], rank: [], name: [], en: [], de: [] };
  const add = (parent: number, rank: number, name: string) => {
    taxa.id.push(taxa.id.length + 1);
    taxa.parent.push(parent);
    taxa.rank.push(rank);
    taxa.name.push(name);
    taxa.en.push("");
    taxa.de.push("");
    return taxa.id.length - 1;
  };
  const kingdom = add(-1, 0, "kingdom");
  const other = add(-1, 0, "other");
  const large = add(kingdom, 1, "class");
  const orders = Array.from({ length: 20 }, (_, i) => add(large, 2, `order ${i + 1}`));
  const species = orders.flatMap((order, i) => Array.from({ length: i + 1 }, () => add(order, 3, "species")));
  species.push(add(other, 3, "species"));
  const country = indexCountry({
    country: { id: "XX", name: "Testland", local: "Testland" },
    ranks: ["kingdom", "class", "order", "species"],
    taxa,
    countries: [{ id: "XA", name: "Aland", local: "Aland" }],
    areas: [{
      id: "XA-NO", name: "North", local: "Nord",
      species: species.map((_, i) => (i === 0 ? 0 : 1)), records: species.map(() => 5),
    }],
  });
  return { country, view: viewArea(country, "XX"), kingdom, large, orders };
}

const { country, view, kingdom, large, orders } = manyOrders();

describe("levels of the map", () => {
  it("never shows more than a handful of circles, and reaches every branch", () => {
    const seen: number[] = [];
    let focus = { taxon: large, page: 0 };
    for (;;) {
      const circles = circlesOf(country, view, focus);
      expect(circles.length).toBeLessThanOrEqual(MOST);
      seen.push(...circles.flatMap(({ taxon }) => (taxon === null ? [] : [taxon])));
      const rest = circles.find(({ key }) => key === REST);
      if (!rest) break;
      focus = inside(country, view, focus, rest)!;
    }
    expect(seen.sort((a, b) => a - b)).toEqual(orders);
  });

  it("keeps circles inside their level and apart from each other", () => {
    for (const taxon of [ROOT, large, ...orders]) {
      const circles = circlesOf(country, view, { taxon, page: 0 });
      circles.forEach((a, i) => {
        expect(Math.hypot(a.x, a.y) + a.r).toBeLessThanOrEqual(1);
        for (const b of circles.slice(i + 1)) {
          expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(a.r + b.r);
        }
      });
    }
  });

  it("goes in and back out the same way", () => {
    const start = { taxon: ROOT, page: 0 };
    const circle = circleTowards(country, view, start, { taxon: large, page: 0 })!;
    expect(circle.taxon).toBe(kingdom);
    const next = inside(country, view, start, circle)!;
    expect(next).toEqual({ taxon: large, page: 0 });
    expect(outside(country, view, next)).toEqual(start);
    expect([depthOf(country, view, start), depthOf(country, view, next)]).toEqual([0, 1]);
  });

  it("returns to the page that holds the branch", () => {
    const smallest = orders[0]!;
    const page = pageTowards(country, view, large, smallest);
    expect(circlesOf(country, view, { taxon: large, page }).some(({ taxon }) => taxon === smallest)).toBe(true);
    expect(outside(country, view, { taxon: smallest, page: 0 })).toEqual({ taxon: large, page });
    expect(circleTowards(country, view, { taxon: large, page: 0 }, { taxon: smallest, page: 0 })?.key).toBe(REST);
  });

  it("has no way from one branch into another", () => {
    expect(circleTowards(country, view, { taxon: orders[19]!, page: 0 }, { taxon: orders[18]!, page: 0 })).toBeNull();
  });
});
