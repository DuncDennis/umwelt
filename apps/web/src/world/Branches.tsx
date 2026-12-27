import { memo, useState } from "react";
import { commonName, isSpecies, lineage, presentChildren, shortName, type AreaView } from "../data/country";
import { HexIcon } from "../hex/HexShape";
import { cellAt, hexPath } from "../hex/grid";
import { useAtlas } from "../ui/atlas";
import { FOUND, groundOf, shade } from "./light";

const FIRST = 20;

/** The branches of a group as buttons, so that small ones can be reached as easily as large ones. */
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
  const shown = all ? children : children.slice(0, FIRST);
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
      {children.length > shown.length && (
        <li><button type="button" onClick={() => setAll(true)}>{t.world.more(children.length - shown.length)}</button></li>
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
  const steps = [t.world.dark, ...t.ranks.slice(0, -1), t.world.found];
  return (
    <figure className="legend">
      <figcaption>{t.world.legend}</figcaption>
      <ol>
        {steps.map((step, i) => (
          <li key={step}>
            <svg viewBox="-1 -1 2 2" aria-hidden="true"><path d={hexPath([cellAt(0, 0)])} fill={shade(ground, i, ground.hue)} /></svg>
            {i === 0 || i === FOUND ? <b>{step}</b> : step}
          </li>
        ))}
      </ol>
    </figure>
  );
}
