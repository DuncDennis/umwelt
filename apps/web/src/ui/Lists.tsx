import { TIERS } from "@umwelt/game-core";
import { useMemo, useState } from "react";
import {
  commonName, groupOf, isSpecies, presentChildren, speciesBelow, tierOf, tierTotals, type AreaView,
} from "../data/country";
import { useAtlas } from "./atlas";
import { GroupIcon, hasIcon } from "./GroupIcon";
import { Photo } from "./Photo";
import { TierBar } from "./TierBar";
import { TierIcon } from "./TierIcon";

interface Props {
  taxon: number;
  view: AreaView;
  highlight: number | null;
  onOpen: (taxon: number) => void;
}

const PAGE = 40;

export function formatOdds(oneIn: number): string {
  const digits = Math.max(0, Math.floor(Math.log10(oneIn)) - 1);
  return (Math.round(oneIn / 10 ** digits) * 10 ** digits).toLocaleString("en");
}

function Names({ taxon, note }: { taxon: number; note?: string }) {
  const { country, language } = useAtlas();
  const scientific = country.file.taxa.name[taxon]!;
  const common = commonName(country, taxon, language);
  return (
    <span className="names">
      <span className="name">{common}</span>
      <span className="detail">
        {common !== scientific && <i>{scientific}</i>}
        {note && <span>{note}</span>}
      </span>
    </span>
  );
}

export function SpeciesRow({ taxon, view, onOpen }: { taxon: number; view: AreaView; onOpen: (taxon: number) => void }) {
  const { country } = useAtlas();
  const tier = tierOf(view, taxon);
  return (
    <button type="button" className="row" onClick={() => onOpen(taxon)}>
      <Photo taxon={taxon} view={view} />
      <Names taxon={taxon} note={`1 in ${formatOdds(view.oneIn[taxon]!)} ${groupOf(country, taxon).record} records`} />
      <span className="tier-tag">
        <TierIcon tier={tier} />
        {tier}
      </span>
    </button>
  );
}

export function BranchList({ taxon, view, highlight, onOpen }: Props) {
  const { country } = useAtlas();
  const children = presentChildren(country, view, taxon).filter(
    (child) => highlight === null || tierTotals(view, child)[highlight]! > 0,
  );
  return (
    <ul className="rows">
      {children.map((child) => {
        if (isSpecies(country, child)) {
          return <li key={child}><SpeciesRow taxon={child} view={view} onOpen={onOpen} /></li>;
        }
        const counts = tierTotals(view, child);
        const total = highlight === null ? view.species[child]! : counts[highlight]!;
        const kind = highlight === null ? "" : `${TIERS[highlight]} `;
        return (
          <li key={child}>
            <button type="button" className="row" onClick={() => onOpen(child)}>
              {hasIcon(country.file.taxa.name[child]!) ? <GroupIcon taxon={child} /> : <Photo taxon={child} view={view} />}
              <Names taxon={child} note={country.file.ranks[country.file.taxa.rank[child]!]} />
              <span className="branch-size">
                <span>{total.toLocaleString("en")} {kind}species</span>
                <TierBar counts={counts} />
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export function SpeciesList({ taxon, view, highlight, onOpen }: Props) {
  const { country } = useAtlas();
  const [rarestFirst, setRarestFirst] = useState(false);
  const [limit, setLimit] = useState(PAGE);
  const species = useMemo(() => {
    const all = speciesBelow(country, view, taxon).filter(
      (one) => highlight === null || view.tier[one] === highlight,
    );
    return rarestFirst ? all.reverse() : all;
  }, [country, view, taxon, highlight, rarestFirst]);
  return (
    <>
      <div className="order" role="group" aria-label="Order">
        <button type="button" aria-pressed={!rarestFirst} onClick={() => setRarestFirst(false)}>Most common first</button>
        <button type="button" aria-pressed={rarestFirst} onClick={() => setRarestFirst(true)}>Rarest first</button>
      </div>
      <ul className="rows">
        {species.slice(0, limit).map((one) => (
          <li key={one}><SpeciesRow taxon={one} view={view} onOpen={onOpen} /></li>
        ))}
      </ul>
      {species.length > limit && (
        <button type="button" className="more" onClick={() => setLimit(limit + PAGE * 2)}>
          Show more ({(species.length - limit).toLocaleString("en")} left)
        </button>
      )}
    </>
  );
}
