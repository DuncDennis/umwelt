import { describe, expect, it } from "vitest";
import { layoutCrown, type BoughInput } from "./layout";

const bough = (key: string, size: number): BoughInput => ({
  key,
  tiers: Array.from({ length: size }, (_, i) => i % 5),
});
const PHONE = [195, 236] as const;

describe("layoutCrown", () => {
  it("draws one leaf per species when they fit", () => {
    const crown = layoutCrown([bough("a", 20), bough("b", 3)], ...PHONE);
    expect(crown.speciesPerLeaf).toBe(1);
    expect(crown.boughs.map(({ leaves }) => leaves.length)).toEqual([20, 3]);
    expect(new Set(crown.boughs[0]!.leaves.map(({ species }) => species)).size).toBe(20);
  });

  it("thins out large branches and keeps the share of each tier", () => {
    const crown = layoutCrown([bough("a", 12_000), bough("b", 40)], ...PHONE);
    expect(crown.speciesPerLeaf).toBeGreaterThan(1);
    const { leaves } = crown.boughs[0]!;
    for (let tier = 0; tier < 5; tier++) {
      expect(leaves.filter((leaf) => leaf.tier === tier).length / leaves.length).toBeCloseTo(0.2, 1);
    }
  });

  it("keeps branches inside the picture and barely overlapping", () => {
    for (const sizes of [[1], [5, 3], [163, 97, 84, 26, 18, 16, 15, 84], [9000, 4000, 4000, 200, 100, 30, 10]]) {
      const { boughs } = layoutCrown(sizes.map((size, i) => bough(String(i), size)), ...PHONE);
      for (const { x, y, radius } of boughs) {
        expect(x - radius).toBeGreaterThanOrEqual(0);
        expect(x + radius).toBeLessThanOrEqual(PHONE[0]);
        expect(y - radius).toBeGreaterThanOrEqual(0);
        expect(y + radius).toBeLessThanOrEqual(PHONE[1]);
      }
      boughs.forEach((a, i) =>
        boughs.slice(i + 1).forEach((b) => {
          expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan((a.radius + b.radius) * 0.85);
        }),
      );
    }
  });
});
