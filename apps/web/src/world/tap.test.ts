import { expect, it } from "vitest";
import { tapOn } from "./tap";

it("selects a region with the first tap and opens it with the second", () => {
  expect(tapOn(5, null, true)).toBe("select");
  expect(tapOn(5, 5, true)).toBe("open");
  expect(tapOn(7, 5, true)).toBe("select");
});

it("takes the selection back beside the regions, and then zooms out", () => {
  expect(tapOn(null, 5, true)).toBe("clear");
  expect(tapOn(null, null, true)).toBe("leave");
  expect(tapOn(null, 5, false)).toBe("clear");
  expect(tapOn(null, null, false)).toBe(null);
});
