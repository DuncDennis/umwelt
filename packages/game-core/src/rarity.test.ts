import { describe, expect, it } from "vitest";
import { assignTiers, rarityBits } from "./rarity";

describe("rarityBits", () => {
  it("uses the regional share where there are no local records", () => {
    expect(rarityBits({ species: 0, group: 0, regionalShare: 0.25 })).toBe(2);
  });

  it("follows local records once there are many", () => {
    const bits = rarityBits({ species: 500_000, group: 1_000_000, regionalShare: 0.01 });
    expect(bits).toBeCloseTo(1, 3);
  });

  it("does not change when only the overall recording effort grows", () => {
    const quiet = rarityBits({ species: 10, group: 1_000, regionalShare: 0.01 });
    const busy = rarityBits({ species: 1_000, group: 100_000, regionalShare: 0.01 });
    expect(quiet).toBeCloseTo(busy, 10);
  });

  it("rejects impossible counts", () => {
    expect(() => rarityBits({ species: 5, group: 4, regionalShare: 0.1 })).toThrow(RangeError);
    expect(() => rarityBits({ species: 0, group: 4, regionalShare: 0 })).toThrow(RangeError);
  });
});

describe("assignTiers", () => {
  it("gives a large group every tier, from common to legendary", () => {
    const tiers = assignTiers(new Map(Array.from({ length: 100 }, (_, i) => [i, i])));
    expect(tiers.get(0)).toBe("common");
    expect(tiers.get(99)).toBe("legendary");
    expect(new Set(tiers.values()).size).toBe(5);
  });

  it("follows the share of records, not the number of species", () => {
    // 100 rare species share a tenth of the records, and one species has the rest.
    const bits = new Map([[0, -Math.log2(0.9)]]);
    for (let i = 1; i <= 100; i++) bits.set(i, -Math.log2(0.001) + i / 1000);
    const tiers = [...assignTiers(bits).values()];
    expect(tiers[0]).toBe("common");
    expect(tiers.filter((tier) => tier === "uncommon").length).toBeGreaterThan(40);
  });

  it("makes the rarest species legendary even when many are tied", () => {
    const bits = new Map([[0, 0]]);
    for (let i = 1; i <= 100; i++) bits.set(i, 12);
    expect(assignTiers(bits).get(100)).toBe("legendary");
  });

  it("does not call the only species of a group rare", () => {
    expect(assignTiers(new Map([[1, 0]])).get(1)).toBe("common");
  });

  it("calls a species legendary when rarer ones have under a thousandth of records", () => {
    const bits = new Map([1_000_000, 100_000, 30_000, 5_000, 500].map((n, i) => [i, -Math.log2(n / 1_135_500)]));
    expect([...assignTiers(bits).values()]).toEqual(["common", "uncommon", "rare", "epic", "legendary"]);
  });

  it("keeps equally rare species in the same tier", () => {
    const tiers = assignTiers(new Map([[1, 3], [2, 3], [3, 3]]));
    expect(new Set(tiers.values()).size).toBe(1);
  });

  it("accepts an empty group", () => {
    expect(assignTiers(new Map()).size).toBe(0);
  });
});
