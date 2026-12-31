import { commonName, lineage, shortName } from "../data/country";
import { Emblem } from "../hex/Emblem";
import { useApp } from "../ui/app";

/** The groups of a found species in two columns, from the kingdom down to the genus. Each opens its card. */
export function Levels({ species, fresh, shown, onGroup }: {
  species: number;
  /** Taxon ids that are marked as new. */
  fresh?: readonly number[] | undefined;
  /** So many of them can be seen by now. The others only have their rank. */
  shown: number;
  onGroup: (taxon: number) => void;
}) {
  const { country, language, t } = useApp();
  const { taxa } = country.file;
  const levels = levelsOf(lineage(country, species));
  return (
    <ol className="found-levels" aria-label={t.card.branch} style={{ gridTemplateRows: `repeat(${Math.ceil(levels.length / 2)}, auto)` }}>
      {levels.map((level, i) => (
        <li key={level} className={i < shown ? "shown" : undefined}>
          <button type="button" onClick={() => onGroup(level)}>
            <Emblem taxon={level} />
            <small>{t.ranks[taxa.rank[level]!]}{fresh?.includes(taxa.id[level]!) && <b className="new">{t.reveal.new}</b>}</small>
            <span>{shortName(commonName(country, level, language), language)}</span>
          </button>
        </li>
      ))}
    </ol>
  );
}

/** The levels of a lineage above the species itself. */
export const levelsOf = (lineage: readonly number[]) => lineage.slice(0, -1);
