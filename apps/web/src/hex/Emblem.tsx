import { lineage } from "../data/country";
import { useApp } from "../ui/app";
import { useIcon } from "./HexShape";
import { cornersOf, pointsOn, rankFrame } from "./rankFrame";
import { woodcutOf } from "./woodcuts";

/** The width of a figure in one colour. The corners of the icon are 44 from its middle. */
const ICON = 54;
/** A woodcut has a little air around it. */
const PRINT = { x: -39.6, y: -45, width: 79.2, height: 90 };
const LARGE = { first: 47.5, apart: 4, line: 1.6, point: 4.6 };
const SMALL = { first: 49, apart: 5.4, line: 2.5, point: 6 };

/**
 * The icon of a group for the cards. Its border tells the rank, see rankFrame.ts. A group without an icon has that of the
 * closest group above it, and a locked one the lock.
 */
export function Emblem({ taxon, fine, locked }: { taxon: number; fine?: boolean; locked?: boolean }) {
  const { country } = useApp();
  const { taxa } = country.file;
  const { woodcut, shape } = useIcon(taxon, { rows: fine ? 21 : 15, fine, closest: true });
  const kingdom = taxa.name[lineage(country, taxon)[0]!]!;
  const { points, lines } = rankFrame(taxa.rank[taxon]!);
  const { first, apart, line, point } = fine ? LARGE : SMALL;
  const print = locked ? woodcutOf("locked", fine) : woodcut ?? woodcutOf(`${kingdom}-tile`, fine);
  return (
    <svg className="emblem" viewBox="-51 -58 102 116" aria-hidden="true">
      <image href={print} {...PRINT} />
      {!locked && !woodcut && shape && (
        <svg x={-ICON / 2} y={-ICON / 2} width={ICON} height={ICON} viewBox={shape.box}><path className="figure" d={shape.path} /></svg>
      )}
      {Array.from({ length: lines }, (_, i) => (
        <polygon key={i} points={cornersOf(first + i * apart).join(" ")} fill="none" stroke="currentColor" strokeWidth={line} />
      ))}
      {points > 0 && pointsOn(first + (Math.max(0, lines - 1) * apart) / 2, points).map(({ x, y, large }, i) => (
        <circle key={i} cx={x} cy={y} r={large ? point : point * 0.72} fill="currentColor" />
      ))}
    </svg>
  );
}
