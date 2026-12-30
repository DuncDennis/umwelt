import type { Tier } from "@umwelt/game-core";
import { useEffect, useRef, useState } from "react";
import type { Pixels } from "../host";
import { useApp } from "../ui/app";
import { drawFrame, insideFrame } from "./frame";
import { drawPortrait, photoOf } from "./portrait";
import { inTurn } from "./turns";

export const density = () => Math.min(3, devicePixelRatio || 1);
/** The mist takes this many milliseconds to dissolve. */
const OPEN_MS = 1200;

/** The width of each canvas on the page, or 0 while it is hidden. To ask the canvas itself, the browser would lay out the page again for each icon. */
const widths = new WeakMap<HTMLCanvasElement, number>();

/** Fits the canvas to its place on the page and empties it. Returns the pixels to each side, or 0 while it is hidden. */
function fit(canvas: HTMLCanvasElement): number {
  const side = Math.round((widths.get(canvas) ?? 0) * density());
  // New memory for every frame of the mist would be a lot of work for a phone.
  // An untouched canvas is 300 wide and 150 high, so its width alone does not tell whether it fits.
  if (side > 0 && (canvas.width !== side || canvas.height !== side)) canvas.width = canvas.height = side;
  else if (side > 0) canvas.getContext("2d")!.clearRect(0, 0, side, side);
  return side;
}

/** Paints now and whenever the canvas changes its size, until the returned function is called. */
export function keepPainted(canvas: HTMLCanvasElement, draw: () => void): () => void {
  const resized = new ResizeObserver(([entry]) => {
    widths.set(canvas, Math.round(entry!.contentRect.width));
    draw();
  });
  resized.observe(canvas);
  return () => resized.disconnect();
}

/** Icons that are fewer pixels than this away from the screen get painted. */
const NEAR = "600px";
/** What waits to come close, and what to do then. A single observer for all of them takes the least time in each frame. */
const far = new Map<Element, () => void>();
let watch: IntersectionObserver | null = null;

/**
 * Calls back once an element comes close to the screen. The list of finds holds hundreds of icons, and the browser has to
 * go through every painted one of them for every frame of a zoom. Returns a function that stops the wait.
 */
function whenNear(element: Element, then: () => void): () => void {
  // The list scrolls by itself on a wide screen. Browsers without scrollMargin paint its icons when they come into sight.
  watch ??= new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      watch!.unobserve(target);
      far.get(target)?.();
      far.delete(target);
    }
  }, { rootMargin: NEAR, scrollMargin: NEAR } as IntersectionObserverInit);
  far.set(element, then);
  watch.observe(element);
  return () => {
    far.delete(element);
    watch!.unobserve(element);
  };
}

/**
 * The icon of a species: its photo in a hexagon, with the colour that the species has on the map around it, and a frame
 * for its rarity if one is given. `open` goes from 0 for a photo behind mist to 1 for a clear one.
 */
export function SpeciesIcon({ species, label, frame, open = 1, onLift }: {
  species: number;
  label?: string;
  frame?: Tier;
  open?: number;
  /** The mist begins to dissolve. */
  onLift?: () => void;
}) {
  const { country, photos, inkOf, t } = useApp();
  const canvas = useRef<HTMLCanvasElement>(null);
  const photo = useRef<Pixels | null>(null);
  /** The species of that photo. */
  const pictured = useRef(species);
  const shown = useRef(open);
  const draw = useRef(() => {});
  const [missing, setMissing] = useState(false);
  const [loaded, setLoaded] = useState(false);
  /** Mist that hides the photo waits for it. Otherwise it would dissolve in front of nothing, and the photo would jump in. */
  const [veiled] = useState(open < 1);
  const goal = veiled && !loaded && !missing ? 0 : open;

  useEffect(() => {
    let current = true;
    let size = 0;
    // A new colour or frame does not bring the mist back.
    if (pictured.current !== species) {
      pictured.current = species;
      photo.current = null;
      setMissing(false);
      setLoaded(false);
    }
    const load = () => {
      // The size can still change in the moment in which the icon leaves the page.
      const pixels = (canvas.current ? widths.get(canvas.current) ?? 0 : 0) * density();
      if (pixels <= size) return;
      size = pixels;
      photoOf(country, photos, species, pixels).then(
        (ready) => inTurn(() => {
          if (!current || pixels < size) return;
          photo.current = ready;
          setLoaded(true);
          setMissing(false);
          draw.current();
        }),
        () => current && !photo.current && setMissing(true),
      );
    };
    draw.current = () => {
      if (!canvas.current) return;
      const side = fit(canvas.current);
      if (side === 0) return;
      const radius = side / 2;
      drawPortrait(canvas.current, photo.current, inkOf(species), frame ? radius * insideFrame(radius / density()) : radius, true, shown.current, species);
      if (frame) drawFrame(canvas.current.getContext("2d")!, frame, radius, radius, radius, true, density());
    };
    let stop = () => {};
    const leave = whenNear(canvas.current!, () => {
      stop = keepPainted(canvas.current!, () => {
        load();
        draw.current();
      });
    });
    return () => {
      current = false;
      leave();
      stop();
    };
  }, [country, photos, species, frame, inkOf]);

  useEffect(() => {
    const from = shown.current;
    if (from === goal) return;
    onLift?.();
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      shown.current = goal;
      return draw.current();
    }
    const start = performance.now();
    let next = requestAnimationFrame(function grow(now) {
      const share = Math.min(1, Math.max(0, (now - start) / OPEN_MS));
      shown.current = from + (goal - from) * share;
      draw.current();
      if (share < 1) next = requestAnimationFrame(grow);
    });
    return () => cancelAnimationFrame(next);
  }, [goal]);

  return (
    <span className="species-icon" role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <canvas ref={canvas} />
      {missing && <small>{t.noPhoto}</small>}
    </span>
  );
}

/** The frame of a tier without a picture, for explaining it. */
export function Frame({ tier }: { tier: Tier }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => keepPainted(canvas.current!, () => {
    const radius = canvas.current ? fit(canvas.current) / 2 : 0;
    if (radius > 0) drawFrame(canvas.current!.getContext("2d")!, tier, radius, radius, radius, true, density());
  }), [tier]);
  return <span className="species-icon" aria-hidden="true"><canvas ref={canvas} /></span>;
}
