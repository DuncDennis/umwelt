import { describe, expect, it } from "vitest";
import { BITS_PER_TIER, TIERS, assignTiers, averageSurprise } from "./rarity";

/** The tiers of species with these numbers of records, in the same order. */
const tiersOf = (...records: number[]) => [...assignTiers(new Map(records.map((count, i) => [i, count]))).values()];

describe("averageSurprise", () => {
  it("is the entropy of the records in bits", () => {
    expect(averageSurprise([7])).toBe(0);
    expect(averageSurprise([5, 5, 5, 5])).toBeCloseTo(2);
    expect(averageSurprise([2, 1, 1])).toBeCloseTo(1.5);
  });
});

describe("assignTiers", () => {
  it("begins above the average record, and then with every step of equal width", () => {
    // Half a tier above the border, one tier apart. The common species hold nearly all records.
    const common = Array<number>(16).fill(2 ** 30);
    const steps = TIERS.slice(1).map((_, i) => 2 ** (30 - BITS_PER_TIER * (i + 0.5)));
    expect(tiersOf(...common, ...steps).slice(15)).toEqual([...TIERS]);
  });

  it("does not change when only the overall recording effort grows", () => {
    const quiet = [1, 5, 40, 300, 2_000];
    expect(tiersOf(...quiet.map((records) => records * 100))).toEqual(tiersOf(...quiet));
  });

  it("calls a species common as long as it is no more surprising than the average record", () => {
    expect(tiersOf(1)).toEqual(["common"]);
    for (const species of [3, 7, 49, 1_000]) expect(new Set(tiersOf(...Array<number>(species).fill(3)))).toEqual(new Set(["common"]));
  });

  it("has no legendary species where there are too few records for one", () => {
    expect(tiersOf(20, 10, 5, 1)).not.toContain("legendary");
  });

  it("accepts an empty group, but no species without records", () => {
    expect(tiersOf()).toEqual([]);
    expect(() => tiersOf(5, 0)).toThrow(RangeError);
  });
});
