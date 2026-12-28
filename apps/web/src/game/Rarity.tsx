import { affinity, type Tier } from "@umwelt/game-core";
import { isState, lineage, oneIn, tierOf, type Kingdom } from "../data/country";
import { frameInk } from "../hex/frame";
import { hexPath, rings } from "../hex/grid";
import { areaName, formatOdds, ofArea } from "../text";
import { useApp } from "../ui/app";
import { isTypicalIn, placesOf, type SavedFind, type ViewOf } from "./finds";

const CELLS = rings(2).map((cell) => ({ cell, path: hexPath([cell], 1.02) }));
const OUTLINE = hexPath(rings(2), 1.5);
const FILL = hexPath(rings(2));

/** A dot in the metal that also frames the picture of a species with this rarity. Empty without any records. */
function Dot({ tier }: { tier: Tier | null }) {
  return (
    <svg className="dot" viewBox="-5.2 -4.6 10.400 9.200" aria-hidden="true">
      <path className="edge" d={OUTLINE} />
      {tier ? CELLS.map(({ cell, path }) => <path key={path} d={path} fill={frameInk(tier, cell)} />) : <path className="none" d={FILL} />}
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
        const tier = view.records[species]! > 0 ? tierOf(view, species) : null;
        return (
          <div key={place.id} className={isState(place.id) ? "state" : undefined}>
            <span>{areaName(place, language)}</span>
            <Dot tier={tier} />
            <b>{tier ? t.tiers[tier] : t.card.neverRecorded}</b>
            <small>{tier && t.odds(formatOdds(odds(place.id), t), kingdom)}</small>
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
