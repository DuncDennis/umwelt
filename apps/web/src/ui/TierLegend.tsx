import { TIERS } from "@umwelt/game-core";
import { TierIcon } from "./TierIcon";

interface Props {
  counts: number[];
  selected: number | null;
  onSelect: (tier: number | null) => void;
}

/** Explains the leaves and doubles as a filter. */
export function TierLegend({ counts, selected, onSelect }: Props) {
  return (
    <div className="legend" role="group" aria-label="Show one rarity">
      {TIERS.map((tier, i) => (
        <button
          key={tier}
          type="button"
          aria-pressed={selected === i}
          disabled={!counts[i] && selected !== i}
          onClick={() => onSelect(selected === i ? null : i)}
        >
          <TierIcon tier={tier} size={20} />
          <span>{tier}</span>
          <b>{counts[i]!.toLocaleString("en")}</b>
        </button>
      ))}
    </div>
  );
}
