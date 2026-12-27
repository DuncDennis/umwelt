import { useState } from "react";
import { commonName, isSpecies, presentChildren, shortName, type AreaView } from "../data/country";
import { HexIcon } from "../hex/HexShape";
import { cellAt, hexPath } from "../hex/grid";
import { useAtlas } from "../ui/atlas";
import { FOUND, shade } from "./light";

const FIRST = 20;

/** The branches of a group as buttons, so that small ones can be reached as easily as large ones. */
export function Branches({ view, focus, unlocked, found, onOpen }: {
  view: AreaView;
  focus: number;
  unlocked: ReadonlySet<number>;
  found: ReadonlyMap<number, number>;
  onOpen: (taxon: number) => void;
}) {
  const { country, language, t } = useAtlas();
  const [all, setAll] = useState(false);
  const children = presentChildren(country, view, focus);
  const shown = all ? children : children.slice(0, FIRST);
  return (
    <ul className="branches" aria-label={t.eye.branches}>
      {shown.map((taxon) => {
        const known = unlocked.has(taxon);
        const species = isSpecies(country, taxon);
        return (
          <li key={taxon}>
            <button type="button" className={known ? "known" : undefined} onClick={() => onOpen(taxon)}>
              {!species && <HexIcon taxon={taxon} rows={15} />}
              <span>
                {shortName(commonName(country, taxon, language), language)}
                <small>{species ? (known ? t.eye.found : t.eye.notFound) : t.outOf(found.get(taxon) ?? 0, view.species[taxon]!)}</small>
              </span>
            </button>
          </li>
        );
      })}
      {children.length > shown.length && (
        <li><button type="button" onClick={() => setAll(true)}>{t.eye.more(children.length - shown.length)}</button></li>
      )}
    </ul>
  );
}

/** What a hexagon and its brightness mean. */
export function Legend() {
  const { t } = useAtlas();
  const steps = [t.eye.dark, ...t.ranks.slice(0, -1), t.eye.found];
  return (
    <figure className="legend">
      <figcaption>{t.eye.legend}</figcaption>
      <ol>
        {steps.map((step, i) => (
          <li key={step}>
            <svg viewBox="-1 -1 2 2" aria-hidden="true"><path d={hexPath([cellAt(0, 0)])} fill={shade(i, 160)} /></svg>
            {i === 0 || i === FOUND ? <b>{step}</b> : step}
          </li>
        ))}
      </ol>
    </figure>
  );
}
