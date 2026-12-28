import { areaName } from "../text";
import { useAtlas } from "./atlas";

/** The regions of the map for a select field: the German states in a group of their own, then the other countries. */
export function RegionOptions() {
  const { country, language, t } = useAtlas();
  const [states, countries] = [true, false].map((state) =>
    country.areas.slice(1).filter(({ id }) => id.startsWith("DE-") === state).map((area) => (
      <option key={area.id} value={area.id}>{areaName(area, language)}</option>
    )));
  return <><optgroup label={t.germany}>{states}</optgroup>{countries}</>;
}
