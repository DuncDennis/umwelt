import { useApp } from "../ui/app";
import { useIcon } from "./HexShape";
import { cornersOf, pointsOn, rankFrame } from "./rankFrame";
import { woodcutOf } from "./woodcuts";

const INK = "#1b1420";
const PAPER = "#f4e8cc";
/** The marks sit in the white rim of the woodcut. `radius` is that of the corners in the middle of the rim, 45 at the edge of the icon. */
const LARGE = { radius: 40, apart: 1.9, line: 0.55, point: 1.75, rim: 0 };
/** The rim of a small print is too narrow for marks, so it is painted over with one that is wider towards the inside. */
const SMALL = { radius: 37.8, apart: 3.8, line: 0.85, point: 3.3, rim: 6 };
const EDGE = 1.8;

/**
 * The icon of a group for the cards and the rank bar. The marks in its rim tell the rank, see rankFrame.ts. A locked group has the lock.
 * `dark` is for the small one of a group that was passed in the rank bar.
 */
export function Emblem({ taxon, fine, dark, locked }: { taxon: number; fine?: boolean; dark?: boolean; locked?: boolean }) {
  const { country } = useApp();
  const icon = useIcon(taxon, fine, dark);
  const { points, lines } = rankFrame(country.file.taxa.rank[taxon]!);
  const { radius, apart, line, point, rim } = fine ? LARGE : SMALL;
  const ring = (at: number, width: number, colour = INK) => (
    <polygon points={cornersOf(at).join(" ")} fill="none" stroke={colour} strokeWidth={width} />
  );
  return (
    <svg className="emblem" viewBox="-39.6 -45 79.2 90" aria-hidden="true">
      <image href={locked ? woodcutOf("locked", fine) : icon} x={-39.6} y={-45} width={79.2} height={90} />
      {rim > 0 && ring(radius, rim, PAPER)}
      {rim > 0 && ring(radius - (rim + EDGE) / Math.sqrt(3), EDGE)}
      {lines === 1 && ring(radius, line)}
      {lines === 2 && ring(radius - apart / 2, line)}
      {lines === 2 && ring(radius + apart / 2, line)}
      {points > 0 && pointsOn(radius, points).map(({ x, y, large }, i) => (
        <circle key={i} cx={x} cy={y} r={large ? point : point * 0.72} fill={INK} />
      ))}
    </svg>
  );
}
