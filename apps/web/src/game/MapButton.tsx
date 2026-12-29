import { useApp } from "../ui/app";
import { closeSheet } from "./Sheet";

/** Leads from a card to the place of its species or group on the map. The card makes room. */
export function MapButton({ onClick }: { onClick: () => void }) {
  const { t } = useApp();
  const go = (button: Element) => {
    onClick();
    void closeSheet(button, true);
  };
  return (
    <button type="button" className="quiet to-map" onClick={(event) => go(event.currentTarget)}>
      <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 1.300l3.600 2.100v4.200l-3.600 2.100-3.600-2.100v-4.200ZM5.700 8.800l3.600 2.100v4.200l-3.600 2.100-3.600-2.100v-4.200ZM14.300 8.800l3.600 2.100v4.200l-3.600 2.100-3.600-2.100v-4.200Z" /></svg>
      {t.card.toMap}
    </button>
  );
}
