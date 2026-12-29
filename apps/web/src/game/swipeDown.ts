import type { Over } from "./over";
import { listen } from "./touches";

/** A panel closes if it was pulled down by this share of its height or by this many pixels, or thrown with this many pixels per millisecond. */
const FAR = 0.28;
const FAR_PX = 190;
const FAST = 0.45;
/** Speed counts over the last moments of the movement, in milliseconds. */
const LATELY = 90;
const BACK_MS = 340;
/** A browser tells of a movement once it is about this long. The panel leaves it out, so that it does not start with a jump. */
const SLACK = 10;

/** Whether everything that scrolls between a touched element and the panel is at its top. Otherwise the finger scrolls. */
function atTop(from: Element, panel: Element): boolean {
  for (let at: Element | null = from; at; at = at === panel ? null : at.parentElement) if (at.scrollTop > 0) return false;
  return true;
}

/** Whether a finger that let go closes the panel, after it moved down by `way` pixels. `speed` is positive downwards. */
export const closes = (way: number, height: number, speed: number) => (speed > FAST && way > 24) || (way > Math.min(height * FAR, FAR_PX) && speed > -FAST / 3);

/**
 * Lets a finger pull a panel down once it is scrolled to its top. The panel follows, and closes or springs back.
 * `over` moves what lies below it along. Returns how to stop that.
 */
export function swipeDown(panel: HTMLElement, close: () => void, over?: Pick<Over, "pull" | "settle">): () => void {
  /** Null while no finger is on the panel. `pulls` is unknown until it has moved. */
  let touch: { x: number; pulls?: boolean; trail: { y: number; at: number }[] } | null = null;
  let pulled = 0;

  const pull = (to: number) => {
    pulled = to;
    panel.style.translate = to > 0 ? `0 ${to}px` : "";
    panel.style.setProperty("--at", `${to}px`);
    panel.style.setProperty("--pulled", String(Math.min(1, to / panel.offsetHeight)));
    if (to > 0) over?.pull(to);
  };
  const release = (way: number, speed: number) => {
    if (closes(way, panel.offsetHeight, speed)) {
      // It goes on from where the finger left it.
      panel.style.animationTimingFunction = "ease-out";
      close();
      return;
    }
    if (pulled > 0 && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      panel.animate([{ translate: `0 ${pulled}px` }, { translate: "0 0" }], { duration: BACK_MS, easing: "cubic-bezier(0.2, 0.9, 0.3, 1)" });
    }
    pull(0);
    over?.settle();
    panel.style.willChange = "";
  };

  const onStart = (event: TouchEvent) => {
    // A second finger lets go of the panel.
    if (touch?.pulls) release(0, 0);
    touch = null;
    const [finger] = event.touches;
    const { top } = panel.getBoundingClientRect();
    if (event.touches.length > 1 || !finger || finger.clientY < top || panel.matches(".leaving, .returning")) return;
    touch = { x: finger.clientX, trail: [{ y: finger.clientY, at: event.timeStamp }] };
  };
  const onMove = (event: TouchEvent) => {
    const [finger] = event.touches;
    if (!touch || !finger) return;
    const down = finger.clientY - touch.trail[0]!.y;
    // The browser decides with the first movement whether it scrolls, so this has to be as quick.
    if (touch.pulls === undefined) {
      const right = finger.clientX - touch.x;
      if (right === 0 && down === 0) return;
      touch.pulls = down > Math.abs(right) && event.cancelable && atTop(event.target as Element, panel);
    }
    if (!touch.pulls) return;
    panel.style.willChange = "translate, scale";
    event.preventDefault();
    touch.trail.push({ y: finger.clientY, at: event.timeStamp });
    pull(Math.max(0, down - SLACK));
  };
  const onEnd = (event: TouchEvent) => {
    if (!touch?.pulls) return void (touch = null);
    const { trail } = touch;
    touch = null;
    const last = trail.at(-1)!;
    // The last place before that moment. If the finger has rested since, it is where the finger is now, and the speed is zero.
    const first = trail.findLast(({ at }) => event.timeStamp - at >= LATELY) ?? trail[0]!;
    if (event.type === "touchcancel") release(0, 0);
    else release(last.y - trail[0]!.y, (last.y - first.y) / Math.max(1, event.timeStamp - first.at));
  };

  return listen(panel, { start: onStart, move: onMove, end: onEnd });
}
