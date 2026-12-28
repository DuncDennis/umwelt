import { useApp } from "../ui/app";
import { closeSheet } from "./Sheet";

/** Leads from a card to the place of its species or group on the map. The card makes room. */
export function MapButton({ onClick }: { onClick: () => void }) {
  const { t } = useApp();
  const go = (button: Element) => {
    onClick();
    void closeSheet(button);
  };
  return (
    <button type="button" className="quiet to-map" onClick={(event) => go(event.currentTarget)}>
      <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 18.200S3.800 12 3.800 7.800a6.200 6.200 0 0 1 12.400 0C16.200 12 10 18.200 10 18.200ZM10 5.400l2.200 1.300v2.500L10 10.500 7.800 9.200V6.700Z" /></svg>
      {t.card.toMap}
    </button>
  );
}
