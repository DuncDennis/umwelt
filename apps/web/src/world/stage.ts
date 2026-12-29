import { covers, type Camera } from "./camera";

/** Something on the map that belongs to one level. It is drawn once, and then only moved and faded, which even a slow phone does in every frame. */
export interface Layer {
  group: number;
  /** Whether it can be seen yet. A drawing takes a moment. */
  ready: boolean;
  /** Moves it to its place on a map that shows `seen` and is `width` pixels wide. `i` is its level, `at` the place on the way through them, and `last` the innermost one. */
  move: (seen: Camera, width: number, i: number, at: number, last: number) => void;
  /** How visible it is there. */
  shown: (i: number, at: number, last: number) => number;
  /** The element that fades. */
  box: HTMLElement;
  /** All the land that it covers, if it hides what lies below. */
  cover?: Camera;
}

/** What the map shows right now. */
export interface Moment {
  seen: Camera;
  /** The groups on the way through the levels, and the place on it. */
  path: readonly number[];
  at: number;
}

/** A layer appears or goes within this many seconds when it comes late or is not on the way any more. */
const FADE = 0.12;

/** Holds the layers of all levels, and shows the ones that belong to the current view. `wake` is called when something has to fade in. */
export function stage(wake: () => void) {
  const layers = new Map<Layer, { presence: number; i: number; opacity: number }>();
  /** How visible each element was, in case it comes back as another layer. */
  const known = new WeakMap<HTMLElement, { presence: number; i: number; opacity: number }>();
  let now: Moment | null = null;
  let size = { width: 0, height: 0 };

  /** `seconds` have passed since the last time. With 0 everything is in its final state at once. Returns whether something still fades. */
  const update = (seconds: number): boolean => {
    if (!now || size.width === 0) return false;
    const { seen, path, at } = now;
    let fading = false;
    // At the start there are no names on an empty sea.
    const land = [...layers.keys()].some(({ cover, ready }) => cover && ready);
    for (const [layer, state] of layers) {
      const i = path.indexOf(layer.group);
      // A layer that is not on the way any more leaves from where it was.
      if (i >= 0) state.i = i;
      const goal = i >= 0 && layer.ready && land ? 1 : 0;
      state.presence = seconds === 0 ? goal : goal === 1 ? Math.min(1, state.presence + seconds / FADE) : Math.max(0, state.presence - seconds / FADE);
      if (i >= 0) state.opacity = layer.shown(i, at, path.length - 1);
      if (state.presence !== goal && state.opacity > 0) fading = true;
    }
    const hiding = [...layers].filter(([{ cover }, { presence, opacity }]) => cover && presence * opacity > 0.999 && covers(cover, seen, size.height / size.width));
    const top = Math.max(-1, ...hiding.map(([, { i }]) => i));
    for (const [layer, { presence, i, opacity }] of layers) {
      const { style } = layer.box;
      const visible = presence * opacity > 0.002 && (!layer.cover || i >= top);
      style.visibility = visible ? "" : "hidden";
      if (!visible) continue;
      style.opacity = String(Math.round(presence * opacity * 1000) / 1000);
      layer.move(seen, size.width, i, at, path.length - 1);
    }
    return fading;
  };

  return {
    wake,
    /** Adds a layer. Returns a function that removes it. */
    add(layer: Layer): () => void {
      const state = known.get(layer.box) ?? { presence: 0, i: 0, opacity: 0 };
      known.set(layer.box, state);
      layers.set(layer, state);
      if (update(1e-6)) wake();
      return () => layers.delete(layer);
    },
    resize(width: number, height: number) {
      size = { width, height };
    },
    show(moment: Moment, seconds: number): boolean {
      now = moment;
      return update(seconds);
    },
  };
}

export type Stage = ReturnType<typeof stage>;

/** Moves an element that is as large as the map, and shows the view of `own`, to its place on a map that shows `seen`. Returns how much larger it gets. */
export function carry(element: HTMLElement, own: Camera, seen: Camera, width: number): number {
  const scale = own.reach / seen.reach;
  const pixels = width / 2 / seen.reach;
  const [x, y] = [(own.x - seen.x) * pixels, (own.y - seen.y) * pixels];
  const still = Math.abs(x) < 0.01 && Math.abs(y) < 0.01 && Math.abs(scale - 1) < 1e-4;
  // Letters are only sharp without a scale.
  element.style.transform = still ? "" : `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) scale(${scale.toFixed(5)})`;
  return scale;
}
