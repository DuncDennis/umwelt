/** How long a card takes to grow out of the stack of new finds, and to shrink back into it. */
const GROW_MS = 440;
const SHRINK_MS = 380;
const SETTLE_MS = 340;
const EASE = "cubic-bezier(0.25, 0.8, 0.25, 1)";
/** A panel that was pulled down this far is as small as its card in the stack, and the stack shows. */
const PULL_PX = 260;

/** What is measured of a box on the screen. */
interface Box { left: number; top: number; width: number; height: number }

const middle = ({ left, width }: Box) => left + width / 2;

/** Moves a panel, which grows from the middle of its upper edge, onto a card: the same upper edge and the same width. */
export const panelOnto = (panel: Box, card: Box) => ({
  translate: `${(middle(card) - middle(panel)).toFixed(2)}px ${(card.top - panel.top).toFixed(2)}px`,
  scale: (card.width / panel.width).toFixed(4),
});

/** Moves a card, which grows from its middle, onto a panel in the same way. */
export function cardOnto(card: Box, panel: Box) {
  const scale = panel.width / card.width;
  return {
    translate: `${(middle(panel) - middle(card)).toFixed(2)}px ${(panel.top + (card.height * scale) / 2 - card.top - card.height / 2).toFixed(2)}px`,
    scale: scale.toFixed(4),
  };
}

const NOWHERE = { translate: "0px 0px", scale: "1" };
const isCalm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * A panel that opened from the new finds is the top card of their stack, only larger. It grows out of that card and shrinks
 * back into it, so there is one thing on the screen and never two. The stack stays open below, but cannot be seen meanwhile.
 * `returns` tells whether the stack comes back when the panel closes.
 */
export class Over {
  private readonly stack = document.querySelector<HTMLElement>("dialog.reveal")!;

  constructor(private readonly panel: HTMLElement, readonly returns: boolean) {}

  private get card() {
    return this.stack.querySelector<HTMLElement>("[data-top]")!;
  }

  /** The words on the cards come and go while the panel hides them, so that no two texts lie on each other. The photo stays. */
  private readonly words: Animation[] = [];
  private fadeWords(steps: Keyframe[], duration: number) {
    for (const words of this.stack.querySelectorAll(".story > :not(.portrait), .primary")) this.words.push(words.animate(steps, { duration, fill: "backwards" }));
  }

  /** Starts anew from the plain layout, whatever was moving. */
  private clear() {
    for (const running of this.words.splice(0)) running.cancel();
    for (const element of [this.panel, this.card, this.stack]) {
      for (const running of element.getAnimations()) running.cancel();
      element.style.translate = element.style.scale = element.style.opacity = "";
    }
  }

  open() {
    this.clear();
    this.stack.style.opacity = "0";
    if (isCalm()) return;
    const [panel, card] = [this.panel.getBoundingClientRect(), this.card.getBoundingClientRect()];
    const timing = { duration: GROW_MS, easing: EASE };
    this.panel.animate([panelOnto(panel, card), NOWHERE], timing);
    this.card.animate([NOWHERE, cardOnto(card, panel)], timing);
    // The panel covers its card before the stack goes.
    this.panel.animate([{ opacity: 0 }, { opacity: 0, offset: 0.2 }, { opacity: 1 }], GROW_MS * 0.45);
    this.fadeWords([{ opacity: 1 }, { opacity: 0, offset: 0.13 }, { opacity: 0 }], GROW_MS);
    this.stack.animate([{ opacity: 1 }, { opacity: 1, offset: 0.5 }, { opacity: 0 }], GROW_MS * 0.9);
  }

  /** While a finger pulls the panel down, it gets smaller, and the stack shows without its top card. */
  pull(way: number) {
    if (!this.returns) return this.stack.style.setProperty("--pulled", this.panel.style.getPropertyValue("--pulled"));
    const share = Math.min(1, way / PULL_PX);
    this.panel.style.scale = String(1 - (1 - this.card.offsetWidth / this.panel.offsetWidth) * share);
    this.stack.style.opacity = String(share);
    this.card.style.opacity = "0";
  }

  /** The finger let go too early, and the panel gets back to its size. */
  settle() {
    const { scale } = this.panel.style;
    const { opacity } = this.stack.style;
    this.pull(0);
    if (!this.returns || isCalm()) return;
    const timing = { duration: SETTLE_MS, easing: EASE };
    this.panel.animate([{ scale }, { scale: "1" }], timing);
    this.stack.animate([{ opacity }, { opacity: 0 }], timing);
  }

  /** Shrinks the panel into the stack, from wherever it is. */
  async back() {
    const now = this.panel.getBoundingClientRect();
    const shown = this.stack.style.opacity || "0";
    this.clear();
    if (isCalm()) return;
    const [panel, card] = [this.panel.getBoundingClientRect(), this.card.getBoundingClientRect()];
    const timing = { duration: SHRINK_MS, easing: EASE, fill: "backwards" } as const;
    const way = this.panel.animate([panelOnto(panel, now), panelOnto(panel, card)], { ...timing, fill: "both" });
    this.card.animate([cardOnto(card, now), NOWHERE], timing);
    this.stack.animate([{ opacity: shown }, { opacity: 1 }], SHRINK_MS * 0.4);
    this.panel.animate([{ opacity: 1 }, { opacity: 1, offset: 0.35 }, { opacity: 0 }], { duration: SHRINK_MS * 0.8, fill: "forwards" });
    this.fadeWords([{ opacity: 0 }, { opacity: 0, offset: 0.5 }, { opacity: 1 }], SHRINK_MS * 1.2);
    await way.finished.catch(() => {});
  }

  /** The panel closes, and the new finds with it. */
  end() {
    this.stack.classList.add("leaving");
  }
}
