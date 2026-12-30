import { useId } from "react";
import { affinity, type Tier } from "@umwelt/game-core";
import { isState, lineage, oneIn, tierOf, type Kingdom } from "../data/country";
import { cornerAt, litAt, metalInk } from "../hex/frame";
import { pointsOf, rounded } from "../hex/round";
import { areaName, formatOdds, ofArea } from "../text";
import { useApp } from "../ui/app";
import { isTypicalIn, placesOf, type SavedFind, type ViewOf } from "./finds";

const SIDES = [0, 1, 2, 3, 4, 5];
const outline = (radius: number) => pointsOf(rounded(SIDES.map((corner) => cornerAt(radius, corner, true))));

/** A small gem of the metal that also frames the picture of a species with this rarity. Empty without any records. */
function Dot({ tier }: { tier: Tier | null }) {
  const id = useId();
  return (
    <svg className="dot" viewBox="-10 -9 20 18" aria-hidden="true">
      <polygon className="edge" points={outline(10)} />
      <clipPath id={id}><polygon points={outline(8.4)} /></clipPath>
      <g clipPath={`url(#${id})`}>
        {tier ? SIDES.map((side) => {
          const ink = metalInk(tier, litAt((Math.PI / 3) * (side + 0.5)));
          return <polygon key={side} points={`0,0 ${cornerAt(8.4, side, true)} ${cornerAt(8.4, side + 1, true)}`} fill={ink} stroke={ink} strokeWidth="0.3" />;
        }) : <polygon className="none" points={outline(8.4)} />}
        {tier === "epic" && <path d="M-6.800 1.500 1.500-6.800H4.200L-5.400 2.900ZM-1.500 6.800 6.800-1.500 7.600 0 .9 6.800Z" fill="#fff" />}
        {tier === "legendary" && <path d="M-1.500-4.800-.7-2 2.100-1.200-.7-.4-1.500 2.400-2.300-.4-5.100-1.200-2.300-2ZM3.600 1.300 4.100 3.100 5.900 3.600 4.100 4.100 3.600 5.900 3.100 4.100 1.300 3.600 3.100 3.100Z" fill="#fff" />}
      </g>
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
