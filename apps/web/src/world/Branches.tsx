import { memo, useState } from "react";
import { commonName, isSpecies, lineage, presentChildren, shortName, type AreaView } from "../data/country";
import { HexIcon, HexLock } from "../hex/HexShape";
import { cellAt, hexPath } from "../hex/grid";
import { useAtlas } from "../ui/atlas";
import { LOCKED, STRIPES, groundOf, isNamed, shade } from "./light";

const FIRST = 20;

/** The unlocked branches of a group as buttons, so that small ones can be reached as easily as large ones. The locked ones are only counted. */
export const Branches = memo(function Branches({ view, focus, unlocked, found, onPoint, onOpen }: {
  view: AreaView;
  focus: number;
  unlocked: ReadonlySet<number>;
  found: ReadonlyMap<number, number>;
  /** Lights the branch up on the map. */
  onPoint: (taxon: number | null) => void;
  onOpen: (taxon: number) => void;
}) {
  const { country, language, t } = useAtlas();
  const [all, setAll] = useState(false);
  const children = presentChildren(country, view, focus);
  const named = children.filter((taxon) => isNamed(country, unlocked, taxon));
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
              {!species && <HexIcon taxon={taxon} rows={15} />}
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

/** What a hexagon and its brightness mean. */
export function Legend({ focus }: { focus: number }) {
  const { country, t } = useAtlas();
  // In the colours of the continent on the map, or of the plants when all are.
  const kingdom = lineage(country, focus)[0];
  const ground = groundOf(kingdom === undefined ? 47126 : country.file.taxa.id[kingdom]!);
  const steps = [t.world.locked, t.world.unlocked, t.world.found];
  return (
    <figure className="legend">
      <figcaption>{t.world.legend}</figcaption>
      <ol>
        {steps.map((step, i) => (
          <li key={step}>
            <svg viewBox="-1 -1 2 2" aria-hidden="true">
              <path d={hexPath([cellAt(0, 0)])} fill={shade(ground, i, ground.hue)} />
              {i === LOCKED && <path d="M.3 -.95L-.87 .22M.87 -.6L-.87 1.14M.87 .5L.1 1.27" clipPath="url(#swatch)" stroke={STRIPES.ink} strokeWidth="0.33" />}
              <clipPath id="swatch"><path d={hexPath([cellAt(0, 0)])} /></clipPath>
            </svg>
            {step}
          </li>
        ))}
      </ol>
    </figure>
  );
}
