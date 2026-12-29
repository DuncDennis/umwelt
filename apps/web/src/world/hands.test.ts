import { expect, it } from "vitest";
import { dragZoom, wheelMind } from "./hands";
import { SNAP } from "./track";

it("leaves the wheel to the page where the map has nothing to show, but not right after a zoom", () => {
  const mind = wheelMind();
  expect(mind(0, true)).toBe("page");
  // The turn goes on, so the page keeps it.
  expect(mind(50, false)).toBe("page");
  expect(mind(1000, false)).toBe("map");
  expect(mind(1100, true)).toBe("map");
  expect(mind(1600, true)).toBe("map");
  expect(mind(2600, true)).toBe("page");
});

it("lets a finger look around, and zooms out once it drags the map far", () => {
  expect(dragZoom(0.25)).toBeCloseTo(0);
  expect(dragZoom(0.5)).toBeGreaterThan(-SNAP);
  expect(dragZoom(0.65)).toBeLessThan(-SNAP);
});
