import { useLayoutEffect, useRef, type ReactNode } from "react";
import type { Metal } from "../hex/frame";
import { useApp } from "../ui/app";
import { CardFrame } from "./CardFrame";
import { Over } from "./over";
import { swipeDown } from "./swipeDown";

/** The panels that opened from the new finds. */
const overs = new WeakMap<Element, Over>();

/** Slides the panel around an element out of sight and then closes it. One that opened from the new finds shrinks back into them, unless the way leads `elsewhere`. */
export async function closeSheet(inside: Element, elsewhere = false) {
  const dialog = inside.closest("dialog");
  if (!dialog || dialog.classList.contains("returning")) return;
  const over = overs.get(dialog);
  if (over && !elsewhere) {
    dialog.classList.add("returning");
    await over.back();
    if (dialog.isConnected) dialog.close();
    return;
  }
  // The new finds go at once if the way leads elsewhere, and their dark ground with them.
  dialog.classList.remove("over");
  dialog.classList.add("leaving");
  // Without motion there is nothing to wait for. An animation that is cut short must not keep the panel open.
  await Promise.allSettled(dialog.getAnimations().map(({ finished }) => finished));
  // Another panel may have taken its place in the meantime.
  if (dialog.isConnected) dialog.close();
}

/** Whether a panel has just made room for another one. That one then stands still, as if only its content changed. */
let replacing = false;

/** A panel over the game. Escape, the close button and a tap outside close it, and so does pulling it down with a finger. */
export function Sheet({ label, className = "", frame, handle, returns, onClose, children }: {
  label: string;
  className?: string;
  /** A frame for the rarity of what the panel shows, or for a challenge. */
  frame?: Metal;
  /** Whether the handle at the upper edge is the close button, in place of a cross. */
  handle?: boolean;
  /** Whether the panel opened from the new finds. Closing it leads back to them. */
  returns?: boolean | undefined;
  onClose: () => void;
  children: ReactNode;
}) {
  const { t } = useApp();
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const panel = dialog.current!;
    const over = returns ? new Over(panel) : undefined;
    if (over) overs.set(panel, over);
    if (!panel.open) {
      panel.classList.toggle("still", replacing || over !== undefined);
      panel.classList.toggle("over", over !== undefined);
      panel.showModal();
      // The focus would otherwise go to the close button and mark it.
      panel.focus({ preventScroll: true });
      if (!replacing) over?.open();
    }
    const stop = swipeDown(panel, () => void closeSheet(panel), over);
    return () => {
      stop();
      replacing = true;
      queueMicrotask(() => (replacing = false));
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      className={`sheet ${frame ? "framed" : ""} ${className}`}
      tabIndex={-1}
      aria-label={label}
      onCancel={(event) => {
        event.preventDefault();
        void closeSheet(event.currentTarget);
      }}
      onClose={onClose}
      onClick={(event) => event.target === dialog.current && void closeSheet(dialog.current)}
    >
      <div className="sheet-body">
        <button type="button" className={handle ? "close handle" : "close"} aria-label={t.close} onClick={(event) => void closeSheet(event.currentTarget)}>
          {!handle && <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m4 4 12 12M16 4 4 16" stroke="currentColor" strokeWidth="2.500" /></svg>}
        </button>
        {children}
      </div>
      {frame && <CardFrame tier={frame} />}
    </dialog>
  );
}
