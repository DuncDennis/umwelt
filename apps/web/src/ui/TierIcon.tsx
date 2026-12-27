import type { Tier } from "@umwelt/game-core";
import { TIER_COLOR, TIER_SHAPE } from "./tiers";

export function TierIcon({ tier, size = 16 }: { tier: Tier; size?: number }) {
  return (
    <svg className="tier-icon" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d={TIER_SHAPE[tier]} fill={TIER_COLOR[tier]} />
    </svg>
  );
}
