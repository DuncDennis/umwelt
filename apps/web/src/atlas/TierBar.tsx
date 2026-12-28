import { TIERS } from "@umwelt/game-core";
import { useApp } from "../ui/app";
import { TIER_COLOR } from "./tiers";

/** How the species of a branch divide into tiers. */
export function TierBar({ counts }: { counts: number[] }) {
  const { t } = useApp();
  const label = TIERS.flatMap((tier, i) => (counts[i] ? [t.atlas.speciesOf(counts[i], tier)] : [])).join(", ");
  return (
    <span className="tier-bar" role="img" aria-label={label} title={label}>
      {TIERS.map((tier, i) =>
        counts[i] ? <span key={tier} style={{ flexGrow: counts[i], background: TIER_COLOR[tier] }} /> : null,
      )}
    </span>
  );
}
