import { countryOf, isState, type Area } from "../data/country";
import { areaName } from "../text";
import { useAtlas } from "./atlas";

/** All areas for a select field: each country as a group with its states, those without states alone. */
export function RegionOptions() {
  const { country, language } = useAtlas();
  const option = (area: Area) => <option key={area.id} value={area.id}>{areaName(area, language)}</option>;
  return country.countries.map((one) => {
    const states = country.regions.filter(({ id }) => isState(id) && countryOf(id) === one.id);
    if (states.length === 0) return option(one);
    states.sort((a, b) => areaName(a, language).localeCompare(areaName(b, language), language));
    return <optgroup key={one.id} label={areaName(one, language)}>{[one, ...states].map(option)}</optgroup>;
  });
}
