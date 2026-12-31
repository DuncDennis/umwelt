import { commonName, lineage, shortName } from "../data/country";
import { Emblem } from "../hex/Emblem";
import { useApp } from "../ui/app";

/** The way from the kingdom down to a group. An unlocked one above it opens its card. */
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
        return (
          <li key={step} className={unlocked.has(step) ? "lit" : undefined}>
            <span className="sign"><Emblem taxon={step} /></span>
            <small>{t.ranks[country.file.taxa.rank[step]!]}</small>
            {step !== taxon && unlocked.has(step) ? <button type="button" onClick={() => onGroup(step)}>{name}</button> : <span>{name}</span>}
          </li>
        );
      })}
    </ol>
  );
}
