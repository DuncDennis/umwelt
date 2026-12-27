import { TIERS } from "@umwelt/game-core";
import { useMemo, useState } from "react";
import {
  commonName, groupOf, isSpecies, presentChildren, speciesBelow, tierOf, tierTotals, type AreaView,
} from "../data/country";
import type { Texts } from "../text";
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

export function formatOdds(oneIn: number, t: Texts): string {
  const digits = Math.max(0, Math.floor(Math.log10(oneIn)) - 1);
  return t.number(Math.round(oneIn / 10 ** digits) * 10 ** digits);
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
  const { country, t } = useAtlas();
  const tier = tierOf(view, taxon);
  return (
    <button type="button" className="row" onClick={() => onOpen(taxon)}>
      <Photo taxon={taxon} view={view} />
      <Names taxon={taxon} note={t.odds(formatOdds(view.oneIn[taxon]!, t), t.oneIn[groupOf(country, taxon)])} />
      <span className="tier-tag">
        <TierIcon tier={tier} />
        {t.tiers[tier]}
      </span>
    </button>
  );
}

export function BranchList({ taxon, view, highlight, onOpen }: Props) {
  const { country, t } = useAtlas();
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
        return (
          <li key={child}>
            <button type="button" className="row" onClick={() => onOpen(child)}>
              {hasIcon(country.file.taxa.name[child]!) ? <GroupIcon taxon={child} /> : <Photo taxon={child} view={view} />}
              <Names taxon={child} note={t.ranks[country.file.taxa.rank[child]!]} />
              <span className="branch-size">
                <span>{highlight === null ? t.atlas.species(total) : t.atlas.speciesOf(total, TIERS[highlight]!)}</span>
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
  const { country, t } = useAtlas();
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
      <div className="order" role="group" aria-label={t.atlas.order}>
        <button type="button" aria-pressed={!rarestFirst} onClick={() => setRarestFirst(false)}>{t.atlas.commonFirst}</button>
        <button type="button" aria-pressed={rarestFirst} onClick={() => setRarestFirst(true)}>{t.atlas.rarestFirst}</button>
      </div>
      <ul className="rows">
        {species.slice(0, limit).map((one) => (
          <li key={one}><SpeciesRow taxon={one} view={view} onOpen={onOpen} /></li>
        ))}
      </ul>
      {species.length > limit && (
        <button type="button" className="more" onClick={() => setLimit(limit + PAGE * 2)}>
          {t.atlas.showMore(species.length - limit)}
        </button>
      )}
    </>
  );
}
