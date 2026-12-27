import { TIERS, affinity } from "@umwelt/game-core";
import { groupOf } from "../data/country";
import { hexPath, cellAt } from "../hex/grid";
import { areaName, ofArea } from "../text";
import { useAtlas } from "../ui/atlas";
import { formatOdds } from "../ui/Lists";
import { tiersOf, type ViewOf } from "./finds";

const PIPS = TIERS.map((_, i) => hexPath([cellAt(i, 0)], 0.88));

function Pips({ filled }: { filled: number }) {
  return (
    <svg className="pips" viewBox="-1 -1.05 8.93 2.100" aria-hidden="true">
      {PIPS.map((path, i) => <path key={path} d={path} className={i < filled ? "on" : undefined} />)}
    </svg>
  );
}

/** Rarity on two levels: the whole country, and the player's state. */
export function Rarity({ species, area, viewOf }: { species: number; area: string | null; viewOf: ViewOf }) {
  const { country, language, t } = useAtlas();
  const tiers = tiersOf(country, viewOf, species, area);
  const group = groupOf(country, species);
  const whole = viewOf(country.file.country.id);
  const rows = [
    { place: country.file.country, tier: tiers.country },
    ...country.areas.filter(({ id }) => id === area).map((place) => ({ place, tier: tiers.state })),
  ];
  return (
    <div className="rarity">
      {rows.map(({ place, tier }) => (
        <div key={place.id}>
          <span>{areaName(place, language)}</span>
          <Pips filled={tier === null ? 0 : TIERS.indexOf(tier) + 1} />
          <b>{tier === null ? t.card.neverRecorded : t.tiers[tier]}</b>
          <small>{tier !== null && t.odds(formatOdds(viewOf(place.id).oneIn[species]!, t), t.oneIn[group])}</small>
        </div>
      ))}
      {tiers.typical && (
        <p className="typical">
          {t.card.typical(ofArea(rows[1]!.place, language), affinity(whole.oneIn[species]!, viewOf(area!).oneIn[species]!))}
        </p>
      )}
    </div>
  );
}
