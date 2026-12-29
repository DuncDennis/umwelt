interface Hands {
  start: (event: TouchEvent) => void;
  move: (event: TouchEvent) => void;
  /** Also if the browser takes the touch away. */
  end: (event: TouchEvent) => void;
}

/**
 * Listens to the touches on an element. A touch belongs to what was under the finger at first, and if that goes from the page
 * in the meantime, the element would no longer hear of it. `move` can keep the browser from scrolling. Returns how to stop.
 */
export function listen(element: HTMLElement, { start, move, end }: Hands): () => void {
  const stop = new AbortController();
  const { signal } = stop;
  const both = (target: EventTarget, only: () => boolean, until: AbortSignal) => {
    target.addEventListener("touchmove", (event) => only() && move(event as TouchEvent), { signal: until, passive: false });
    for (const type of ["touchend", "touchcancel"]) target.addEventListener(type, (event) => only() && end(event as TouchEvent), { signal: until });
  };
  let lost = new AbortController();
  element.addEventListener("touchstart", (event) => {
    lost.abort();
    lost = new AbortController();
    const target = event.target!;
    if (target !== element) both(target, () => !element.contains(target as Node), lost.signal);
    start(event);
  }, { signal, passive: true });
  both(element, () => true, signal);
  return () => {
    stop.abort();
    lost.abort();
  };
}
