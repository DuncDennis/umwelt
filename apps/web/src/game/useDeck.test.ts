import { expect, test } from "vitest";
import { lieOf } from "./useDeck";

const CARD = 334;
const PANEL = 390;
const EYE = 900;
/** The left and right end of a card as seen, from the middle of the panel. */
function endsOf(away: number) {
  const { x, scale, turn } = lieOf(away, CARD, PANEL);
  const half = (CARD / 2) * scale;
  return [-1, 1].map((side) => x + (side * half * Math.cos(turn)) / (1 + (side * half * Math.sin(turn)) / EYE)) as [number, number];
}
const steps = (from: number, to: number) => Array.from({ length: 101 }, (_, i) => from + ((to - from) * i) / 100);

test("the open card lies flat in the middle", () => {
  expect(lieOf(0, CARD, PANEL)).toEqual({ x: 0, scale: 1, turn: 0, shade: 0, hidden: false });
});

test("the next cards look out on the right, and those before on the left", () => {
  expect(endsOf(1)[1]).toBeCloseTo(CARD / 2 + 12);
  expect(endsOf(2)[1]).toBeCloseTo(CARD / 2 + 21);
  expect(endsOf(-1)[0]).toBeCloseTo(-CARD / 2 - 12);
  expect(endsOf(3)).toEqual(endsOf(2));
});

test("no card ever leaves the panel", () => {
  for (const away of steps(-3, 3)) {
    const [left, right] = endsOf(away);
    expect(left).toBeGreaterThanOrEqual(-PANEL / 2);
    expect(right).toBeLessThanOrEqual(PANEL / 2);
  }
});

test("two cards that change places are mostly beside each other when they do", () => {
  const [leaving, coming] = [endsOf(-0.5), endsOf(0.5)];
  expect(leaving[1] - coming[0]).toBeLessThan((leaving[1] - leaving[0]) / 2);
});
