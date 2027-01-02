import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { createPortal } from "react-dom";
import { sourceOf, type OnlinePhoto } from "../data/photos";
import { useApp } from "../ui/app";
import { PhotoCredit } from "./PhotoCredit";
import { CLOSER, fitted, loose, resized, REST, settled, type Place, type Point } from "./photoPlace";
import { leaves } from "./useDeck";

const OPEN_MS = 300;
const BACK_MS = 260;
/** An enlarged photo that is thrown glides on for this long, and as far as it would get in the shorter time. */
const GLIDE_MS = 450;
const GLIDE = 160;
const EASE = "cubic-bezier(0.2, 0.8, 0.3, 1)";
/** A finger that moved less than this many pixels taps. */
const TAP_PX = 8;
/** Two taps within this many milliseconds and pixels belong together. */
const TWICE_MS = 320;
const TWICE_PX = 40;
/** Speed counts over the last moments of the movement, in milliseconds. */
const LATELY = 90;
/** Zoom per pixel of a wheel, and of two fingers on a trackpad. The same as on the map. */
const WHEEL = 0.0024;
const TRACKPAD = 0.012;
const LINES = [1, 32, 400];
/** One press of a key enlarges by this, or moves by this many pixels. */
const KEY_ZOOM = 1.5;
const KEY_PX = 80;

const isCalm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const middleOf = (points: Point[]): Point => ({
  x: points.reduce((sum, { x }) => sum + x, 0) / points.length,
  y: points.reduce((sum, { y }) => sum + y, 0) / points.length,
});

/**
 * One photo on the whole screen. It grows out of the picture that was tapped. Two fingers, two quick taps, a click and the
 * wheel enlarge it, and then a finger moves it. A whole photo follows the finger, and swiped away in any direction it
 * shrinks back to where it came from.
 */
