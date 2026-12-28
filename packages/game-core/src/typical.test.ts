import { expect, it } from "vitest";
import { affinity, isTypical } from "./typical";

it("calls a species typical when it is reported at least twice as often in the state", () => {
  expect(affinity(1000, 250)).toBe(4);
  expect(isTypical(1000, 500, 20)).toBe(true);
  expect(isTypical(1000, 501, 20)).toBe(false);
  expect(isTypical(1000, 100, 19)).toBe(false);
});
