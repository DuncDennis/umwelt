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