export function FullPhoto({ photo, name, from, onClose }: {
  photo: OnlinePhoto;
  name: string;
  /** What was tapped: the picture on a card, or the icon of the species, which shows a hexagon of it. */
  from: HTMLElement;
  onClose: () => void;
}) {
  const { t } = useApp();
  const dialog = useRef<HTMLDialogElement>(null);
  const image = useRef<HTMLImageElement>(null);
  const isIcon = !(from instanceof HTMLImageElement);
  /** The size of the file, or null until it is known. */
  const size = useRef(from instanceof HTMLImageElement ? { width: from.naturalWidth, height: from.naturalHeight } : null);
  const [failed, setFailed] = useState(false);
  const place = useRef(REST);
  const leaving = useRef(false);
  /** Until this moment it opens, and the second of two quick taps on the card does not close it again. */
  const opening = useRef(0);
  /** Fingers on the photo, or the pressed mouse. */
  const fingers = useRef(new Map<number, Point>());
  /** Where the photo and the fingers were when the last finger came or went. */
  const grip = useRef<{ place: Place; middle: Point; apart: number } | null>(null);
  /** What the fingers have done since the first one came. */
  const move = useRef({ pinched: false, tap: true, start: { x: 0, y: 0 }, trail: [] as (Point & { at: number })[] });
  const lastTap = useRef({ x: 0, y: 0, at: -Infinity });
  const [near, setNear] = useState(false);
  /** Once the photo was enlarged, its finest size is worth loading. */
  const [fine, setFine] = useState(false);
  const [source, setSource] = useState(() => sourceOf(photo.url, "medium"));

  const screen = () => ({ width: dialog.current!.clientWidth, height: dialog.current!.clientHeight });
  const whole = () => fitted(size.current ?? screen(), screen());
  /** A point of the page, counted from the middle of the screen. */
  const pointOf = ({ clientX, clientY }: { clientX: number; clientY: number }): Point => {
    const { width, height } = screen();
    return { x: clientX - width / 2, y: clientY - height / 2 };
  };

  /** Moves the photo to a place within `ms`. `dark` is how much of the ground shows, and `seen` how much of the photo. */
  const show = (to: Place, ms = 0, dark = 1, seen = 1) => {
    place.current = to;
    const time = isCalm() ? 0 : ms;
    image.current!.style.transition = time > 0 ? `transform ${time}ms ${EASE}, opacity ${time}ms` : "none";
    image.current!.style.opacity = String(seen);
    image.current!.style.transform = `translate(${to.x.toFixed(2)}px, ${to.y.toFixed(2)}px) scale(${to.scale.toFixed(4)})`;
    dialog.current!.style.setProperty("--fade", `${time}ms`);
    dialog.current!.style.setProperty("--dark", dark.toFixed(3));
    setNear(to.scale > 1);
    if (to.scale > 1) setFine(true);
  };
  const settle = (to: Place, ms = BACK_MS) => show(settled(to, whole(), screen()), ms);
  /** Enlarges around a point, or shows the whole photo again. */
  const toggle = (at: Point) => settle(place.current.scale > 1 ? REST : resized(REST, CLOSER, at));

  /** The place at which the photo covers the picture on the card, or the icon. */
  const onCard = (): Place => {
    const { left, top, width, height } = from.getBoundingClientRect();
    return { ...pointOf({ clientX: left + width / 2, clientY: top + height / 2 }), scale: Math.max(width / whole().width, height / whole().height) };
  };
  /** Lets the photo grow out of what was tapped. One from an icon has other edges than that, so it also fades in. */
  const enter = (dark: number) => {
    show(onCard(), 0, dark, isIcon ? 0 : 1);
    // The browser has to know this place before the way to the next one starts.
    void image.current!.getBoundingClientRect();
    show(REST, OPEN_MS);
    opening.current = performance.now() + OPEN_MS;
  };
  const leave = () => {
    if (leaving.current) return;
    leaving.current = true;
    show(onCard(), BACK_MS, 0, isIcon ? 0 : 1);
    setTimeout(() => dialog.current?.close(), isCalm() ? 0 : BACK_MS);
  };

  useLayoutEffect(() => {
    const panel = dialog.current!;
    if (!panel.open) {
      panel.showModal();
      // The focus would otherwise go to the close button and mark it.
      panel.focus({ preventScroll: true });
    }
    // There is one photo, and not a second one on the card below it.
    if (!isIcon) from.style.visibility = "hidden";
    enter(0);

    // Safari on a Mac reports two fingers on the trackpad this way. On an iPhone it does so on top of the touches.
    let before = 1;
    const gesture = (event: Event) => {
      const { scale, clientX, clientY } = event as Event & { scale: number; clientX: number; clientY: number };
      if (event.type === "gesturestart") before = 1;
      if (fingers.current.size > 0 || leaving.current) return;
      settle(resized(place.current, scale / before, pointOf({ clientX, clientY })), 0);
      before = scale;
    };
    const turned = () => !leaving.current && show(REST);
    const stop = new AbortController();
    for (const type of ["gesturestart", "gesturechange"]) panel.addEventListener(type, gesture, { signal: stop.signal });
    addEventListener("resize", turned, { signal: stop.signal });
    return () => {
      stop.abort();
      from.style.visibility = "";
    };
  }, []);

  // The picture of the card is there at once. The better one takes its place when it has arrived.
  useEffect(() => {
    let current = true;
    const better = sourceOf(photo.url, fine ? "original" : "large");
    Object.assign(new Image(), better).decode().then(() => current && setSource(better), () => {});
    return () => {
      current = false;
    };
  }, [photo.url, fine]);

  /** Starts anew from where the photo and the fingers are now. */
  const hold = () => {
    const points = [...fingers.current.values()].slice(0, 2);
    const [one, two] = points;
    grip.current = one ? { place: place.current, middle: middleOf(points), apart: two ? Math.hypot(one.x - two.x, one.y - two.y) : 0 } : null;
  };

  const onPointerDown = (event: PointerEvent) => {
    if (leaving.current || (event.pointerType === "mouse" && event.button !== 0)) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const at = pointOf(event);
    if (fingers.current.size === 0) {
      move.current = { pinched: false, tap: true, start: at, trail: [{ ...at, at: event.timeStamp }] };
      // A photo that is still on its way is caught where it is.
      const { e, f, a } = new DOMMatrix(getComputedStyle(image.current!).transform);
      show({ x: e, y: f, scale: a });
    } else {
      move.current.pinched = true;
      move.current.tap = false;
    }
    fingers.current.set(event.pointerId, at);
    hold();
  };

  const onPointerMove = (event: PointerEvent) => {
    if (!fingers.current.has(event.pointerId) || !grip.current) return;
    const at = pointOf(event);
    fingers.current.set(event.pointerId, at);
    const { start, trail, pinched } = move.current;
    trail.push({ ...at, at: event.timeStamp });
    if (move.current.tap) {
      if (Math.hypot(at.x - start.x, at.y - start.y) < TAP_PX) return;
      move.current.tap = false;
      // The photo does not start with a jump.
      hold();
    }
    const points = [...fingers.current.values()].slice(0, 2);
    const [one, two] = points;
    const { place: held, middle, apart } = grip.current;
    const now = middleOf(points);
    if (two) return show(resized(held, Math.max(24, Math.hypot(one!.x - two.x, one!.y - two.y)) / Math.max(24, apart), middle, now));
    const to = { x: held.x + now.x - middle.x, y: held.y + now.y - middle.y, scale: held.scale };
    if (pinched || held.scale > 1) return show(loose(to, whole(), screen()));
    // The whole photo goes along, gets smaller, and lets the card show.
    const { width, height } = screen();
    const far = Math.min(1, Math.hypot(to.x, to.y) / (Math.min(width, height) * 0.9));
    show({ ...to, scale: 1 - 0.3 * far }, 0, 1 - 0.8 * far);
  };

  const onPointerUp = (event: PointerEvent) => {
    if (!fingers.current.delete(event.pointerId)) return;
    hold();
    if (fingers.current.size > 0) return;
    const { pinched, tap, trail } = move.current;
    const at = pointOf(event);
    const { x, y, scale } = place.current;
    if (event.type === "pointercancel") return settle(place.current);
    if (tap) return onTap(at, event);
    if (pinched) return settle(place.current);
    const last = trail.at(-1)!;
    const first = trail.findLast((then) => event.timeStamp - then.at >= LATELY) ?? trail[0]!;
    const ms = Math.max(1, event.timeStamp - first.at);
    const speed = { x: (last.x - first.x) / ms, y: (last.y - first.y) / ms };
    if (scale > 1) return settle({ x: x + speed.x * GLIDE, y: y + speed.y * GLIDE, scale }, GLIDE_MS);
    const { width, height } = screen();
    if (leaves({ x, y }, speed, Math.min(width, height))) leave();
    else settle(REST);
  };

  const onTap = (at: Point, { pointerType, timeStamp }: PointerEvent) => {
    if (timeStamp < opening.current) return settle(REST);
    const { width, height } = whole();
    // A tap beside the whole photo closes it, as beside any panel.
    if (place.current.scale <= 1 && (Math.abs(at.x) > width / 2 || Math.abs(at.y) > height / 2)) return leave();
    const { x, y, at: then } = lastTap.current;
    const second = timeStamp - then < TWICE_MS && Math.hypot(at.x - x, at.y - y) < TWICE_PX;
    lastTap.current = { ...at, at: second ? -Infinity : timeStamp };
    if (second || pointerType === "mouse") toggle(at);
    else settle(place.current);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    // The arrow keys would also turn the cards of new finds below.
    event.stopPropagation();
    if (event.altKey || event.ctrlKey || event.metaKey || leaving.current) return;
    const { x, y, scale } = place.current;
    const [right, down] = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[event.key] ?? [0, 0];
    if (event.key === "+" || event.key === "=") settle(resized(place.current, KEY_ZOOM, REST));
    else if (event.key === "-") settle(resized(place.current, 1 / KEY_ZOOM, REST));
    else if (right || down) settle({ x: x + right! * KEY_PX, y: y + down! * KEY_PX, scale });
    else return;
    event.preventDefault();
  };

  // On the page itself, so that the card and the stack below do not hear of the fingers.
  return createPortal(
    <dialog
      ref={dialog}
      className="full-photo"
      tabIndex={-1}
      aria-label={name}
      onKeyDown={onKeyDown}
      // React also tells the panel around the card of these two, which would close it.
      onCancel={(event) => {
        event.preventDefault();
        event.stopPropagation();
        leave();
      }}
      onClose={(event) => {
        event.stopPropagation();
        onClose();
      }}
    >
      <div
        className={near ? "hold near" : "hold"}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onWheel={({ deltaY, deltaMode, ctrlKey, clientX, clientY }) => {
          if (leaving.current || fingers.current.size > 0) return;
          const by = Math.exp(-deltaY * LINES[deltaMode]! * (ctrlKey ? TRACKPAD : WHEEL));
          settle(resized(place.current, by, pointOf({ clientX, clientY })), 0);
        }}
      >
        <img
          ref={image}
          {...source}
          alt={failed ? "" : name}
          onLoad={({ currentTarget: { naturalWidth: width, naturalHeight: height } }) => {
            setFailed(false);
            if (size.current || leaving.current) return;
            // From an icon, the ground comes first and the photo as soon as it is there.
            size.current = { width, height };
            enter(1);
          }}
          onError={() => setFailed(true)}
        />
      </div>
      {!near && <p>{failed ? t.noPhoto : <PhotoCredit photo={photo} />}</p>}
      <button type="button" className="close" aria-label={t.close} onClick={leave}>
        <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m4 4 12 12M16 4 4 16" stroke="currentColor" strokeWidth="2.500" /></svg>
      </button>
    </dialog>,
    document.body,
  );
}
