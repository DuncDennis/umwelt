import { useMemo, type ReactNode } from "react";
import { commonName, tierOf } from "../data/country";
import { SpeciesTags, TagNotes } from "../tags/Tags";
import type { Tag } from "../tags/tags";
import { useApp } from "../ui/app";
import type { NewFind } from "./finds";
import { Gallery } from "./Gallery";
import { Levels } from "./Levels";
import { MapButton } from "./MapButton";
import { ObservationList } from "./ObservationList";
import { Rarity } from "./Rarity";
import { Sheet } from "./Sheet";
import type { Game } from "./useGame";

/** The ways that lead on from the card of a species. */
export interface Ways {
  /** Shows where the species lies on the map. */
  onMap: (species: number) => void;
  onGroup: (taxon: number) => void;
  onTag: (tag: Tag) => void;
}

/** One species, found and mostly also confirmed, in the frame of its rarity in Central Europe. */
export function SpeciesCard({ species, game, returns, onClose, ...ways }: Ways & {
  species: number;
  game: Game;
  /** See Sheet. */
  returns?: boolean | undefined;
  onClose: () => void;
}) {
  const { country, language } = useApp();
  return (
    <Sheet label={commonName(country, species, language)} frame={tierOf(game.viewOf(country.file.country.id), species)} returns={returns} onClose={onClose}>
      <SpeciesStory species={species} game={game} {...ways} />
    </Sheet>
  );
}

/** A card plays in these steps: first the name, then the tags, then each level, and at last all the rest. */
export const NAMED = 1;
const TAGGED = 2;

/** What the card of a species holds: photos, tags, levels, the player's observations and the rarity. A card of a new find holds the same, and marks what is new. */
export function SpeciesStory({ species, game, news, step = Infinity, veil, onPhoto, onMap, onGroup, onTag }: Ways & {
  species: number;
  game: Game;
  news?: NewFind;
  /** How far a new find has played. Everything has its place from the start, and only becomes visible. So nothing moves, and the end is what stays. */
  step?: number;
  /** See Gallery. */
  veil?: ReactNode;
  onPhoto?: () => void;
}) {
  const { country, t } = useApp();
  const id = country.file.taxa.id[species]!;
  /** Newest first, and those without a date last. */
  const own = useMemo(
    () => game.finds.filter(({ taxon }) => taxon === id).sort((a, b) => (b.on ?? "").localeCompare(a.on ?? "") || (b.observation ?? 0) - (a.observation ?? 0)),
    [game.finds, id],
  );
  const days = own.flatMap(({ on }) => on ?? []).sort();
  const from = (first: number) => `part${step >= first ? " shown" : ""}`;
  return (
    <div className="species-story">
      <Gallery species={species} own={own} game={game} veil={veil} onPhoto={onPhoto} />
      <div className={from(NAMED)}>
        <SpeciesNames species={species} />
        {news && (
          <p className="brings">
            {news.opened.length > 0 ? t.reveal.unlocked(news.opened.length - 1, news.tags.length) : t.reveal.again}
            {news.finds.length > 1 && ` ${t.reveal.observations(news.finds.length)}`}
          </p>
        )}
      </div>
      <div className={from(TAGGED)}><SpeciesTags species={species} fresh={news?.tags} onTag={onTag} /></div>
      <Levels species={species} fresh={news?.opened} shown={step - TAGGED} onGroup={onGroup} />
      <div className={from(Infinity)}>
        <TagNotes species={species} />
        <div className="ways">
          {game.unlocked.has(species) && <MapButton onClick={() => onMap(species)} />}
          <SpeciesLink id={id} />
        </div>
        {own.length === 0 && <p>{t.card.notYet}</p>}
        {own.length > 0 && !game.login && <p>{t.card.found(own.length, days[0] ?? null)} {t.card.practiceOnly}</p>}
        {game.login && own.length > 0 && <ObservationList own={own} author={game.login} title={t.card.observations(own.length)} />}
        <Rarity species={species} finds={own} viewOf={game.viewOf} />
      </div>
    </div>
  );
}

/** The name of a species as the title of its card, with its other names. */
export function SpeciesNames({ species }: { species: number }) {
  const { country, language } = useApp();
  const { taxa } = country.file;
  const name = commonName(country, species, language);
  // The local name helps an English speaker in Germany. Players in German see only German and scientific names.
  const other = language === "en" && taxa.de[species];
  return (
    <>
      <h2>{name}</h2>
      <p className="names">
        {taxa.name[species] !== name && <i>{taxa.name[species]}</i>}
        {other && other !== name && <span>{other}</span>}
      </p>
    </>
  );
}

/** The page of a species on iNaturalist. */
export function SpeciesLink({ id }: { id: number }) {
  const { t } = useApp();
  return <a href={`https://www.inaturalist.org/taxa/${id}`} target="_blank" rel="noreferrer">{t.card.speciesPage}</a>;
}
