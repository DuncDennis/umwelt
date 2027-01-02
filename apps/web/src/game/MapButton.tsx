import { useApp } from "../ui/app";
import { hexagonPath } from "../hex/round";
import { closeSheet } from "./Sheet";

/** Three hexagons for the map of life. */
const HEXAGONS = [[10, 5.5], [5.7, 13], [14.3, 13]].map(([x, y]) => hexagonPath(x!, y!, 4.2)).join("");
/** A pin with a hole for a place on the land. */
const PIN = "M10 1.500a6.500 6.500 0 0 0-6.500 6.500c0 4.700 6.500 10.500 6.500 10.500s6.500-5.800 6.500-10.500a6.500 6.500 0 0 0-6.500-6.500Zm0 4a2.500 2.500 0 1 1 0 5 2.500 2.500 0 0 1 0-5Z";

/** Leads from a card to the place of its species or group on the map. For a challenge, that is a `location` on the land, which is another map. The card makes room. */
export function MapButton({ location = false, onClick }: { location?: boolean; onClick: () => void }) {
  const { t } = useApp();
  const go = (button: Element) => {
    onClick();
    void closeSheet(button, true);
  };
  return (
    <button type="button" className="quiet to-map" onClick={(event) => go(event.currentTarget)}>
      <svg viewBox="0 0 20 20" aria-hidden="true"><path d={location ? PIN : HEXAGONS} fillRule="evenodd" /></svg>
      {location ? t.challenges.toLocation : t.card.toMap}
    </button>
  );
}
