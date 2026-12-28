import { TIERS, affinity } from "@umwelt/game-core";
import { isState, lineage, oneIn, tierOf, type Kingdom } from "../data/country";
import { hexPath, cellAt } from "../hex/grid";
import { areaName, formatOdds, ofArea } from "../text";
import { useApp } from "../ui/app";
import { isTypicalIn, placesOf, type SavedFind, type ViewOf } from "./finds";

const PIPS = TIERS.map((_, i) => hexPath([cellAt(i, 0)], 0.88));

function Pips({ filled }: { filled: number }) {
  return (
    <svg className="pips" viewBox="-1 -1.05 8.93 2.100" aria-hidden="true">
      {PIPS.map((path, i) => <path key={path} d={path} className={i < filled ? "on" : undefined} />)}
    </svg>
  );
}

/** Rarity in all of Central Europe, and in each country and state where the observations were made. */
export function Rarity({ species, finds, viewOf }: { species: number; finds: readonly Pick<SavedFind, "area">[]; viewOf: ViewOf }) {
  const { country, language, t } = useApp();
  const { country: whole } = country.file;
  const places = placesOf(country, finds);
  const kingdom = country.file.taxa.id[lineage(country, species)[0]!] as Kingdom;
  const odds = (area: string) => oneIn(country, viewOf(area), species);
  return (
    <div className="rarity">
      {[whole, ...places].map((place) => {
        const view = viewOf(place.id);
        const known = view.records[species]! > 0;
        return (
          <div key={place.id} className={isState(place.id) ? "state" : undefined}>
            <span>{areaName(place, language)}</span>
            <Pips filled={known ? view.tier[species]! + 1 : 0} />
            <b>{known ? t.tiers[tierOf(view, species)] : t.card.neverRecorded}</b>
            <small>{known && t.odds(formatOdds(odds(place.id), t), kingdom)}</small>
          </div>
        );
      })}
      {/* A find counts as typical by its region, not by a country with states. */}
      {places.filter(({ id }) => country.regions.some((region) => region.id === id) && isTypicalIn(country, viewOf, species, id)).map((place) => (
        <p key={place.id} className="typical">{t.card.typical(ofArea(place, language), affinity(odds(whole.id), odds(place.id)))}</p>
      ))}
    </div>
  );
}
