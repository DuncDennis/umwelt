import { expect, test } from "vitest";
import { CLOSER, fitted, loose, MOST, resized, REST, settled } from "./photoPlace";

const PHONE = { width: 390, height: 844 };
const PHOTO = fitted({ width: 1024, height: 768 }, PHONE);

test("a whole photo touches two edges of the screen", () => {
  expect(PHOTO).toEqual({ width: 390, height: 292.5 });
  expect(fitted({ width: 100, height: 844 }, PHONE)).toEqual({ width: 100, height: 844 });
});

test("what lies between the fingers stays there", () => {
  const from = { x: 50, y: -20 };
  const to = { x: 80, y: 10 };
  const { x, y, scale } = resized({ x: 10, y: 5, scale: 1.5 }, 2, from, to);
  expect(scale).toBe(3);
  // The spot of the photo that was at `from`, counted from the middle of the photo.
  expect(x + ((from.x - 10) / 1.5) * scale).toBeCloseTo(to.x);
  expect(y + ((from.y - 5) / 1.5) * scale).toBeCloseTo(to.y);
});

test("a photo gets no larger than the most, and also then does not slip away", () => {
  expect(resized(REST, 100, { x: 10, y: 0 })).toEqual({ x: 10 - 10 * MOST, y: 0, scale: MOST });
});

test("no edge of an enlarged photo stays inside the screen", () => {
  expect(settled({ x: 900, y: 0, scale: CLOSER }, PHOTO, PHONE).x).toBe((390 * CLOSER - 390) / 2);
  // 292.5 × 2.5 is less than the height of the screen.
  expect(settled({ x: 0, y: 200, scale: CLOSER }, PHOTO, PHONE).y).toBe(0);
});

test("a photo that was made too small comes back whole", () => {
  expect(settled({ x: 40, y: 30, scale: 0.7 }, PHOTO, PHONE)).toEqual(REST);
});

test("beyond its edge a photo follows the finger less and less", () => {
  const inside = { x: 100, y: 0, scale: CLOSER };
  expect(loose(inside, PHOTO, PHONE)).toEqual(inside);
  const edge = settled({ x: 900, y: 0, scale: CLOSER }, PHOTO, PHONE).x;
  const { x } = loose({ x: edge + 200, y: 0, scale: CLOSER }, PHOTO, PHONE);
  expect(x).toBeGreaterThan(edge);
  expect(x).toBeLessThan(edge + 71);
});
