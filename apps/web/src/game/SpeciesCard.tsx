import { useMemo } from "react";
import { commonName, tierOf } from "../data/country";
import { SpeciesTags } from "../tags/Tags";
import type { Tag } from "../tags/tags";
import { useApp } from "../ui/app";
import { Gallery } from "./Gallery";
import { Lineage } from "./Lineage";
import { MapButton } from "./MapButton";
import { ObservationList } from "./ObservationList";
import { Rarity } from "./Rarity";
import { Sheet } from "./Sheet";
import type { Game } from "./useGame";

/** One species in the frame of its rarity in Central Europe: photos, the player's observations, rarity on both levels and its lineage. */
export function SpeciesCard({ species, game, returns, onMap, onGroup, onTag, onClose }: {
  species: number;
  game: Game;
  /** See Sheet. */
  returns?: boolean | undefined;
  /** Shows where the species lies on the map. */
  onMap: (species: number) => void;
  onGroup: (taxon: number) => void;
  onTag: (tag: Tag) => void;
  onClose: () => void;
}) {
  const { country, language, t } = useApp();
  const { taxa } = country.file;
  const name = commonName(country, species, language);
  // The local name helps an English speaker in Germany. Players in German see only German and scientific names.
  const other = language === "en" && taxa.de[species];
  const id = taxa.id[species]!;
  /** Newest first, and those without a date last. */
  const own = useMemo(
    () => game.finds.filter(({ taxon }) => taxon === id).sort((a, b) => (b.on ?? "").localeCompare(a.on ?? "") || (b.observation ?? 0) - (a.observation ?? 0)),
    [game.finds, id],
  );
  const tier = tierOf(game.viewOf(country.file.country.id), species);
  const days = own.flatMap(({ on }) => on ?? []).sort();
  return (
    <Sheet label={name} frame={tier} returns={returns} onClose={onClose}>
      <Gallery species={species} own={own} game={game} />
      <h2>{name}</h2>
      <p className="names">
        {taxa.name[species] !== name && <i>{taxa.name[species]}</i>}
        {other && other !== name && <span>{other}</span>}
      </p>
      <SpeciesTags species={species} onTag={onTag} />
      <div className="ways">
        <MapButton onClick={() => onMap(species)} />
        <SpeciesLink id={id} />
      </div>
      {own.length === 0 && <p>{t.card.notYet}</p>}
      {own.length > 0 && !game.login && <p>{t.card.found(own.length, days[0] ?? null)} {t.card.practiceOnly}</p>}
      {game.login && own.length > 0 && <ObservationList own={own} author={game.login} title={t.card.observations(own.length)} />}
      <Rarity species={species} finds={own} viewOf={game.viewOf} />
      <h3>{t.card.branch}</h3>
      <Lineage taxon={species} tier={tier} unlocked={game.unlocked} onGroup={onGroup} />
    </Sheet>
  );
}

/** The page of a species on iNaturalist. */
export function SpeciesLink({ id }: { id: number }) {
  const { t } = useApp();
  return <a href={`https://www.inaturalist.org/taxa/${id}`} target="_blank" rel="noreferrer">{t.card.speciesPage}</a>;
}
