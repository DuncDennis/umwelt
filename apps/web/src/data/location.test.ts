import { describe, expect, it } from "vitest";
import { formatPlace, parsePlace } from "./location";

describe("place in the address", () => {
  it("survives a round trip for a country and for a state", () => {
    for (const place of [
      { area: "DE", taxon: 0, page: 0, species: null },
      { area: "DE-BY", taxon: 3, page: 2, species: null },
      { area: "DE-BY", taxon: 3, page: 0, species: 12716 },
    ]) {
      expect(parsePlace(formatPlace(place))).toEqual(place);
    }
  });

  it("ignores anything else", () => {
    for (const hash of ["", "#", "#about", "#DE", "#DE-BY", "#de-3", "#DE-3-x"]) {
      expect(parsePlace(hash)).toBeNull();
    }
  });
});
