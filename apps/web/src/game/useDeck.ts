import { useCallback, useRef, type MouseEvent, type PointerEvent, type WheelEvent } from "react";

/** A mouse that moved less than this many pixels clicks. One that dragged a card further than the second number turns to the next. */
const CLICK_PX = 6;
const TURN_PX = 50;

/**
 * Cards side by side, one of which is in the middle. Fingers and trackpads scroll them, which the browser does by itself.
 * This adds dragging with a mouse and tells which card is open. The cards are the children of the element with `ref`.
 */
export function useDeck(open: number, onOpen: (card: number) => void) {
  const ref = useRef<HTMLDivElement>(null);
  /** The card that the deck is moving to by itself. Those that it passes on the way do not open. */
  const heading = useRef<number | null>(null);
  const drag = useRef<{ x: number; left: number; from: number; moved: boolean } | null>(null);

  const leftOf = (card: number) => {
    const { offsetLeft, offsetWidth } = ref.current!.children[card] as HTMLElement;
    return offsetLeft - (ref.current!.clientWidth - offsetWidth) / 2;
  };
  const nearest = () => {
    const deck = ref.current!;
    const away = [...deck.children].map((_, card) => Math.abs(leftOf(card) - deck.scrollLeft));
    return away.indexOf(Math.min(...away));
  };
  const arrive = () => {
    heading.current = null;
    ref.current!.style.scrollSnapType = "";
  };

  const go = useCallback((card: number, behavior: ScrollBehavior = matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth") => {
    const deck = ref.current;
    if (!deck?.children[card]) return;
    onOpen(card);
    // The first and the last card cannot go all the way beyond the edges.
    const left = Math.max(0, Math.min(deck.scrollWidth - deck.clientWidth, leftOf(card)));
    const there = Math.abs(deck.scrollLeft - left) < 2;
    if (there) arrive();
    else heading.current = card;
    // Even if the card is there already, because the deck may be on its way to another one.
    deck.scrollTo({ left, behavior: there ? "instant" : behavior });
  }, [onOpen]);

  const drop = () => {
    if (!drag.current) return;
    const { left, from, moved } = drag.current;
    drag.current = null;
    if (!moved) return;
    const way = ref.current!.scrollLeft - left;
    const card = nearest();
    const next = card === from && Math.abs(way) > TURN_PX ? from + Math.sign(way) : card;
    go(ref.current!.children[next] ? next : card);
  };

  const props = {
    ref,
    onScroll: () => {
      const card = nearest();
      if (heading.current === null) return card === open ? undefined : onOpen(card);
      if (card === heading.current && Math.abs(ref.current!.scrollLeft - leftOf(card)) < 2) arrive();
    },
    onWheel: ({ deltaX, deltaY }: WheelEvent) => {
      if (Math.abs(deltaX) > Math.abs(deltaY)) arrive();
    },
    onPointerDown: ({ pointerType, button, clientX }: PointerEvent) => {
      if (pointerType !== "mouse") return arrive();
      if (button === 0) drag.current = { x: clientX, left: ref.current!.scrollLeft, from: open, moved: false };
    },
    onPointerMove: ({ clientX, pointerId }: PointerEvent) => {
      if (!drag.current) return;
      const way = clientX - drag.current.x;
      if (!drag.current.moved) {
        if (Math.abs(way) < CLICK_PX) return;
        arrive();
        drag.current.moved = true;
        // Until the card is in the middle again. Otherwise the deck would snap back under the mouse.
        ref.current!.style.scrollSnapType = "none";
        ref.current!.setPointerCapture(pointerId);
      }
      ref.current!.scrollLeft = drag.current.left - way;
    },
    onPointerUp: drop,
    onPointerCancel: drop,
    /** A click on a card at the edge brings it to the middle. The end of a drag is a click on the deck itself. */
    onClick: ({ target }: MouseEvent) => {
      const card = [...ref.current!.children].findIndex((child) => child.contains(target as Node));
      if (card >= 0 && card !== open) go(card);
    },
  };
  return { props, go };
}
