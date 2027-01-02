/**
 * What may scroll in and around an element, from the inside out. Which of them does depends on the screen and the page that is
 * open, see the end of game.css. The others are at their top anyway.
 */
const scrollersOf = (inside: Element): Element[] =>
  [inside.querySelector(".found-list"), inside.closest(".side"), inside.closest("main"), document.scrollingElement].filter((one) => one !== null);

/** Back to the top at once, for new content. */
export function jumpToTop(inside: Element) {
  for (const scroller of scrollersOf(inside)) scroller.scrollTop = 0;
}

/** Back to the top of the same content. */
export function glideToTop(inside: Element) {
  const behavior = matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
  for (const scroller of scrollersOf(inside)) scroller.scrollTo({ top: 0, behavior });
}

/** Where the page itself cannot be scrolled by hand, its position is not that of any content. */
const isContent = (scroller: Element) => scroller !== document.scrollingElement || getComputedStyle(scroller).overflowY !== "hidden";

/** How far down everything is, or null while it does not show and nobody can tell. */
export const depthOf = (inside: Element): number[] | null =>
  inside.getClientRects().length > 0 ? scrollersOf(inside).map(({ scrollTop }) => scrollTop) : null;

/** Back to where the same content was before. */
export function jumpTo(inside: Element, depth: readonly number[]) {
  scrollersOf(inside).forEach((scroller, i) => {
    if (isContent(scroller)) scroller.scrollTop = depth[i] ?? 0;
  });
}
