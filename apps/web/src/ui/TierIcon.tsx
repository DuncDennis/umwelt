import type { Tier } from "@umwelt/game-core";
import { TIER_ART } from "../tree/sprites";

export function TierIcon({ tier, size = 18 }: { tier: Tier; size?: number }) {
  const { colors, pixels } = TIER_ART[tier];
  const width = Math.max(...pixels.map((row) => row.length));
  return (
    <svg
      className="tier-icon"
      width={size}
      height={size}
      viewBox={`0 0 ${width} ${pixels.length}`}
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {pixels.flatMap((row, y) =>
        [...row].map((key, x) =>
          key === "." ? null : <rect key={`${x},${y}`} x={x} y={y} width={1.02} height={1.02} fill={colors[key]} />,
        ),
      )}
    </svg>
  );
}
