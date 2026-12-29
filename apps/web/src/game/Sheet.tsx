import type { Tier } from "@umwelt/game-core";
import { useLayoutEffect, useRef, type ReactNode } from "react";
import { useApp } from "../ui/app";
import { CardFrame } from "./CardFrame";
import { swipeDown } from "./swipeDown";

/** Slides the panel around an element out of sight and then closes it. */
export async function closeSheet(inside: Element) {
  const dialog = inside.closest("dialog");
  if (!dialog) return;
  dialog.classList.add("leaving");
  // Without motion there is nothing to wait for. An animation that is cut short must not keep the panel open.
  await Promise.allSettled(dialog.getAnimations().map(({ finished }) => finished));
  // Another panel may have taken its place in the meantime.
  if (dialog.isConnected) dialog.close();
}

/** Whether a panel has just made room for another one. That one then stands still, as if only its content changed. */
let replacing = false;

/** A panel over the game. Escape, the close button and a tap outside close it, and so does pulling it down with a finger. */
export function Sheet({ label, className = "", frame, onClose, children }: {
  label: string;
  className?: string;
  /** A frame for the rarity of what the panel shows. */
  frame?: Tier;
  onClose: () => void;
  children: ReactNode;
}) {
  const { t } = useApp();
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const panel = dialog.current!;
    if (!panel.open) {
      panel.classList.toggle("still", replacing);
      panel.showModal();
      // The focus would otherwise go to the close button and mark it.
      panel.focus({ preventScroll: true });
    }
    const stop = swipeDown(panel, () => void closeSheet(panel));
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
        <button type="button" className="close" aria-label={t.close} onClick={(event) => void closeSheet(event.currentTarget)}>
          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m4 4 12 12M16 4 4 16" stroke="currentColor" strokeWidth="2.500" /></svg>
        </button>
        {children}
      </div>
      {frame && <CardFrame tier={frame} />}
    </dialog>
  );
}
