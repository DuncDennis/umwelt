import { useApp } from "../ui/app";
import { useIcon } from "./HexShape";
import { cornersOf, pointsOn, rankFrame } from "./rankFrame";
import { woodcutOf } from "./woodcuts";

/** A woodcut has a little air around it. */
const PRINT = { x: -39.6, y: -45, width: 79.2, height: 90 };
const LARGE = { first: 47.5, apart: 4, line: 1.6, point: 4.6 };
const SMALL = { first: 49, apart: 5.4, line: 2.5, point: 6 };

/**
 * The icon of a group for the cards. Its border tells the rank, see rankFrame.ts. A locked group has the lock.
 */
export function Emblem({ taxon, fine, locked }: { taxon: number; fine?: boolean; locked?: boolean }) {
  const { country } = useApp();
  const icon = useIcon(taxon, fine);
  const { points, lines } = rankFrame(country.file.taxa.rank[taxon]!);
  const { first, apart, line, point } = fine ? LARGE : SMALL;
  return (
    <svg className="emblem" viewBox="-51 -58 102 116" aria-hidden="true">
      <image href={locked ? woodcutOf("locked", fine) : icon} {...PRINT} />
      {Array.from({ length: lines }, (_, i) => (
        <polygon key={i} points={cornersOf(first + i * apart).join(" ")} fill="none" stroke="currentColor" strokeWidth={line} />
      ))}
      {points > 0 && pointsOn(first + (Math.max(0, lines - 1) * apart) / 2, points).map(({ x, y, large }, i) => (
        <circle key={i} cx={x} cy={y} r={large ? point : point * 0.72} fill="currentColor" />
      ))}
    </svg>
  );
}
