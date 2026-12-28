import { describe, expect, it } from "vitest";
import { assignTiers } from "./rarity";

/** The tiers of species with these numbers of records, in the same order. */
const tiersOf = (...records: number[]) => [...assignTiers(new Map(records.map((count, i) => [i, count]))).values()];

describe("assignTiers", () => {
  it("goes by the share of records that belong to rarer species", () => {
    expect(tiersOf(1_000_000, 100_000, 30_000, 5_000, 500)).toEqual(["common", "uncommon", "rare", "epic", "legendary"]);
  });

  it("follows the share of records, not the number of species", () => {
    // 100 species share a tenth of the records, and one species has the rest.
    const tiers = tiersOf(90_000, ...Array.from({ length: 100 }, (_, i) => 50 + i));
    expect(tiers[0]).toBe("common");
    expect(tiers.filter((tier) => tier === "uncommon").length).toBeGreaterThan(30);
  });

  it("does not change when only the overall recording effort grows", () => {
    const quiet = [1, 5, 40, 300, 2_000];
    expect(tiersOf(...quiet.map((records) => records * 100))).toEqual(tiersOf(...quiet));
  });

  it("does not make a single record legendary where such species have many of the records", () => {
    expect(new Set(tiersOf(100, ...Array<number>(50).fill(1)))).toEqual(new Set(["common", "uncommon"]));
  });

  it("does not call the only species of an area rare", () => {
    expect(tiersOf(1)).toEqual(["common"]);
  });

  it("keeps species with equally many records in the same tier", () => {
    expect(new Set(tiersOf(3, 3, 3)).size).toBe(1);
  });

  it("accepts an empty area, but no species without records", () => {
    expect(tiersOf()).toEqual([]);
    expect(() => tiersOf(5, 0)).toThrow(RangeError);
  });
});
