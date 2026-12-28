import { ROOT, commonName, lineage, presentChildren, shortName, type AreaView } from "../data/country";
import { useAtlas } from "./atlas";

/** Seven stops from kingdom to species. Passed stops lead back out. */
export function LevelBar({ taxon, view, onOpen }: { taxon: number; view: AreaView; onOpen: (taxon: number) => void }) {
  const { country, language, t } = useAtlas();
  const { taxa } = country.file;
  const path = lineage(country, taxon);
  const current = taxon === ROOT ? -1 : taxa.rank[taxon]!;
  return (
    <ol className="levels" aria-label={t.levelBar.label}>
      {t.ranks.map((rank, i) => {
        const passed = path.find((step) => taxa.rank[step] === i);
        const state = i === current ? "current" : i < current ? "passed" : "ahead";
        const opens = passed !== undefined && i < current && presentChildren(country, view, passed).length > 1;
        const name = passed === undefined ? "" : commonName(country, passed, language);
        const title = name ? `${rank}: ${name}` : rank;
        return (
          <li key={rank} className={state} aria-current={i === current ? "step" : undefined}>
            {opens
              ? <button type="button" title={title} aria-label={t.levelBar.back(rank, name)} onClick={() => onOpen(passed)}>{rank}</button>
              : <span title={title}>{rank}</span>}
          </li>
        );
      })}
    </ol>
  );
}

/** The names of all groups around the current place, from the kingdom down to the group itself. Empty for all life. */
export function Trail({ taxon }: { taxon: number }) {
  const { country, language, t } = useAtlas();
  return (
    <ol className="trail" aria-label={t.levelBar.path}>
      {lineage(country, taxon).map((step) => <li key={step}>{shortName(commonName(country, step, language), language)}</li>)}
    </ol>
  );
}
