import { TIERS } from "@umwelt/game-core";
import { TIER_COLOR } from "../tree/sprites";

/** How the species of a branch divide into tiers. */
export function TierBar({ counts }: { counts: number[] }) {
  const label = TIERS.flatMap((tier, i) => (counts[i] ? [`${counts[i]} ${tier}`] : [])).join(", ");
  return (
    <span className="tier-bar" role="img" aria-label={label} title={label}>
      {TIERS.map((tier, i) =>
        counts[i] ? <span key={tier} style={{ flexGrow: counts[i], background: TIER_COLOR[tier] }} /> : null,
      )}
    </span>
  );
}
