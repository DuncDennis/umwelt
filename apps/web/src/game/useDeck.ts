import { useCallback, useLayoutEffect, useRef } from "react";
import { listen } from "./touches";

/** How far the first and the second card below the top one look out at the lower edge, in pixels. */
const PEEK = [0, 10, 18] as const;
/** How much smaller and darker each of them is than the one above it. */
const SHRINK = 0.045;
const SHADE = 0.3;
/** A card goes if it was moved by this share of its width, or thrown with this many pixels per millisecond. */
const FAR = 0.25;
const FAST = 0.4;
/** Speed counts over the last moments of the movement, in milliseconds. */
const LATELY = 90;
/** A mouse that moved less than this many pixels clicks. */
const CLICK_PX = 6;
/** A card that is on its way around the stack is smaller by this share, and as wide as itself away it is turned by this angle. */
const LIFT = 0.12;
const TURN = 0.2;
/** How long a card takes to come back to the stack, and the cards below to move up. Its way out takes as long as its speed says, between two limits. */
const BACK_MS = 380;
const OUT_MS = [130, 260] as const;
const EASE = "cubic-bezier(0.2, 0.8, 0.3, 1)";
/** A trackpad that has been quiet for so long starts a new swipe. */
const QUIET_MS = 160;

interface Way { x: number; y: number }

/** How many cards lie on a card, if `top` is on top. The stack is a circle: after the last card comes the first. */
export const placeOf = (card: number, top: number, cards: number) => (card - top + cards) % cards;

/** How a card lies in the stack with `place` cards on it, with fractions on the way up. Its lower edge looks out a little. */
export function lieOf(place: number, height: number) {
  const depth = Math.min(place, 2);
  const above = Math.floor(depth);
  const peek = PEEK[above]! + ((PEEK[above + 1] ?? PEEK[above]!) - PEEK[above]!) * (depth - above);
  const scale = 1 - SHRINK * depth;
  return { y: peek + (height * (1 - scale)) / 2, scale, shade: SHADE * depth };
}

/** Whether a card that was let go leaves the stack. It has to move away at that moment, or at least not back. */
export function leaves(way: Way, speed: Way, width: number): boolean {
  const far = Math.hypot(way.x, way.y);
  const outwards = far === 0 ? 0 : (way.x * speed.x + way.y * speed.y) / far;
  return (outwards > FAST && far > 16) || (far > width * FAR && outwards > -FAST / 4);
}

/** The nearest place in a direction where a card no longer lies on the stack. */
export function clearOf(way: Way, width: number, height: number): Way {
  const share = (2 - LIFT) / 2;
  const far = Math.min((width * share) / Math.max(1e-6, Math.abs(way.x)), (height * share) / Math.max(1e-6, Math.abs(way.y)));
  return { x: way.x * far, y: way.y * far };
}

/** Whether a movement of the finger scrolls something inside the card. */
function scrolls(from: Element, card: Element, down: number): boolean {
  for (let at: Element | null = from; at && at !== card; at = at.parentElement) {
    if (!/auto|scroll/.test(getComputedStyle(at).overflowY)) continue;
    if (down > 0 ? at.scrollTop > 0 : at.scrollTop < at.scrollHeight - at.clientHeight - 1) return true;
  }
  return false;
}

/** The slider of a sound recording moves by itself, and not the card. */
const isSlider = (target: EventTarget | null) => (target as Element).closest("input") !== null;

const isCalm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const moveTo = ({ x, y }: Way, scale = 1, turn = 0) => `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) rotate(${turn.toFixed(4)}rad) scale(${scale.toFixed(4)})`;

/**
 * A stack of cards. The top card follows the finger or the mouse in any direction, and once it is let go it moves around the
 * stack to the bottom. So the cards come round again. The children of `stack` are the cards, and the last child of each is
 * its shade. React does not know where they lie.
 */
