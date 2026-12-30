import { memo, useState } from "react";
import { commonName, isSpecies, presentChildren, shortName, tierOf, type AreaView } from "../data/country";
import { lch } from "../hex/color";
import { Emblem } from "../hex/Emblem";
import { HexLock } from "../hex/HexShape";
import { cellAt, hexPath } from "../hex/grid";
import { SpeciesIcon } from "../hex/SpeciesIcon";
import { useApp } from "../ui/app";
import { STRIPES, isNamed } from "./light";

const FIRST = 20;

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
              onPointerEnter={() => onPoint(taxon)}
              onPointerLeave={() => onPoint(null)}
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

/** What the brightness of a hexagon on the map means. It is grey, because it holds for the colours of all kingdoms. */
export function Legend() {
  const { t } = useApp();
  const steps = [
    { name: t.world.locked, light: 0.5, striped: true },
    { name: t.world.unlocked, light: 0.7 },
    { name: t.world.found, light: 1 },
  ];
  return (
    <>
      <h3>{t.world.onMap}</h3>
      <ul className="legend">
        {steps.map(({ name, light, striped }) => (
          <li key={name}>
            <svg viewBox="-1.1 -1.1 2.2 2.2" aria-hidden="true">
              <path d={hexPath([cellAt(0, 0)])} fill={lch(light, 0, 0)} />
              {striped && <path d="M.9 -1.5L-1.2 .6M1.5 -.7L-.6 1.4" clipPath="url(#swatch)" stroke={STRIPES.ink} strokeWidth="0.45" />}
              <clipPath id="swatch"><path d={hexPath([cellAt(0, 0)])} /></clipPath>
              <path className="edge" d={hexPath([cellAt(0, 0)])} />
            </svg>
            {name}
          </li>
        ))}
      </ul>
    </>
  );
}
