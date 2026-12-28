import { useEffect, useRef } from "react";
import { commonName, countryOf, groupOf, isState, lineage, tierOf, type Area, type AreaView } from "../data/country";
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

/** Rough positions of the countries, as column and row. */
const TILES: Record<string, [number, number]> = {
  DE: [2, 1], PL: [4, 1],
  LU: [1, 2], CZ: [3, 2], SK: [4, 2],
  CH: [1, 3], LI: [2, 3], AT: [3, 3], HU: [4, 3],
  SI: [3, 4],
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
  /** The states of the country that is shown. */
  const states = country.regions
    .filter(({ id }) => isState(id) && countryOf(id) === countryOf(view.id))
    .sort((a, b) => areaName(a, language).localeCompare(areaName(b, language), language));
  const tierIn = (area: string) => {
    const there = viewOf(area);
    return there.records[taxon] ? tierOf(there, taxon) : null;
  };
  const cell = (area: Area) => {
    const tier = tierIn(area.id);
    const label = `${areaName(area, language)}: ${tier === null ? t.atlas.noRecordsShort : t.tiers[tier]}`;
    return {
      "aria-label": label, title: label, "aria-current": area.id === view.id || area.id === countryOf(view.id),
      className: tier ? undefined : "absent", onClick: () => onArea(area.id),
    };
  };
  const mark = ({ id }: Area) => {
    const tier = tierIn(id);
    return tier ? <TierIcon tier={tier} size={20} /> : <span className="none">–</span>;
  };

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
          {country.countries.map((one) => {
            const [column, row] = TILES[one.id]!;
            return (
              <button key={one.id} type="button" style={{ gridColumn: column, gridRow: row }} {...cell(one)}>
                {mark(one)}
                {one.id}
              </button>
            );
          })}
        </div>
        {states.length > 0 && (
          <ul className="states" aria-label={areaName(country.countries.find(({ id }) => id === countryOf(view.id))!, language)}>
            {states.map((state) => (
              <li key={state.id}>
                <button type="button" {...cell(state)}>
                  {mark(state)}
                  {areaName(state, language)}
                </button>
              </li>
            ))}
          </ul>
        )}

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
