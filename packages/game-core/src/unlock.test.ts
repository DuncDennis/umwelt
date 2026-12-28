import { describe, expect, it } from "vitest";
import type { Path } from "./ranks";
import { unlock } from "./unlock";

const OAK: Path = [1, 2, 3, 4, 5, 6, 7];
const OTHER_OAK: Path = [1, 2, 3, 4, 5, 6, 8];
const BIRD: Path = [20, 21, 22, 23, 24, 25, 26];

describe("a find", () => {
  it("unlocks its species and every group above it", () => {
    const { unlocked, species } = unlock([OAK]);
    expect([...unlocked]).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect([...species]).toEqual([7]);
  });

  it("opens only what earlier finds have not", () => {
    expect(unlock([OAK, OTHER_OAK, BIRD, OAK]).opened).toEqual([OAK, [8], BIRD, []]);
  });

  it("changes nothing without a species", () => {
    const genus: Path = [1, 2, 3, 4, 5, 6, null];
    expect(unlock([genus])).toEqual({ unlocked: new Set(), species: new Set(), opened: [[]] });
    expect(unlock([genus, OAK]).opened[1]).toEqual(OAK);
  });

  it("skips ranks that do not exist", () => {
    expect([...unlock([[1, null, 3, 4, 5, null, 7]]).unlocked]).toEqual([1, 3, 4, 5, 7]);
  });
});
