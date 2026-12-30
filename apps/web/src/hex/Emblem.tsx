import { useId } from "react";
import { useApp } from "../ui/app";
import { useIcon } from "./HexShape";
import { cornersOf, pointsOn, rankFrame } from "./rankFrame";
import { CORNER, pointsOf, rounded } from "./round";
import { woodcutOf } from "./woodcuts";

const INK = "#1b1420";
const PAPER = "#f4e8cc";
/**
 * The marks sit in the white rim of the woodcut, which is painted over to follow the round corners. All numbers are radii of
 * the corners, with 45 at the edge of the icon: the middle of the marks, how far two lines are apart, and the inner edge of the rim.
 */
const LARGE = { radius: 40, apart: 1.9, line: 0.55, point: 1.75, inner: 36.6, edge: 1 };
/** Of a small icon the rim is wider, so that the marks can be told apart. */
const SMALL = { radius: 39.1, apart: 2.7, line: 0.75, point: 2.6, inner: 35.7, edge: 1.4 };
/** The outer edge of the rim. */
const OUTER = 44;

/**
 * The icon of a group for the cards, the map and the rank bar. The marks in its rim tell the rank, see rankFrame.ts. A locked group has the lock.
 * `large` is for sizes above 60 pixels, and `dark` for a group that was passed in the rank bar.
 */
export function Emblem({ taxon, large, dark, locked }: { taxon: number; large?: boolean; dark?: boolean; locked?: boolean }) {
  const { country } = useApp();
  const icon = useIcon(taxon, dark);
  const id = useId();
  const { points, lines } = rankFrame(country.file.taxa.rank[taxon]!);
  const { radius, apart, line, point, inner, edge } = large ? LARGE : SMALL;
  const outline = (at: number) => pointsOf(rounded(cornersOf(at)));
  const ring = (at: number, width: number, colour = INK) => (
    <polygon points={outline(at)} fill="none" stroke={colour} strokeWidth={width} />
  );
  return (
    <svg className="emblem" viewBox="-39.6 -45 79.2 90" aria-hidden="true">
      <clipPath id={id}><polygon points={outline(OUTER)} /></clipPath>
      <image href={locked ? woodcutOf("locked") : icon} x={-39.6} y={-45} width={79.2} height={90} clipPath={`url(#${id})`} />
      {/* A line is as wide as the difference of the radii at its sides, times the cosine of 30 degrees. */}
      {ring((inner + OUTER) / 2, (OUTER - inner) * 0.866, PAPER)}
      {ring(OUTER - 0.6, 2)}
      {ring(inner, edge)}
      {lines === 1 && ring(radius, line)}
      {lines === 2 && ring(radius - apart / 2, line)}
      {lines === 2 && ring(radius + apart / 2, line)}
      {points > 0 && pointsOn(radius, points).map(({ x, y, large: corner }, i) => (
        <circle key={i} cx={corner ? x * CORNER : x} cy={corner ? y * CORNER : y} r={corner ? point : point * 0.72} fill={INK} />
      ))}
    </svg>
  );
}
