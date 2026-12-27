import { useState } from "react";
import { LEVELS, facets } from "@umwelt/game-core";
import { commonName, lineage, shortName } from "../data/country";
import { creditText, photoCredit, photoUrl } from "../data/photos";
import { FacetPhoto } from "../hex/FacetPhoto";
import { ONLINE } from "../host";
import { useAtlas } from "../ui/atlas";
import { Rarity } from "./Rarity";
import { Sheet } from "./Sheet";
import type { Game } from "./useGame";

/** One species: how the player's eye sees it, the real photo, rarity on both levels and its lineage. */
export function SpeciesCard({ species, game, onClose }: { species: number; game: Game; onClose: () => void }) {
  const { country, photos, language, t } = useAtlas();
  const { taxa } = country.file;
  const known = game.unlocked.has(species);
  const [real, setReal] = useState(!known);
  const name = commonName(country, species, language);
  // The local name helps an English speaker in Germany. Players in German see only German and scientific names.
  const other = language === "en" && taxa.de[species];
  const credit = photoCredit(country, photos, species);
  const url = photoUrl(country, photos, species, "medium");
  const { rings } = LEVELS[game.journey.level]!;
  const own = game.finds.filter(({ taxon }) => taxon === taxa.id[species]);
  const days = own.flatMap(({ on }) => on ?? []).sort();
  return (
    <Sheet label={name} onClose={onClose}>
      <div className="portrait">
        {real && ONLINE && url
          ? <img src={url} alt={name} />
          : <FacetPhoto species={species} rings={real ? 40 : rings} label={name} />}
      </div>
      <div className="switch" role="group" aria-label={t.card.picture}>
        <button type="button" aria-pressed={!real} onClick={() => setReal(false)}>{t.card.yourEye(facets(rings))}</button>
        <button type="button" aria-pressed={real} onClick={() => setReal(true)}>{t.card.humanEye}</button>
      </div>
      <h2>{name}</h2>
      <p className="names">
        {taxa.name[species] !== name && <i>{taxa.name[species]}</i>}
        {other && other !== name && <span>{other}</span>}
      </p>
      <p>
        {own.length === 0 && t.card.notYet}
        {own.length > 0 && t.card.found(own.length, days[0] ?? null)}
        {own.length > 0 && !game.login && ` ${t.card.practiceOnly}`}
        {own.length > 0 && own.every(({ confirmed }) => !confirmed) && ` ${t.card.waiting}`}
      </p>
      <Rarity species={species} area={game.area} viewOf={game.viewOf} />
      <h3>{t.card.branch}</h3>
      <ol className="branch">
        {lineage(country, species).map((taxon) => (
          <li key={taxon} className={game.unlocked.has(taxon) ? "lit" : undefined}>
            <small>{t.ranks[taxa.rank[taxon]!]}</small>
            {shortName(commonName(country, taxon, language), language)}
          </li>
        ))}
      </ol>
      <p className="links">
        <a href={`https://www.inaturalist.org/taxa/${taxa.id[species]}`} target="_blank" rel="noreferrer">{t.openOnINaturalist}</a>
        {credit && <a href={credit.source} target="_blank" rel="noreferrer">{creditText(t, credit)}</a>}
      </p>
    </Sheet>
  );
}
