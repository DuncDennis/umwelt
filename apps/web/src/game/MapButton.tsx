import { useApp } from "../ui/app";
import { hexagonPath } from "../hex/round";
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
      <svg viewBox="0 0 20 20" aria-hidden="true"><path d={[[10, 5.5], [5.7, 13], [14.3, 13]].map(([x, y]) => hexagonPath(x!, y!, 4.2)).join("")} /></svg>
      {t.card.toMap}
    </button>
  );
}
