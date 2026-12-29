import { useCallback, useLayoutEffect, useRef, type MouseEvent, type PointerEvent, type WheelEvent } from "react";

/** A mouse that moved less than this many pixels clicks. One that dragged a card further than the second number turns to the next. */
const CLICK_PX = 6;
const TURN_PX = 40;

/** How far the first and the second card behind the open one look out at its side, in pixels. */
const PEEK = [0, 12, 21] as const;
/** How much smaller and darker each of them is than the one before. */
const SHRINK = 0.045;
const SHADE = 0.32;
/** Halfway through a swipe, a card is smaller by this share and turned by this angle, as far out as the panel is wide. */
const LIFT = 0.07;
const TURN = (42 * Math.PI) / 180;
/** The distance of the eye, in pixels, and the space that stays free at the edge of the panel. */
const EYE = 900;
const MARGIN = 5;

/** Where a card lies. `away` is its place in the stack: 0 on top, 1 for the next card, -1 for the one before, and fractions on the way. */
export function lieOf(away: number, card: number, panel: number, calm = false) {
  const steps = Math.abs(away);
  const depth = Math.min(steps, 2);
  const lift = steps < 1 && !calm ? Math.sin(Math.PI * steps) : 0;
  const scale = 1 - SHRINK * depth - LIFT * lift;
  const turn = TURN * lift;
  // The outer edge moves from its place in the stack to the edge of the panel and back.
  const under = Math.floor(depth);
  const rest = card / 2 + PEEK[under]! + ((PEEK[under + 1] ?? PEEK[under]!) - PEEK[under]!) * (depth - under);
  const edge = rest + (Math.max(rest, panel / 2 - MARGIN) - rest) * lift;
  // It turns away from the eye, which makes it look closer to the middle.
  const half = (card / 2) * scale;
  const seen = (half * Math.cos(turn)) / (1 + (half * Math.sin(turn)) / EYE);
  return { x: Math.sign(away) * (edge - seen), scale, turn: Math.sign(away) * turn, shade: SHADE * depth, hidden: steps >= 3 };
}

/**
 * A stack of cards. A swipe takes the top one to the side and tucks it in behind the others, while the next one comes up.
 * What fingers and trackpads scroll is an empty track with a stop for each card, which the browser does by itself. The stack
 * stays in place on it, and each card lies where the track tells. This adds dragging with a mouse and tells which card is open.
 */
export function useDeck(open: number, onOpen: (card: number) => void) {
  const track = useRef<HTMLDivElement>(null);
  /** Its children are the cards. The last child of each is its shade. */
  const stack = useRef<HTMLDivElement>(null);
  /** The card that the deck is moving to by itself. Those that it passes on the way do not open. */
  const heading = useRef<number | null>(null);
  const drag = useRef<{ x: number; left: number; from: number; moved: boolean } | null>(null);

  const last = () => stack.current!.children.length - 1;
  const leftOf = (card: number) => (last() === 0 ? 0 : (card * (track.current!.scrollWidth - track.current!.clientWidth)) / last());
  /** The open card, with fractions on the way to another one. */
  const place = () => {
    const step = leftOf(1);
    return step === 0 ? 0 : Math.max(0, Math.min(last(), track.current!.scrollLeft / step));
  };
  const lay = () => {
    const at = place();
    const panel = track.current!.clientWidth;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    [...stack.current!.children].forEach((child, i) => {
      const card = child as HTMLElement;
      const { x, scale, turn, shade, hidden } = lieOf(i - at, card.offsetWidth, panel, calm);
      card.style.visibility = hidden ? "hidden" : "";
      card.style.zIndex = String(1000 - Math.round(Math.abs(i - at) * 100));
      card.style.transform = `translateX(${x.toFixed(2)}px) perspective(${EYE}px) rotateY(${turn.toFixed(4)}rad) scale(${scale.toFixed(4)})`;
      (card.lastElementChild as HTMLElement).style.opacity = shade.toFixed(3);
    });
  };
  const arrive = () => {
    heading.current = null;
    track.current!.style.scrollSnapType = "";
  };

  useLayoutEffect(() => {
    const resized = new ResizeObserver(lay);
    resized.observe(track.current!);
    return () => resized.disconnect();
  }, []);

  const go = useCallback((card: number, behavior: ScrollBehavior = matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth") => {
    if (!stack.current?.children[card]) return;
    onOpen(card);
    const left = leftOf(card);
    const there = Math.abs(track.current!.scrollLeft - left) < 2;
    if (there) arrive();
    else heading.current = card;
    // Even if the card is there already, because the deck may be on its way to another one.
    track.current!.scrollTo({ left, behavior: there ? "instant" : behavior });
    lay();
  }, [onOpen]);

  const drop = () => {
    if (!drag.current) return;
    const { left, from, moved } = drag.current;
    drag.current = null;
    if (!moved) return;
    const way = track.current!.scrollLeft - left;
    const card = Math.round(place());
    const next = card === from && Math.abs(way) > TURN_PX ? from + Math.sign(way) : card;
    go(Math.max(0, Math.min(last(), next)));
  };

  const props = {
    ref: track,
    onScroll: () => {
      lay();
      const card = Math.round(place());
      if (heading.current === null) return card === open ? undefined : onOpen(card);
      if (Math.abs(track.current!.scrollLeft - leftOf(heading.current)) < 2) arrive();
    },
    onWheel: ({ deltaX, deltaY }: WheelEvent) => {
      if (Math.abs(deltaX) > Math.abs(deltaY)) arrive();
    },
    onPointerDown: ({ pointerType, button, clientX }: PointerEvent) => {
      if (pointerType !== "mouse") return arrive();
      if (button === 0) drag.current = { x: clientX, left: track.current!.scrollLeft, from: open, moved: false };
    },
    onPointerMove: ({ clientX, pointerId }: PointerEvent) => {
      if (!drag.current) return;
      const way = clientX - drag.current.x;
      if (!drag.current.moved) {
        if (Math.abs(way) < CLICK_PX) return;
        arrive();
        drag.current.moved = true;
        // Until the card is in its place again. Otherwise the deck would snap back under the mouse.
        track.current!.style.scrollSnapType = "none";
        track.current!.setPointerCapture(pointerId);
      }
      track.current!.scrollLeft = drag.current.left - way;
    },
    onPointerUp: drop,
    onPointerCancel: drop,
    /** A click on the edge of a card behind brings it up. The end of a drag is a click on the track itself. */
    onClick: ({ target }: MouseEvent) => {
      const card = [...stack.current!.children].findIndex((child) => child.contains(target as Node));
      if (card >= 0 && card !== open) go(card);
    },
  };
  return { props, stack, go };
}
