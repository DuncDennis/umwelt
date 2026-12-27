import { useEffect, useRef, type ReactNode } from "react";
import { useAtlas } from "../ui/atlas";

/** A panel over the game. Escape, the close button and a tap outside close it. */
export function Sheet({ label, className = "", onClose, children }: {
  label: string;
  className?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const { t } = useAtlas();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!dialog.current!.open) dialog.current!.showModal();
  }, []);
  return (
    <dialog
      ref={dialog}
      className={`sheet ${className}`}
      aria-label={label}
      onClose={onClose}
      onClick={(event) => event.target === dialog.current && dialog.current.close()}
    >
      <div className="sheet-body">
        <button type="button" className="close" aria-label={t.close} onClick={() => dialog.current!.close()}>
          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m4 4 12 12M16 4 4 16" stroke="currentColor" strokeWidth="2.500" /></svg>
        </button>
        {children}
      </div>
    </dialog>
  );
}
