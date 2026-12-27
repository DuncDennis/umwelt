import { TIERS, affinity } from "@umwelt/game-core";
import { groupOf } from "../data/country";
import { hexPath, cellAt } from "../hex/grid";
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
  const { country } = useAtlas();
  const tiers = tiersOf(country, viewOf, species, area);
  const group = groupOf(country, species);
  const whole = viewOf(country.file.country.id);
  const rows = [
    { id: country.file.country.id, name: country.file.country.name, tier: tiers.country },
    ...country.areas.filter(({ id }) => id === area).map(({ id, name }) => ({ id, name, tier: tiers.state })),
  ];
  return (
    <div className="rarity">
      {rows.map(({ id, name, tier }) => (
        <div key={id}>
          <span>{name}</span>
          <Pips filled={tier === null ? 0 : TIERS.indexOf(tier) + 1} />
          <b>{tier ?? "never recorded"}</b>
          <small>
            {tier !== null && `1 in ${formatOdds(viewOf(id).oneIn[species]!)} ${group.record} records`}
          </small>
        </div>
      ))}
      {tiers.typical && (
        <p className="typical">
          Typical of {rows[1]!.name}: reported {affinity(whole.oneIn[species]!, viewOf(area!).oneIn[species]!).toFixed(1)} times
          as often here as in the whole country.
        </p>
      )}
    </div>
  );
}
