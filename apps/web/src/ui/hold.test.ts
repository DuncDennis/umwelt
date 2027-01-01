import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { HOLD_MS, hold } from "./hold";

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

const at = (clientX: number, clientY: number, more = {}) => ({ button: 0, isPrimary: true, clientX, clientY, ...more });
const setUp = () => {
  const held = vi.fn();
  return { held, on: hold(held) };
};

test("a finger that rests holds, once", () => {
  const { held, on } = setUp();
  on.onPointerDown(at(50, 50));
  on.onPointerMove(at(54, 47));
  vi.advanceTimersByTime(HOLD_MS - 1);
  expect(held).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1);
  expect(held).toHaveBeenCalledOnce();
  vi.advanceTimersByTime(HOLD_MS * 5);
  expect(held).toHaveBeenCalledOnce();
});

test("a tap, a scroll, a second finger and the right button do not hold", () => {
  const { held, on } = setUp();
  on.onPointerDown(at(50, 50));
  on.onPointerUp();
  vi.advanceTimersByTime(HOLD_MS);
  on.onPointerDown(at(50, 50));
  on.onPointerMove(at(50, 65));
  vi.advanceTimersByTime(HOLD_MS);
  on.onPointerDown(at(50, 50));
  on.onPointerCancel();
  vi.advanceTimersByTime(HOLD_MS);
  on.onPointerDown(at(50, 50));
  on.onPointerDown(at(90, 90, { isPrimary: false }));
  vi.advanceTimersByTime(HOLD_MS);
  on.onPointerDown(at(50, 50, { button: 2 }));
  vi.advanceTimersByTime(HOLD_MS);
  expect(held).not.toHaveBeenCalled();
});

test("the menu of a long press or of the key counts as holding, and that of the mouse stays", () => {
  const { held, on } = setUp();
  const preventDefault = vi.fn();
  on.onPointerDown(at(50, 50));
  on.onContextMenu({ button: 0, ctrlKey: false, preventDefault });
  vi.advanceTimersByTime(HOLD_MS);
  expect(held).toHaveBeenCalledOnce();
  expect(preventDefault).toHaveBeenCalledOnce();
  on.onContextMenu({ button: 2, ctrlKey: false, preventDefault });
  expect(held).toHaveBeenCalledOnce();
  expect(preventDefault).toHaveBeenCalledOnce();
});
