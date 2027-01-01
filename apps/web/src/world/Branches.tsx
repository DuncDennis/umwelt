import { memo, useEffect, useRef, useState, type PointerEvent } from "react";
import { commonName, isSpecies, presentChildren, shortName, tierOf, type AreaView } from "../data/country";
import { lch } from "../hex/color";
import { Emblem } from "../hex/Emblem";
import { HexLock } from "../hex/HexShape";
import { SpeciesIcon } from "../hex/SpeciesIcon";
import { hexagonPath } from "../hex/round";
import { useApp } from "../ui/app";
import { SPORES, isNamed } from "./light";

const FIRST = 20;
/** A finger that rests on a button for this many milliseconds lights its branch up. Until then it may be about to swipe the row. */
const REST = 200;
/** A finger that moves this many pixels does not rest. */
const STIR = 4;

/** The branches of a group that have a name, as buttons, so that small ones can be reached as easily as large ones. The others are only counted. */
export const Branches = memo(function Branches({ view, focus, unlocked, found, onPoint, onOpen }: {
  view: AreaView;
  focus: number;
  unlocked: ReadonlySet<number>;
  found: ReadonlyMap<number, number>;
  /** Lights the branch up on the map. */
  onPoint: (taxon: number | null) => void;
  onOpen: (taxon: number) => void;
}) {
  const { country, language, t } = useApp();
  const [all, setAll] = useState(false);
  /** The finger on a button, where it went down, and the timer that waits for it to rest. */
  const finger = useRef<{ x: number; y: number; timer: number } | null>(null);
  const lift = () => {
    clearTimeout(finger.current?.timer);
    finger.current = null;
  };
  useEffect(() => lift, []);
  const enter = (event: PointerEvent, taxon: number) => {
    lift();
    if (event.pointerType !== "touch") return onPoint(taxon);
    finger.current = { x: event.clientX, y: event.clientY, timer: window.setTimeout(() => onPoint(taxon), REST) };
  };
  const leave = () => {
    lift();
    onPoint(null);
  };
  const move = ({ pointerType, clientX, clientY }: PointerEvent) => {
    const down = finger.current;
    if (pointerType === "touch" && down && Math.hypot(clientX - down.x, clientY - down.y) > STIR) leave();
  };
  const children = presentChildren(country, view, focus);
  // The species that were found come first, before those of which only the name is known.
  const named = children
    .filter((taxon) => isNamed(country, unlocked, taxon))
    .sort((a, b) => (isSpecies(country, a) ? Number(unlocked.has(b)) - Number(unlocked.has(a)) : 0));
  const shown = all ? named : named.slice(0, FIRST);
  const locked = children.length - named.length;
  return (
    <ul className="branches" aria-label={t.world.branches}>
      {shown.map((taxon) => {
        const known = unlocked.has(taxon);
        const species = isSpecies(country, taxon);
        return (
          <li key={taxon}>
            <button
              type="button"
              className={known ? "known" : undefined}
              onPointerEnter={(event) => enter(event, taxon)}
              onPointerMove={move}
              onPointerLeave={leave}
              onFocus={() => onPoint(taxon)}
              onBlur={() => onPoint(null)}
              onClick={() => onOpen(taxon)}
            >
              {!known ? <HexLock /> : species ? <SpeciesIcon species={taxon} frame={tierOf(view, taxon)} /> : <Emblem taxon={taxon} />}
              <span>
                {shortName(commonName(country, taxon, language), language)}
                <small>{species ? (known ? t.world.found : t.world.notFound) : t.outOf(found.get(taxon) ?? 0, view.species[taxon]!)}</small>
              </span>
            </button>
          </li>
        );
      })}
      {named.length > shown.length && (
        <li><button type="button" onClick={() => setAll(true)}>{t.world.more(named.length - shown.length)}</button></li>
      )}
      {locked > 0 && (
        <li className="rest">
          <HexLock />
          <span>
            {isSpecies(country, children[0]!) ? t.world.unknownCount(locked) : t.world.lockedCount(locked)}
            <small>{isSpecies(country, children[0]!) ? t.world.notFound : t.world.oneSpeciesEach}</small>
          </span>
        </li>
      )}
    </ul>
  );
});

/** The dots of a locked region in the colour key: the middle and the radius. */
const DOTS = [[-0.42, -0.36, 0.17], [0.22, -0.55, 0.12], [0.46, 0.02, 0.18], [-0.08, 0.1, 0.13], [-0.5, 0.34, 0.12], [0.16, 0.58, 0.16]] as const;

/** What the brightness of a hexagon on the map means. It is grey, because it holds for the colours of all kingdoms. */
export function Legend() {
  const { t } = useApp();
  const steps = [
    { name: t.world.locked, light: 0.5, dotted: true },
    { name: t.world.unlocked, light: 0.7 },
    { name: t.world.found, light: 1 },
  ];
  return (
    <ul className="legend">
      {steps.map(({ name, light, dotted }) => (
        <li key={name}>
          <svg viewBox="-1.1 -1.1 2.2 2.2" aria-hidden="true">
            <path d={hexagonPath(0, 0, 1)} fill={lch(light, 0, 0)} />
            {dotted && DOTS.map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} fill={SPORES.ink} />)}
            <path className="edge" d={hexagonPath(0, 0, 1)} />
          </svg>
          {name}
        </li>
      ))}
    </ul>
  );
}
