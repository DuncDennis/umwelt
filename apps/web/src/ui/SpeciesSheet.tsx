import { useEffect, useRef } from "react";
import { commonName, groupOf, lineage, tierOf, type AreaView } from "../data/country";
import { useAtlas } from "./atlas";
import { formatOdds } from "./Lists";
import { Portrait } from "./Photo";
import { TierIcon } from "./TierIcon";

interface Props {
  taxon: number;
  view: AreaView;
  viewOf: (area: string) => AreaView;
  onClose: () => void;
  onOpen: (taxon: number) => void;
  onArea: (area: string) => void;
}

/** Rough positions of the German states, as column and row. */
const TILES: Record<string, [number, number]> = {
  "DE-SH": [2, 1], "DE-MV": [3, 1],
  "DE-HB": [1, 2], "DE-HH": [2, 2], "DE-BE": [3, 2], "DE-BB": [4, 2],
  "DE-NW": [1, 3], "DE-NI": [2, 3], "DE-ST": [3, 3], "DE-SN": [4, 3],
  "DE-RP": [1, 4], "DE-HE": [2, 4], "DE-TH": [3, 4],
  "DE-SL": [1, 5], "DE-BW": [2, 5], "DE-BY": [3, 5],
};

export function SpeciesSheet({ taxon, view, viewOf, onClose, onOpen, onArea }: Props) {
  const { country, language } = useAtlas();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!dialog.current!.open) dialog.current!.showModal();
    dialog.current!.scrollTop = 0;
  }, [taxon]);

  const { taxa } = country.file;
  const name = commonName(country, taxon, language);
  const other = (language === "de" ? taxa.en : taxa.de)[taxon];
  const area = country.areas.find(({ id }) => id === view.id)!;
  const group = groupOf(country, taxon);
  const records = view.records[taxon]!;

  return (
    <dialog
      ref={dialog}
      className="sheet"
      aria-labelledby="species-name"
      onClose={onClose}
      onClick={(event) => event.target === dialog.current && dialog.current.close()}
    >
      <div className="sheet-body">
        <button type="button" className="close" aria-label="Close" onClick={() => dialog.current!.close()}>×</button>
        <Portrait taxon={taxon} name={name} />
        <h2 id="species-name">{name}</h2>
        <p className="detail">
          {taxa.name[taxon] !== name && <i>{taxa.name[taxon]}</i>}
          {other && other !== name && <span>{other}</span>}
        </p>

        {records > 0 ? (
          <div className="verdict">
            <TierIcon tier={tierOf(view, taxon)} size={44} />
            <p>
              <b>{tierOf(view, taxon)}</b> in {area.name}
              <br />
              About 1 in {formatOdds(view.oneIn[taxon]!)} {group.record} records, from{" "}
              {records.toLocaleString("en")} {records === 1 ? "record" : "records"}.
            </p>
          </div>
        ) : (
          <p className="verdict">No confirmed records in {area.name} yet.</p>
        )}

        <h3>Across Germany</h3>
        <div className="tiles">
          {country.areas.filter(({ id }) => TILES[id]).map(({ id, name: state }) => {
            const there = viewOf(id);
            const tier = there.records[taxon] ? tierOf(there, taxon) : null;
            const [column, row] = TILES[id]!;
            const label = `${state}: ${tier ?? "no records"}`;
            return (
              <button
                key={id}
                type="button"
                style={{ gridColumn: column, gridRow: row }}
                aria-label={label}
                title={label}
                aria-current={id === view.id}
                className={tier ? undefined : "absent"}
                onClick={() => onArea(id)}
              >
                {tier ? <TierIcon tier={tier} size={20} /> : <span className="none">–</span>}
                {id.slice(3)}
              </button>
            );
          })}
        </div>

        <h3>Place in the tree</h3>
        <ol className="lineage">
          {lineage(country, taxon).slice(0, -1).map((above) => (
            <li key={above}>
              <button type="button" onClick={() => onOpen(above)}>
                <span className="detail">{country.file.ranks[taxa.rank[above]!]}</span>
                {commonName(country, above, language)}
              </button>
            </li>
          ))}
        </ol>
        <p>
          <a href={`https://www.inaturalist.org/taxa/${taxa.id[taxon]}`} target="_blank" rel="noreferrer">
            Open on iNaturalist
          </a>
        </p>
      </div>
    </dialog>
  );
}
