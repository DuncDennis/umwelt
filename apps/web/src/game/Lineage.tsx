import { commonName, isSpecies, lineage, shortName } from "../data/country";
import { Emblem } from "../hex/Emblem";
import { FacetPhoto } from "../hex/FacetPhoto";
import { useApp } from "../ui/app";

/** The groups that a taxon belongs to, from the kingdom down. An unlocked one opens its card. */
export function Lineage({ taxon, unlocked, onGroup }: {
  taxon: number;
  unlocked: ReadonlySet<number>;
  onGroup: (taxon: number) => void;
}) {
  const { country, language, t } = useApp();
  return (
    <ol className="branch">
      {lineage(country, taxon).map((step) => {
        const name = shortName(commonName(country, step, language), language);
        const opens = step !== taxon && unlocked.has(step) && !isSpecies(country, step);
        return (
          <li key={step} className={unlocked.has(step) ? "lit" : undefined}>
            <span className="sign">{isSpecies(country, step) ? <FacetPhoto species={step} rings={8} /> : <Emblem taxon={step} />}</span>
            <small>{t.ranks[country.file.taxa.rank[step]!]}</small>
            {opens ? <button type="button" onClick={() => onGroup(step)}>{name}</button> : <span>{name}</span>}
          </li>
        );
      })}
    </ol>
  );
}
