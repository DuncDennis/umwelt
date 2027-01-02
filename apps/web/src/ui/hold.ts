/** A finger that rests this long holds, as on the home screen of a phone. */
export const HOLD_MS = 500;
/** One that moves further than this many pixels scrolls or drags instead. */
const SLACK = 10;

type Press = Pick<PointerEvent, "button" | "isPrimary" | "clientX" | "clientY">;
type Menu = Pick<MouseEvent, "button" | "ctrlKey" | "preventDefault">;

/**
 * Notices when a finger or the mouse holds something, and calls `held` while it still does. What it returns goes on the element.
 * The key for the menu does the same. A click still follows when a mouse lets go, so the element has to leave that one out.
 */
export function hold(held: () => void) {
  let from: Press | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const stop = () => {
    clearTimeout(timer);
    from = null;
  };
  const start = () => {
    stop();
    held();
  };
  return {
    onPointerDown: (event: Press) => {
      stop();
      // A second finger wants something else.
      if (!event.isPrimary || event.button !== 0) return;
      from = { button: event.button, isPrimary: event.isPrimary, clientX: event.clientX, clientY: event.clientY };
      timer = setTimeout(start, HOLD_MS);
    },
    onPointerMove: ({ clientX, clientY }: Press) => {
      if (from && Math.hypot(clientX - from.clientX, clientY - from.clientY) > SLACK) stop();
    },
    onPointerUp: stop,
    onPointerLeave: stop,
    /** The browser scrolls with the finger. */
    onPointerCancel: stop,
    /** Android opens a menu for whoever holds a picture. That of the right mouse button stays. */
    onContextMenu: (event: Menu) => {
      if (event.button === 2 || event.ctrlKey) return stop();
      event.preventDefault();
      start();
    },
  };
}
export type Hold = ReturnType<typeof hold>;
