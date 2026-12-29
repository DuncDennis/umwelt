import { expect, test } from "vitest";
import { cardOnto, panelOnto } from "./over";

const PANEL = { left: 0, top: 68, width: 390, height: 776 };
const CARD = { left: 20, top: 214, width: 350, height: 590 };
const read = ({ translate, scale }: { translate: string; scale: string }) => {
  const [x, y] = translate.split(" ").map(parseFloat) as [number, number];
  return { x, y, scale: Number(scale) };
};

test("a panel on its card has the same upper edge and the same width", () => {
  const { x, y, scale } = read(panelOnto(PANEL, CARD));
  expect(PANEL.width * scale).toBeCloseTo(CARD.width, 1);
  expect(PANEL.top + y).toBeCloseTo(CARD.top);
  expect(PANEL.left + PANEL.width / 2 + x).toBeCloseTo(CARD.left + CARD.width / 2);
});

test("a card on its panel has the same upper edge and the same width", () => {
  const { x, y, scale } = read(cardOnto(CARD, PANEL));
  expect(CARD.width * scale).toBeCloseTo(PANEL.width, 1);
  expect(CARD.top + CARD.height / 2 + y - (CARD.height * scale) / 2).toBeCloseTo(PANEL.top, 1);
  expect(CARD.left + CARD.width / 2 + x).toBeCloseTo(PANEL.left + PANEL.width / 2);
});
