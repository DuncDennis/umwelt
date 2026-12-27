import { ROOT, commonName, lineage, presentChildren, type AreaView } from "../data/country";
import { useAtlas } from "./atlas";

/** Seven stops from kingdom to species. Passed stops lead back out. */
export function LevelBar({ taxon, view, onOpen }: { taxon: number; view: AreaView; onOpen: (taxon: number) => void }) {
  const { country, language } = useAtlas();
  const { ranks, taxa } = country.file;
  const path = lineage(country, taxon);
  const current = taxon === ROOT ? -1 : taxa.rank[taxon]!;
  return (
    <ol className="levels" aria-label="Level in the tree of life">
      {ranks.map((rank, i) => {
        const passed = path.find((step) => taxa.rank[step] === i);
        const state = i === current ? "current" : i < current ? "passed" : "ahead";
        const opens = passed !== undefined && i < current && presentChildren(country, view, passed).length > 1;
        const name = passed === undefined ? "" : `: ${commonName(country, passed, language)}`;
        return (
          <li key={rank} className={state} aria-current={i === current ? "step" : undefined}>
            {opens
              ? <button type="button" title={`${rank}${name}`} aria-label={`Back to ${rank}${name}`} onClick={() => onOpen(passed)}>{rank}</button>
              : <span title={`${rank}${name}`}>{rank}</span>}
          </li>
        );
      })}
    </ol>
  );
}
