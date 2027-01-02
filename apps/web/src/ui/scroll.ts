/**
 * Where the page itself is at its top. That is 0, but 1 on an iPhone or iPad while only its content scrolls. The style sheet
 * then puts that one pixel above the page, see statusBar.ts.
 */
export const pageTop = (): number => parseFloat(getComputedStyle(document.body).paddingTop) || 0;

/** Takes the page itself to its top at once. What scrolls inside it stays where it is. */
export const toPageTop = () => scrollTo(0, pageTop());

/**
 * What may scroll in and around an element, from the inside out. Which of them does depends on the screen and the page that is
 * open, see the end of game.css. The others are at their top anyway.
 */
const scrollersOf = (inside: Element): Element[] =>
  [inside.querySelector(".found-list"), inside.closest(".side"), inside.closest("main"), document.scrollingElement].filter((one) => one !== null);

const topOf = (scroller: Element) => (scroller === document.scrollingElement ? pageTop() : 0);

/** Back to the top at once, for new content. */
export function jumpToTop(inside: Element) {
  for (const scroller of scrollersOf(inside)) scroller.scrollTop = topOf(scroller);
}

const glide = (scroller: Element) =>
  scroller.scrollTo({ top: topOf(scroller), behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });

/** Back to the top of the same content. */
export function glideToTop(inside: Element) {
  for (const scroller of scrollersOf(inside)) glide(scroller);
}

/** Takes everything back to its top that is scrolled down in the panel in front or, without one, on the page. */
export function glideAllToTop() {
  // A panel that opens from another one comes after it in the document.
  const front = [...document.querySelectorAll("dialog[open]")].at(-1) ?? document.querySelector("#root")!;
  for (const one of [front, ...front.querySelectorAll("*")]) {
    if (one.scrollTop > 0 && /auto|scroll/.test(getComputedStyle(one).overflowY)) glide(one);
  }
}
