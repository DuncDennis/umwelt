import { useEffect, useRef } from "react";
import { commonName, groupOf, lineage, tierOf, type AreaView } from "../data/country";
import { areaName, inArea } from "../text";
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

/** Rough positions of the regions, as column and row. */
const TILES: Record<string, [number, number]> = {
  "DE-SH": [2, 1], "DE-MV": [3, 1],
  "DE-HB": [1, 2], "DE-HH": [2, 2], "DE-BE": [3, 2], "DE-BB": [4, 2],
  "DE-NW": [1, 3], "DE-NI": [2, 3], "DE-ST": [3, 3], "DE-SN": [4, 3], PL: [5, 3],
  LU: [1, 4], "DE-RP": [2, 4], "DE-HE": [3, 4], "DE-TH": [4, 4], CZ: [5, 4],
  "DE-SL": [1, 5], "DE-BW": [2, 5], "DE-BY": [3, 5], AT: [4, 5], SK: [5, 5],
  CH: [1, 6], LI: [2, 6], SI: [4, 6], HU: [5, 6],
};

export function SpeciesSheet({ taxon, view, viewOf, onClose, onOpen, onArea }: Props) {
  const { country, language, t } = useAtlas();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!dialog.current!.open) dialog.current!.showModal();
    dialog.current!.scrollTop = 0;
  }, [taxon]);

  const { taxa } = country.file;
  const name = commonName(country, taxon, language);
  // The local name helps an English speaker in Germany. Players in German see only German and scientific names.
  const other = language === "en" && taxa.de[taxon];
  const place = inArea(country.areas.find(({ id }) => id === view.id)!, language);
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
        <button type="button" className="close" aria-label={t.close} onClick={() => dialog.current!.close()}>×</button>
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
              <b>{t.tiers[tierOf(view, taxon)]}</b> {place}
              <br />
              {t.atlas.records(formatOdds(view.oneIn[taxon]!, t), t.oneIn[group], records)}
            </p>
          </div>
        ) : (
          <p className="verdict">{t.atlas.noRecords(place)}</p>
        )}

        <h3>{t.atlas.across}</h3>
        <div className="tiles">
          {country.areas.filter(({ id }) => TILES[id]).map((region) => {
            const { id } = region;
            const there = viewOf(id);
            const tier = there.records[taxon] ? tierOf(there, taxon) : null;
            const [column, row] = TILES[id]!;
            const label = `${areaName(region, language)}: ${tier === null ? t.atlas.noRecordsShort : t.tiers[tier]}`;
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
                {id.replace("DE-", "")}
              </button>
            );
          })}
        </div>

        <h3>{t.atlas.placeInTree}</h3>
        <ol className="lineage">
          {lineage(country, taxon).slice(0, -1).map((above) => (
            <li key={above}>
              <button type="button" onClick={() => onOpen(above)}>
                <span className="detail">{t.ranks[taxa.rank[above]!]}</span>
                {commonName(country, above, language)}
              </button>
            </li>
          ))}
        </ol>
        <p>
          <a href={`https://www.inaturalist.org/taxa/${taxa.id[taxon]}`} target="_blank" rel="noreferrer">
            {t.openOnINaturalist}
          </a>
        </p>
      </div>
    </dialog>
  );
}
