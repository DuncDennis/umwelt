import { glideAllToTop, pageTop, toPageTop } from "./scroll";

/** For this long after a touch, or after the page changed its size or address, a movement of the page is no tap on the status bar. */
const CALM_MS = 300;
/** The page goes back to its place this long after its last movement, so that it does not cut the movement of the iPhone short. */
const REST_MS = 400;

/** Whether a movement of the page is a tap on the status bar: it left its place for the very top, and nothing else explains that. */
export const isTap = (from: number, to: number, top: number, calm: number) => top > 0 && from === top && to < top && calm > CALM_MS;

/**
 * Lets a tap on the status bar of an iPhone scroll to the top, as in every app. The page hears nothing of such a tap. The iPhone
 * only scrolls the page itself up, never what scrolls inside it, and here only that does. So the page is one pixel taller than
 * the screen, which game.css adds above it, and rests scrolled down by that pixel. A tap takes it up, and that shows in `scroll`.
 */
export function watchStatusBar() {
  let last = scrollY;
  let touching = false;
  let disturbed = -Infinity;
  let pause = 0;

  const rest = () => {
    // While someone types, the iPhone places the page above the keyboard.
    if (!touching && !document.querySelector(":is(input, textarea):focus") && scrollY < pageTop()) toPageTop();
  };
  const restSoon = () => {
    clearTimeout(pause);
    pause = window.setTimeout(rest, REST_MS);
  };
  const disturb = () => void (disturbed = performance.now());
  const touch = (event: TouchEvent) => {
    touching = event.touches.length > 0;
    disturb();
    if (!touching) restSoon();
  };
  for (const name of ["touchstart", "touchend", "touchcancel"] as const) addEventListener(name, touch, { capture: true, passive: true });
  for (const name of ["resize", "popstate", "hashchange"]) addEventListener(name, disturb);

  addEventListener("scroll", () => {
    const from = last;
    last = scrollY;
    if (!touching && isTap(from, last, pageTop(), performance.now() - disturbed)) glideAllToTop();
    restSoon();
  }, { passive: true });
  // The page gets its height only once the game shows, and another one when the phone is turned.
  new ResizeObserver(rest).observe(document.body);
}
