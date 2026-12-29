import { ROOT, commonName, lineage, presentChildren, shortName, type AreaView } from "../data/country";
import { darkWoodcutOf, woodcutOf } from "../hex/woodcuts";
import { useApp } from "./app";

/** The outline of a hexagon that stands on a corner. */
const HEXAGON = "M20 1.500 38.500 12.250v21.500L20 44.500 1.500 33.750v-21.500Z";

/**
 * Seven stops from kingdom to species, each with the woodcut of its group or of the closest one above that has one.
 * Passed stops lead back out. The species is only outlined, because it opens a card instead of filling the map.
 */
export function RankBar({ taxon, view, onOpen }: { taxon: number; view: AreaView; onOpen: (taxon: number) => void }) {
  const { country, language, t } = useApp();
  const { taxa } = country.file;
  const path = lineage(country, taxon);
  const current = taxon === ROOT ? -1 : taxa.rank[taxon]!;
  return (
    <ol className="ranks" aria-label={t.rankBar.label}>
      {t.ranks.map((rank, i) => {
        const passed = path.find((step) => taxa.rank[step] === i);
        const state = i === current ? "current" : i < current ? "passed" : "ahead";
        const opens = passed !== undefined && i < current && presentChildren(country, view, passed).length > 1;
        const name = passed === undefined ? "" : commonName(country, passed, language);
        const title = name ? `${rank}: ${name}` : rank;
        const print = state === "current" ? woodcutOf : darkWoodcutOf;
        const woodcut = path.filter((step) => taxa.rank[step]! <= i).map((step) => print(taxa.name[step]!)).findLast(Boolean);
        const stop = (
          <>
            <span className="stop">
              {i <= current && woodcut && <img src={woodcut} alt="" draggable={false} />}
              {i === t.ranks.length - 1 && <svg viewBox="0 0 40 46" aria-hidden="true"><path d={HEXAGON} /></svg>}
            </span>
            {rank}
          </>
        );
        return (
          <li key={rank} className={state} aria-current={i === current ? "step" : undefined}>
            {opens
              ? <button type="button" title={title} aria-label={t.rankBar.back(rank, name)} onClick={() => onOpen(passed)}>{stop}</button>
              : <span title={title}>{stop}</span>}
          </li>
        );
      })}
    </ol>
  );
}

/** The names of all groups around the current place, from the kingdom down to the group itself. Empty for all life. */
export function Trail({ taxon }: { taxon: number }) {
  const { country, language, t } = useApp();
  return (
    <ol className="trail" aria-label={t.rankBar.path}>
      {lineage(country, taxon).map((step) => <li key={step}>{shortName(commonName(country, step, language), language)}</li>)}
    </ol>
  );
}
