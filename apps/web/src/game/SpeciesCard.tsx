import { useState } from "react";
import { LEVELS, facets } from "@umwelt/game-core";
import { commonName, lineage, shortName } from "../data/country";
import { photoCredit, photoUrl } from "../data/photos";
import { FacetPhoto } from "../hex/FacetPhoto";
import { ONLINE } from "../host";
import { useAtlas } from "../ui/atlas";
import { Rarity } from "./Rarity";
import { Sheet } from "./Sheet";
import type { Game } from "./useGame";

/** One species: how the player's eye sees it, the real photo, rarity on both levels and its lineage. */
export function SpeciesCard({ species, game, onClose }: { species: number; game: Game; onClose: () => void }) {
  const { country, photos, language } = useAtlas();
  const { taxa, ranks } = country.file;
  const known = game.unlocked.has(species);
  const [real, setReal] = useState(!known);
  const name = commonName(country, species, language);
  const other = (language === "de" ? taxa.en : taxa.de)[species];
  const credit = photoCredit(country, photos, species);
  const url = photoUrl(country, photos, species, "medium");
  const { rings } = LEVELS[game.journey.level]!;
  const own = game.save.finds.filter(({ taxon }) => taxon === taxa.id[species]);
  return (
    <Sheet label={name} onClose={onClose}>
      <div className="portrait">
        {real && ONLINE && url
          ? <img src={url} alt={name} />
          : <FacetPhoto species={species} rings={real ? 40 : rings} label={name} />}
      </div>
      <div className="switch" role="group" aria-label="Picture">
        <button type="button" aria-pressed={!real} onClick={() => setReal(false)}>Your eye, {facets(rings)} facets</button>
        <button type="button" aria-pressed={real} onClick={() => setReal(true)}>Human eye</button>
      </div>
      <h2>{name}</h2>
      <p className="names">
        {taxa.name[species] !== name && <i>{taxa.name[species]}</i>}
        {other && other !== name && <span>{other}</span>}
      </p>
      <p>
        {own.length === 0 && "You have not found it yet."}
        {own.length > 0 && `Found ${own.length === 1 ? "once" : `${own.length} times`}, first on ${own[0]!.on}.`}
        {own.length > 0 && own.every(({ from }) => from === "practice") && " Practice only."}
        {own.length > 0 && own.every(({ status }) => status === "waiting") && " Waiting for the iNaturalist community to confirm it."}
      </p>
      <Rarity species={species} area={game.save.area} viewOf={game.viewOf} />
      <h3>Its branch</h3>
      <ol className="branch">
        {lineage(country, species).map((taxon) => (
          <li key={taxon} className={game.unlocked.has(taxon) ? "lit" : undefined}>
            <small>{ranks[taxa.rank[taxon]!]}</small>
            {shortName(commonName(country, taxon, language))}
          </li>
        ))}
      </ol>
      <p className="links">
        <a href={`https://www.inaturalist.org/taxa/${taxa.id[species]}`} target="_blank" rel="noreferrer">Open on iNaturalist</a>
        {credit && <a href={credit.source} target="_blank" rel="noreferrer">{credit.text}</a>}
      </p>
    </Sheet>
  );
}