export function useDeck(open: number, onOpen: (card: number) => void) {
  const stack = useRef<HTMLDivElement>(null);
  const top = useRef(open);
  /** Where the finger holds the top card. */
  const held = useRef<{ way: Way; turn: number } | null>(null);
  /** Cards that stay visible until a moment, although others cover their place in the stack. */
  const visible = useRef(new WeakMap<Element, number>());
  /** Cards on their way out of the stack, each with its height above or below the others. */
  const leaving = useRef(new Map<Element, number>());

  const cardsOf = () => [...stack.current!.children] as HTMLElement[];

  /** Puts every card where it belongs. Those that lie elsewhere move there within `ms`. */
  const lay = useCallback((ms: number) => {
    const cards = cardsOf();
    const now = performance.now();
    const { width = 1 } = held.current ? { width: cards[0]!.offsetWidth } : {};
    // While the top card leaves, the others come up.
    const up = held.current ? Math.min(1, Math.hypot(held.current.way.x, held.current.way.y) / (width / 2)) : 0;
    cards.forEach((card, i) => {
      const place = placeOf(i, top.current, cards.length);
      const { y, scale, shade } = lieOf(Math.max(0, place - up), card.offsetHeight);
      const cover = card.lastElementChild as HTMLElement;
      card.style.visibility = place > 2 + Math.ceil(up) && now >= (visible.current.get(card) ?? 0) ? "hidden" : "";
      card.style.zIndex = String(leaving.current.get(card) ?? 1000 - place);
      card.style.transition = ms > 0 ? `transform ${ms}ms ${EASE}` : "none";
      cover.style.transition = ms > 0 ? `opacity ${ms}ms` : "none";
      card.style.transform = place === 0 && held.current ? moveTo(held.current.way, 1, held.current.turn) : moveTo({ x: 0, y }, scale);
      cover.style.opacity = shade.toFixed(3);
    });
  }, []);

  /** Moves cards from where they are to a place beside the stack and from there to their new place in it. `level` is their height on the way out. */
  const around = useCallback((cards: HTMLElement[], out: Way, turn: number, outMs: number, level: number) => {
    const until = performance.now() + outMs + BACK_MS;
    const from = cards.map((card) => getComputedStyle(card).transform);
    // What was visible stays so until the moving cards have landed on it.
    for (const card of cardsOf()) if (card.style.visibility === "" || cards.includes(card)) visible.current.set(card, until);
    cards.forEach((card, i) => {
      for (const running of card.getAnimations()) running.cancel();
      leaving.current.set(card, level - i);
    });
    held.current = null;
    lay(BACK_MS);
    cards.forEach((card, i) => {
      card.style.transition = "none";
      const { y, scale } = lieOf(placeOf(cardsOf().indexOf(card), top.current, cardsOf().length), card.offsetHeight);
      const aside = moveTo({ x: out.x, y: out.y + y }, scale * (1 - LIFT), turn);
      const way = card.animate([{ transform: from[i]! }, { transform: aside }], { duration: outMs, easing: "cubic-bezier(0.3, 0.5, 0.6, 1)", fill: "forwards" });
      way.onfinish = () => {
        leaving.current.delete(card);
        // The page may have closed in the meantime.
        if (!stack.current) return;
        card.style.zIndex = String(1000 - placeOf(cardsOf().indexOf(card), top.current, cardsOf().length));
        // It ends where the card belongs by then.
        card.animate([{ transform: aside }, {}], { duration: BACK_MS, easing: "cubic-bezier(0.5, 0, 0.2, 1)" });
        way.cancel();
      };
    });
    setTimeout(() => stack.current && !held.current && lay(BACK_MS), outMs + BACK_MS + 30);
  }, [lay]);

  /** Sends the top card to the bottom, in a direction and with a speed in pixels per millisecond. */
  const send = useCallback((way: Way, speed = 0) => {
    const cards = cardsOf();
    if (cards.length < 2) return;
    const card = cards[top.current]!;
    const { way: at, turn } = held.current ?? { way: { x: 0, y: 0 }, turn: Math.sign(way.x) * TURN };
    top.current = (top.current + 1) % cards.length;
    onOpen(top.current);
    if (isCalm()) {
      held.current = null;
      return lay(0);
    }
    const out = clearOf(way, card.offsetWidth, card.offsetHeight);
    // Whoever pulled it further than that does not see it jump back.
    const far = Math.hypot(out.x - at.x, out.y - at.y);
    around([card], out, turn, Math.max(OUT_MS[0], Math.min(OUT_MS[1], far / Math.max(speed, 0.1))), 3000);
  }, [lay, around, onOpen]);

  /** Takes a card and all below it out of the stack and puts them on top, as if someone cuts the deck. */
  const go = useCallback((card: number, still = isCalm()) => {
    const cards = cardsOf();
    const place = placeOf(card, top.current, cards.length);
    if (!cards[card] || (place === 0 && !still)) return;
    // Only the first three of them can be seen.
    const taken = [0, 1, 2].filter((i) => place + i < cards.length).map((i) => cards[(card + i) % cards.length]!);
    top.current = card;
    onOpen(card);
    if (still) return lay(0);
    around(taken, clearOf({ x: 1, y: 0 }, taken[0]!.offsetWidth, taken[0]!.offsetHeight), TURN / 3, OUT_MS[1], 500);
  }, [lay, around, onOpen]);

  useLayoutEffect(() => {
    const deck = stack.current!;
    const resized = new ResizeObserver(() => !held.current && lay(0));
    resized.observe(deck);
    lay(0);

    /** `moves` is unknown until the finger has moved. `at` is where the card was when it was touched. */
    let grip: { from: Way; at: Way; side: number; moves?: boolean; trail: (Way & { time: number })[] } | null = null;
    let dragged = false;
    const grab = (x: number, y: number, time: number) => {
      const card = cardsOf()[top.current]!;
      const { top: upper, height } = card.getBoundingClientRect();
      grip = { from: { x, y }, at: { x: 0, y: 0 }, side: y < upper + height / 2 ? 1 : -1, trail: [{ x, y, time }] };
    };
    const lift = () => {
      const card = cardsOf()[top.current]!;
      // A card that is still on its way is caught where it is.
      const { e, f } = new DOMMatrix(getComputedStyle(card).transform);
      for (const running of card.getAnimations()) running.cancel();
      leaving.current.delete(card);
      grip!.at = { x: e, y: f };
    };
    const move = (x: number, y: number, time: number) => {
      const { from, at, side, trail } = grip!;
      trail.push({ x, y, time });
      const way = { x: at.x + x - from.x, y: at.y + y - from.y };
      held.current = { way, turn: (way.x / deck.clientWidth) * TURN * side };
      lay(0);
    };
    const drop = (time: number, cancelled = false) => {
      const { trail } = grip!;
      const { way } = held.current ?? { way: { x: 0, y: 0 } };
      grip = null;
      const last = trail.at(-1)!;
      const first = trail.findLast((then) => time - then.time >= LATELY) ?? trail[0]!;
      const ms = Math.max(1, time - first.time);
      const speed = { x: (last.x - first.x) / ms, y: (last.y - first.y) / ms };
      if (!cancelled && leaves(way, speed, deck.clientWidth)) return send({ x: way.x + speed.x * 100, y: way.y + speed.y * 100 }, Math.hypot(speed.x, speed.y));
      held.current = null;
      lay(isCalm() ? 0 : BACK_MS);
    };

    const onTouchStart = (event: TouchEvent) => {
      if (deck.children.length < 2) return;
      // The cards take every touch, so that it does not pull the panel down as well.
      event.stopPropagation();
      if (grip?.moves) drop(event.timeStamp, true);
      grip = null;
      if (isSlider(event.target)) return;
      const [finger] = event.touches;
      if (finger && event.touches.length === 1) grab(finger.clientX, finger.clientY, event.timeStamp);
    };
    const onTouchMove = (event: TouchEvent) => {
      const [finger] = event.touches;
      if (!grip || !finger) return;
      // The browser decides with the first movement whether it scrolls, so this has to be as quick.
      if (grip.moves === undefined) {
        const [right, down] = [finger.clientX - grip.from.x, finger.clientY - grip.from.y];
        if (right === 0 && down === 0) return;
        grip.moves = event.cancelable && !(Math.abs(down) > Math.abs(right) && scrolls(event.target as Element, deck, down));
        if (grip.moves) {
          // A browser tells of a movement once it is a few pixels long. The card does not start with that jump.
          grip.from = { x: finger.clientX, y: finger.clientY };
          lift();
        }
      }
      if (!grip.moves) return;
      event.preventDefault();
      move(finger.clientX, finger.clientY, event.timeStamp);
    };
    const onTouchEnd = (event: TouchEvent) => {
      if (grip?.moves) drop(event.timeStamp, event.type === "touchcancel");
      grip = null;
    };

    const onPointerDown = ({ target, pointerType, button, clientX, clientY, timeStamp }: PointerEvent) => {
      dragged = false;
      if (pointerType !== "touch" && !isSlider(target) && button === 0 && deck.children.length > 1) grab(clientX, clientY, timeStamp);
    };
    const onPointerMove = ({ pointerType, pointerId, clientX, clientY, timeStamp }: PointerEvent) => {
      if (pointerType === "touch" || !grip) return;
      if (!grip.moves) {
        if (Math.hypot(clientX - grip.from.x, clientY - grip.from.y) < CLICK_PX) return;
        dragged = grip.moves = true;
        deck.setPointerCapture(pointerId);
        lift();
      }
      move(clientX, clientY, timeStamp);
    };
    const onPointerUp = ({ pointerType, type, timeStamp }: PointerEvent) => {
      if (pointerType === "touch") return;
      if (grip?.moves) drop(timeStamp, type === "pointercancel");
      grip = null;
    };
    const onClick = (event: MouseEvent) => {
      // The end of a drag is no click.
      if (dragged) {
        event.preventDefault();
        return event.stopPropagation();
      }
      const card = cardsOf().findIndex((child) => child.contains(event.target as Node));
      if (card >= 0 && card !== top.current) go(card);
    };
    // A swipe on a trackpad goes on for a while after the fingers are off it. It sends one card.
    let wheeled = 0;
    const onWheel = (event: WheelEvent) => {
      if (Math.abs(event.deltaX) <= Math.abs(event.deltaY) || deck.children.length < 2) return;
      event.preventDefault();
      if (event.timeStamp - wheeled > QUIET_MS) send({ x: -Math.sign(event.deltaX), y: 0 }, 1.6);
      wheeled = event.timeStamp;
    };

    const deaf = listen(deck, { start: onTouchStart, move: onTouchMove, end: onTouchEnd });
    const stop = new AbortController();
    const { signal } = stop;
    deck.addEventListener("pointerdown", onPointerDown, { signal });
    deck.addEventListener("pointermove", onPointerMove, { signal });
    deck.addEventListener("pointerup", onPointerUp, { signal });
    deck.addEventListener("pointercancel", onPointerUp, { signal });
    // Otherwise the mouse would take a photo or a link along, and not the card.
    deck.addEventListener("dragstart", (event) => event.preventDefault(), { signal });
    deck.addEventListener("click", onClick, { signal, capture: true });
    deck.addEventListener("wheel", onWheel, { signal, passive: false });
    return () => {
      deaf();
      stop.abort();
      resized.disconnect();
    };
  }, [lay, send, go]);

  return { stack, go, send };
}
