import { useEffect, useRef, useState } from "react";
import { useApp } from "../ui/app";
import { ORDERS, type Order } from "./finds";

/** A branching tree, a clock, a pin on a map and a gem. */
const ICONS: Record<Order, string> = {
  level: "M12 6.800V12M5.500 15.200V12h13v3.200M12 12v3.200M14.300 4.500a2.300 2.300 0 1 1-4.600 0 2.300 2.300 0 0 1 4.600 0ZM7.800 17.500a2.300 2.300 0 1 1-4.600 0 2.300 2.300 0 0 1 4.600 0ZM14.300 17.500a2.300 2.300 0 1 1-4.600 0 2.300 2.300 0 0 1 4.600 0ZM20.800 17.500a2.300 2.300 0 1 1-4.600 0 2.300 2.300 0 0 1 4.600 0Z",
  time: "M12 7v5l3.500 2M20.500 12a8.500 8.500 0 1 1-17 0 8.500 8.500 0 0 1 17 0Z",
  place: "M12 21s-6.500-5.800-6.500-11a6.500 6.500 0 0 1 13 0c0 5.200-6.500 11-6.500 11ZM14.300 10a2.300 2.300 0 1 1-4.600 0 2.300 2.300 0 0 1 4.600 0Z",
  rarity: "M7 4h10l4 5.500L12 20.500 3 9.500ZM3 9.500h18M9 9.500l3 11 3-11L12 4Z",
};
const Icon = ({ order }: { order: Order }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[order]} /></svg>;

/** One button beside the name of the group, which says how the finds are sorted and opens the other ways. Only for a phone: beside the map there is room for all of them. */
export function SortMenu({ order, onOrder }: { order: Order; onOrder: (order: Order) => void }) {
  const { t } = useApp();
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
    addEventListener("keydown", ({ key }) => key === "Escape" && close(), { signal: stop.signal });
    return () => stop.abort();
  }, [open]);
  return (
    <div ref={box} className="sort-menu">
      <button ref={button} type="button" aria-expanded={open} aria-label={`${t.finds.sortBy}: ${t.finds.orders[order]}`} onClick={() => setOpen(!open)}>
        <Icon order={order} />
        {t.finds.orders[order]}
        <svg className="arrow" viewBox="0 0 20 20" aria-hidden="true"><path d="m5 7.500 5 5 5-5" /></svg>
      </button>
      {/* A tap beside the menu closes it, and does nothing else. */}
      {open && <div className="beside" onClick={() => setOpen(false)} />}
      {open && (
        <ul aria-label={t.finds.sortBy}>
          {ORDERS.map((one) => (
            <li key={one}>
              <button
                type="button" aria-pressed={one === order}
                onClick={() => {
                  onOrder(one);
                  close();
                }}
              >
                <Icon order={one} />
                <span><b>{t.finds.orders[one]}</b><small>{t.finds.aboutOrders[one]}</small></span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
