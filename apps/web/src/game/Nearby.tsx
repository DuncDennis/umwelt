import { useCallback, useState } from "react";
import type { Country } from "../data/country";
import { TOWNS, loadNearby, regionAt, speciesNear, type Spot } from "../data/nearby";
import { useAtlas } from "../ui/atlas";
import { Sheet } from "./Sheet";

/** The radius that CE-nearby.json was made for. */
export const REACH_KM = 100;

/** Why the player has to choose a town. */
type Reason = "chosen" | "refused" | "far";

type State =
  | { step: "off" }
  /** Waits for the device or for the data. */
  | { step: "asking" }
  | { step: "failed" }
  /** `town` is an index into TOWNS, or null for the place of the device. */
  | { step: "on"; town: number | null; near: ReadonlySet<number>; region: string };

/**
 * The filter for species that were recorded near the player, and the region of that place. The place of the device is used once,
 * is not stored and is not sent anywhere. A reload turns the filter off.
 */
export function useNearby(country: Country) {
  const [state, setState] = useState<State>({ step: "off" });
  const [choosing, setChoosing] = useState<Reason | null>(null);

  const show = useCallback(async (spot: Spot, town: number | null) => {
    setChoosing(null);
    setState({ step: "asking" });
    try {
      const [nearby, outlines] = await loadNearby();
      const near = speciesNear(country, nearby, spot);
      setState(near ? { step: "on", town, near, region: regionAt(outlines, spot) } : { step: "off" });
      if (!near) setChoosing("far");
    } catch {
      setState({ step: "failed" });
    }
  }, [country]);

  const locate = useCallback(() => {
    setState({ step: "asking" });
    const refused = () => {
      setState({ step: "off" });
      setChoosing("refused");
    };
    if (!navigator.geolocation) return refused();
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => void show({ lat: coords.latitude, lon: coords.longitude }, null),
      refused,
      { maximumAge: 600_000, timeout: 15_000 },
    );
  }, [show]);

  return { state, choosing, setChoosing, show, locate, leave: useCallback(() => setState({ step: "off" }), []) };
}

type NearbyFilter = ReturnType<typeof useNearby>;

/** The switch above the map. */
export function NearbySwitch({ nearby: { state, setChoosing, locate, leave } }: { nearby: NearbyFilter }) {
  const { language, t } = useAtlas();
  const on = state.step === "on";
  return (
    <div className="nearby">
      <button type="button" role="switch" aria-checked={on} disabled={state.step === "asking"} onClick={on ? leave : locate}>
        <i aria-hidden="true" />
        {!on ? t.nearby.only(REACH_KM) : state.town === null ? t.nearby.aroundYou(REACH_KM) : t.nearby.around(REACH_KM, TOWNS[state.town]![language])}
      </button>
      {state.step === "asking" ? <span role="status">{t.nearby.asking}</span>
        : state.step === "failed" ? <span role="status">{t.nearby.failed}</span>
          : <button type="button" className="link" onClick={() => setChoosing("chosen")}>{t.nearby.choose}</button>}
    </div>
  );
}

export function TownChooser({ nearby: { choosing, setChoosing, show, locate } }: { nearby: NearbyFilter }) {
  const { language, t } = useAtlas();
  const [town, setTown] = useState("");
  if (!choosing) return null;
  const sorted = TOWNS.map((one, i) => ({ name: one[language], i })).sort((a, b) => a.name.localeCompare(b.name, language));
  return (
    <Sheet label={t.nearby.choose} onClose={() => setChoosing(null)}>
      <h2>{t.nearby.choose}</h2>
      <p>{t.nearby.why[choosing]}</p>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (town) void show(TOWNS[Number(town)]!, Number(town));
        }}
      >
        <label htmlFor="town">{t.nearby.town}</label>
        <div className="row">
          <select id="town" value={town} onChange={(event) => setTown(event.target.value)}>
            <option value="" disabled>{t.nearby.pick}</option>
            {sorted.map(({ name, i }) => <option key={i} value={i}>{name}</option>)}
          </select>
          <button type="submit" className="primary" disabled={!town}>{t.nearby.show}</button>
        </div>
      </form>
      {choosing === "chosen" && (
        <button type="button" className="quiet" onClick={() => { setChoosing(null); locate(); }}>{t.nearby.useDevice}</button>
      )}
      <p className="aside">{t.nearby.about(REACH_KM)}</p>
    </Sheet>
  );
}
