import { useEffect, useRef, useState } from "react";

/** What a button with a menu below it needs: `box` is around both. The menu closes with Escape and when the focus goes elsewhere. */
export function useDropDown() {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const close = () => {
    setOpen(false);
    button.current!.focus({ preventScroll: true });
  };
  useEffect(() => {
    if (!open) return;
    const stop = new AbortController();
    addEventListener("focusin", ({ target }) => !box.current!.contains(target as Node) && setOpen(false), { signal: stop.signal });
    addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;
      // Otherwise it would also close the card that the menu is on.
      event.preventDefault();
      close();
    }, { signal: stop.signal });
    return () => stop.abort();
  }, [open]);
  return { open, setOpen, close, box, button };
}
