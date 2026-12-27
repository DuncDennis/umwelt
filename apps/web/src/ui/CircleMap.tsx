import { TIERS } from "@umwelt/game-core";
import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import {
  ROOT, commonName, isSpecies, settle, shortName, tierOf, tierTotals, type AreaView, type Country,
} from "../data/country";
import { circleTowards, circlesOf, depthOf, inside, type Circle, type Focus } from "../map/levels";
import { useAtlas } from "./atlas";
import { GroupIcon, hasIcon } from "./GroupIcon";
import { Photo } from "./Photo";
import { TierIcon } from "./TierIcon";
import { TIER_COLOR } from "./tiers";

const ZOOM_MS = 620;
const EASING = "cubic-bezier(.45,.05,.2,1)";

/** Every step in is a shade lighter, so a circle keeps its colour when it fills the view. */
export function shade(depth: number): string {
  const lightness = 0.19 + 0.3 * (1 - Math.exp(-(depth + 1) / 4.5));
  return `oklch(${lightness.toFixed(3)} 0.04 ${Math.round(228 - 12 * depth)})`;
}

interface Motion {
  /** "in" and "out" zoom through `circle` of the outer level. "fade" is for unrelated places. */
  kind: "in" | "out" | "fade";
  outer: Focus;
  inner: Focus;
  circle: Circle | null;
}

function planMotion(country: Country, view: AreaView, from: Focus, to: Focus): Motion {
  const inwards = circleTowards(country, view, from, to);
  if (inwards) return { kind: "in", outer: from, inner: to, circle: inwards };
  const outwards = circleTowards(country, view, to, from);
  if (outwards) return { kind: "out", outer: to, inner: from, circle: outwards };
  return { kind: "fade", outer: to, inner: to, circle: null };
}

interface Props {
  focus: Focus;
  view: AreaView;
  highlight: number | null;
  /** Where a tap beside the circle leads. */
  up: Focus | null;
  onFocus: (focus: Focus) => void;
  onSpecies: (taxon: number) => void;
}

export function CircleMap({ focus, view, highlight, up, onFocus, onSpecies }: Props) {
  const { country } = useAtlas();
  const frame = useRef<HTMLDivElement>(null);
  const scene = useRef<HTMLDivElement>(null);
  const [side, setSide] = useState(0);
  const [shown, setShown] = useState({ focus, view });
  const [motion, setMotion] = useState<Motion | null>(null);

  if (shown.focus.taxon !== focus.taxon || shown.focus.page !== focus.page || shown.view !== view) {
    setMotion(
      shown.view === view
        ? planMotion(country, view, shown.focus, focus)
        : { kind: "fade", outer: focus, inner: focus, circle: null },
    );
    setShown({ focus, view });
  }

  useLayoutEffect(() => {
    const element = frame.current!;
    const measure = () => setSide(Math.floor(Math.min(element.clientWidth, element.clientHeight)));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    if (!motion || !scene.current) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setMotion(null);
      return;
    }
    let steps: Keyframe[] = [{ opacity: 0 }, { opacity: 1 }];
    if (motion.circle) {
      const { x, y, r } = motion.circle;
      const zoomed = { transform: `translate(${(-x / r) * 50}%, ${(-y / r) * 50}%) scale(${1 / r})` };
      const whole = { transform: "translate(0, 0) scale(1)" };
      steps = motion.kind === "in" ? [whole, zoomed] : [zoomed, whole];
    }
    const animation = scene.current.animate(steps, {
      duration: motion.kind === "fade" ? 220 : ZOOM_MS,
      easing: EASING,
      fill: "both",
    });
    let current = true;
    animation.finished.then(() => current && setMotion(null), () => {});
    return () => {
      current = false;
      animation.cancel();
    };
  }, [motion]);

  const outer = motion ? motion.outer : focus;
  const size = { width: side, height: side };

  return (
    <div
      className="map"
      ref={frame}
      style={{ background: shade(depthOf(country, view, focus) - 1) }}
      onClick={(event) => (event.target === frame.current || event.target === scene.current) && up && onFocus(up)}
    >
      {side > 0 && (
        <div className="scene" ref={scene} style={size} key={`${view.id}`}>
          <Level
            focus={outer}
            view={view}
            side={side}
            highlight={highlight}
            onFocus={onFocus}
            onSpecies={onSpecies}
            role={motion?.kind === "in" ? "leaving" : motion?.kind === "out" ? "entering" : "still"}
            opened={motion?.circle ? { key: motion.circle.key, focus: motion.inner } : null}
          />
        </div>
      )}
    </div>
  );
}

interface LevelProps extends Omit<Props, "up"> {
  side: number;
  /** Names and icons fade in or out while the map zooms through this level. */
  role: "still" | "entering" | "leaving";
  opened: { key: string; focus: Focus } | null;
}

