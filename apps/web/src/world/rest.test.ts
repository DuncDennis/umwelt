import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { rester } from "./rest";

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

/** Whether a promise is over after so many milliseconds. */
async function overAfter(promise: Promise<void>, ms: number) {
  let over = false;
  void promise.then(() => (over = true));
  await vi.advanceTimersByTimeAsync(ms);
  return over;
}

test("work goes on at once while the map rests, and waits each time it moves", async () => {
  let moving = false;
  const rest = rester(() => moving);
  expect(await overAfter(rest(), 0)).toBe(true);
  moving = true;
  const wait = rest();
  expect(await overAfter(wait, 500)).toBe(false);
  moving = false;
  expect(await overAfter(wait, 100)).toBe(true);
  moving = true;
  expect(await overAfter(rest(), 500)).toBe(false);
});

test("fingers that hold the map for long do not keep the pictures away", async () => {
  expect(await overAfter(rester(() => true)(), 1500)).toBe(true);
});
