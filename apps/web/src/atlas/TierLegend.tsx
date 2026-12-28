import { TIERS } from "@umwelt/game-core";
import { useApp } from "../ui/app";
import { TierIcon } from "./TierIcon";

interface Props {
  counts: number[];
  selected: number | null;
  onSelect: (tier: number | null) => void;
}

/** Explains the leaves and doubles as a filter. */
export function TierLegend({ counts, selected, onSelect }: Props) {
  const { t } = useApp();
  return (
    <div className="legend" role="group" aria-label={t.atlas.oneRarity}>
      {TIERS.map((tier, i) => (
        <button
          key={tier}
          type="button"
          aria-pressed={selected === i}
          disabled={!counts[i] && selected !== i}
          onClick={() => onSelect(selected === i ? null : i)}
        >
          <TierIcon tier={tier} />
          <span>{t.tiers[tier]}</span>
          <b>{t.number(counts[i]!)}</b>
        </button>
      ))}
    </div>
  );
}