function Level({ focus, view, side, highlight, onFocus, onSpecies, role, opened }: LevelProps) {
  const { country } = useAtlas();
  const { circles, depth, counts } = useMemo(
    () => ({
      circles: circlesOf(country, view, focus),
      depth: depthOf(country, view, focus),
      counts: tierTotals(view, focus.taxon),
    }),
    [country, view, focus.taxon, focus.page],
  );
  return (
    <div className={`level ${role}`} style={{ "--side": `${side}px`, background: shade(depth) } as CSSProperties}>
      <TierRing counts={counts} highlight={highlight} />
      {circles.map((circle) => {
        const place = {
          left: ((1 + circle.x - circle.r) * side) / 2,
          top: ((1 + circle.y - circle.r) * side) / 2,
          width: circle.r * side,
          height: circle.r * side,
        };
        if (circle.key === opened?.key) {
          const other = role === "leaving" ? "entering" : "leaving";
          return (
            <div key={circle.key} className="opened" style={place}>
              <div style={{ width: side, height: side, transform: `scale(${circle.r})`, transformOrigin: "0 0" }}>
                <Level
                  {...{ view, side, highlight, onFocus, onSpecies }}
                  focus={opened.focus}
                  role={other}
                  opened={null}
                />
              </div>
              <CircleFace circle={circle} view={view} highlight={highlight} ghost={role} />
            </div>
          );
        }
        const next = inside(country, view, focus, circle);
        const matches = highlight === null || circle.taxon === null || tierTotals(view, circle.taxon)[highlight]! > 0;
        return (
          <button
            key={circle.key}
            type="button"
            className={matches ? "circle" : "circle dim"}
            style={{ ...place, background: shade(depth + 1) }}
            onClick={() => (next ? onFocus(next) : onSpecies(circle.taxon!))}
          >
            {next && <Hint focus={next} view={view} color={shade(depth + 2)} />}
            <CircleFace circle={circle} view={view} highlight={highlight} />
          </button>
        );
      })}
    </div>
  );
}

/** The circles one step further in, without names. They become the next level. */
function Hint({ focus, view, color }: { focus: Focus; view: AreaView; color: string }) {
  const { country } = useAtlas();
  const circles = useMemo(() => circlesOf(country, view, focus), [country, view, focus.taxon, focus.page]);
  return (
    <svg className="hint" viewBox="-1 -1 2 2" aria-hidden="true">
      {circles.map(({ key, x, y, r }) => <circle key={key} cx={x} cy={y} r={r} fill={color} />)}
    </svg>
  );
}

interface FaceProps {
  circle: Circle;
  view: AreaView;
  highlight: number | null;
  /** Set while the circle opens or closes, so that its own name fades with the level around it. */
  ghost?: LevelProps["role"];
}

function CircleFace({ circle, view, highlight, ghost }: FaceProps) {
  const { country, language, t } = useAtlas();
  const { taxon } = circle;
  const className = ghost ? `face ghost ${ghost}` : "face";
  const name = taxon === null ? t.atlas.more(circle.count) : shortName(commonName(country, taxon, language), language);
  // The longest word decides how large the name can be.
  const letters = Math.max(...name.split(/[ -]/).map((word) => word.length));
  const width = { "--r": circle.r, "--letters": letters } as CSSProperties;
  if (taxon === null) {
    return (
      <span className={className} style={width}>
        <span className="dots" aria-hidden="true"><i /><i /><i /></span>
        <span className="face-name">{name}</span>
      </span>
    );
  }
  if (isSpecies(country, taxon)) {
    const tier = tierOf(view, taxon);
    return (
      <span className={`${className} species`} style={{ ...width, borderColor: TIER_COLOR[tier] }}>
        <Photo taxon={taxon} view={view} large />
        <span className="face-tier"><TierIcon tier={tier} size={13} /></span>
        <span className="face-name">{name}</span>
      </span>
    );
  }
  const target = settle(country, view, taxon);
  const pictured = [taxon, target].find((one) => one !== ROOT && hasIcon(country.file.taxa.name[one]!));
  const total = highlight === null ? circle.count : tierTotals(view, taxon)[highlight]!;
  return (
    <span className={className} style={width}>
      {pictured === undefined ? <Photo taxon={taxon} view={view} /> : <GroupIcon taxon={pictured} />}
      <span className="face-name">{name}</span>
      <span className="face-count">
        {highlight !== null && <TierIcon tier={TIERS[highlight]!} size={10} />} {t.number(total)}
      </span>
    </span>
  );
}

const RING = 0.985;
const RING_GAP = 0.022;

/** The rarity of all species in this circle, as shares of its outline. */
function TierRing({ counts, highlight }: { counts: number[]; highlight: number | null }) {
  const total = counts.reduce((sum, count) => sum + count, 0);
  if (total === 0) return null;
  const present = counts.filter((count) => count > 0).length;
  const free = 2 * Math.PI - (present > 1 ? present * RING_GAP : 0);
  let angle = -Math.PI / 2;
  return (
    <svg className="tier-ring" viewBox="-1 -1 2 2" aria-hidden="true">
      {TIERS.map((tier, i) => {
        if (!counts[i]) return null;
        const length = (counts[i] / total) * free;
        const start = angle;
        angle += length + (present > 1 ? RING_GAP : 0);
        const point = (at: number) => `${RING * Math.cos(at)} ${RING * Math.sin(at)}`;
        // Two halves, because an arc cannot describe a full circle.
        const middle = start + length / 2;
        return (
          <path
            key={tier}
            d={`M${point(start)}A${RING} ${RING} 0 0 1 ${point(middle)}A${RING} ${RING} 0 0 1 ${point(start + length)}`}
            fill="none"
            stroke={TIER_COLOR[tier]}
            strokeWidth={0.018}
            opacity={highlight === null || highlight === i ? 1 : 0.15}
          />
        );
      })}
    </svg>
  );
}
