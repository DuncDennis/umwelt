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
  const { country, language } = useAtlas();
  const [all, setAll] = useState(false);
  const children = presentChildren(country, view, focus);
  const shown = all ? children : children.slice(0, FIRST);
  return (
    <ul className="branches" aria-label="Branches">
      {shown.map((taxon) => {
        const known = unlocked.has(taxon);
        const species = isSpecies(country, taxon);
        return (
          <li key={taxon}>
            <button type="button" className={known ? "known" : undefined} onClick={() => onOpen(taxon)}>
              {!species && <HexIcon taxon={taxon} rows={15} />}
              <span>
                {shortName(commonName(country, taxon, language))}
                <small>{species ? (known ? "found" : "not found yet") : `${found.get(taxon) ?? 0} of ${view.species[taxon]!.toLocaleString("en")}`}</small>
              </span>
            </button>
          </li>
        );
      })}
      {children.length > shown.length && (
        <li><button type="button" onClick={() => setAll(true)}>{children.length - shown.length} more</button></li>
      )}
    </ul>
  );
}

const STEPS = ["dark", "kingdom", "phylum", "class", "order", "family", "genus", "found"];

/** What a hexagon and its brightness mean. */
export function Legend() {
  return (
    <figure className="legend">
      <figcaption>
        One hexagon is one species. The more of its groups you have unlocked, the brighter it is.
      </figcaption>
      <ol>
        {STEPS.map((step, i) => (
          <li key={step}>
            <svg viewBox="-1 -1 2 2" aria-hidden="true"><path d={hexPath([cellAt(0, 0)])} fill={shade(i, 160)} /></svg>
            {i === 0 || i === FOUND ? <b>{step}</b> : step}
          </li>
        ))}
      </ol>
    </figure>
  );
}
