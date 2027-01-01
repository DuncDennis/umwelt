import { useMemo } from "react";
import { commonName, isSpecies, tierOf } from "../data/country";
import { Gallery } from "../game/Gallery";
import { Levels } from "../game/Levels";
import { Rarity } from "../game/Rarity";
import { Sheet, closeSheet } from "../game/Sheet";
import { SpeciesLink, SpeciesNames } from "../game/SpeciesCard";
import type { Game } from "../game/useGame";
import { SpeciesIcon } from "../hex/SpeciesIcon";
import { SpeciesTags, TagNotes, Tiles } from "../tags/Tags";
import { layerOf, type Tag } from "../tags/tags";
import { useApp } from "../ui/app";
import { iconOf } from "./Badge";
import { iconOfDraft } from "./Builder";
import type { Picks } from "./GoalSearch";
import { speciesOf, type Goal } from "./challenges";
import { MOST } from "./format";
import { taxonOf } from "./search";
import { nameOfGoal } from "./words";

interface CardProps {
  goal: Goal;
  game: Game;
  picks: Picks;
  /** Opens the card of another possible goal. */
  onOpen: (goal: Goal) => void;
  onClose: () => void;
}

/**
 * What a goal would ask for, while the player makes a challenge. It is about the species or the group itself, whether the
 * player has found it or not, and shows none of their observations.
 */
export function GoalCard(props: CardProps) {
  const { country } = useApp();
  const taxon = taxonOf(country, props.goal);
  return taxon !== null && isSpecies(country, taxon) ? <SpeciesGoal {...props} species={taxon} /> : <GroupGoal {...props} taxon={taxon} />;
}

function SpeciesGoal({ goal, species, game, picks, onOpen, onClose }: CardProps & { species: number }) {
  const { country, language } = useApp();
  const { id } = country.file.taxa;
  return (
    <Sheet label={commonName(country, species, language)} frame={tierOf(game.viewOf(country.file.country.id), species)} onClose={onClose}>
      <div className="species-story">
        <Gallery species={species} own={[]} game={game} />
        <div className="part shown">
          <ForChallenge />
          <SpeciesNames species={species} />
          <PickGoal goal={goal} picks={picks} />
          <SpeciesTags species={species} onTag={(tag) => onOpen({ tags: [tag] })} />
        </div>
        <Levels species={species} shown={Infinity} onGroup={(group) => onOpen({ taxa: [id[group]!] })} />
        <div className="part shown">
          <TagNotes species={species} />
          <div className="ways"><SpeciesLink id={id[species]!} /></div>
          <Rarity species={species} finds={[]} viewOf={game.viewOf} />
        </div>
      </div>
    </Sheet>
  );
}

/** A group, a tag or a mix of them, with the photos of all species that count. */
function GroupGoal({ goal, taxon, game, picks, onOpen, onClose }: CardProps & { taxon: number | null }) {
  const { country, tags, language, t } = useApp();
  const { taxa } = country.file;
  const whole = game.viewOf(country.file.country.id);
  const species = useMemo(() => speciesOf(country, tags, goal, [whole]), [country, tags, goal, whole]);
  const name = nameOfGoal(country, language, t, goal);
  const tag = !goal.taxa && goal.tags?.length === 1 ? (goal.tags[0] as Tag) : null;
  const kind = taxon !== null ? t.ranks[taxa.rank[taxon]!] : tag && t.tags.layers[layerOf(tag)].one;
  return (
    <Sheet label={name} className="tag-card" onClose={onClose}>
      <div className="tag-head">
        <img className="tag-icon" src={iconOf(iconOfDraft(country, { icon: null, goals: [goal] }))} alt="" draggable={false} />
        <div>
          <ForChallenge />
          <h2>{name}</h2>
          <p>{[kind, t.challenges.builder.allOf(species.length)].filter(Boolean).join(" · ")}</p>
        </div>
      </div>
      {tag && <p>{t.tags.meanings[tag]}</p>}
      <PickGoal goal={goal} picks={picks} />
      {species.length > 0 && <h3>{t.challenges.builder.inThere}</h3>}
      <Tiles species={species}>
        {(one) => {
          const single: Goal = { taxa: [taxa.id[one]!] };
          return (
            <button type="button" aria-pressed={picks.has(single)} onClick={() => onOpen(single)}>
              <span className="picture">
                <SpeciesIcon species={one} frame={tierOf(whole, one)} />
                {picks.has(single) && <svg className="is-goal" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="10" /><path d="m5 10.500 3.500 3.500 6.500-8" /></svg>}
              </span>
              {commonName(country, one, language)}
            </button>
          );
        }}
      </Tiles>
    </Sheet>
  );
}

function ForChallenge() {
  const { t } = useApp();
  return <small className="for-challenge">{t.challenges.builder.forChallenge}</small>;
}

/** Adds the goal or removes it, and closes the card, because that answers what it asks. */
function PickGoal({ goal, picks }: { goal: Goal; picks: Picks }) {
  const { t } = useApp();
  const b = t.challenges.builder;
  const has = picks.has(goal);
  return (
    <div className="pick-goal">
      <button type="button" className={has ? "quiet" : "primary"} disabled={!has && picks.full} onClick={({ currentTarget }) => {
        picks.toggle(goal);
        void closeSheet(currentTarget);
      }}>{has ? b.remove : b.add}</button>
      {!has && picks.full && <p>{b.full(MOST.goals)}</p>}
    </div>
  );
}
