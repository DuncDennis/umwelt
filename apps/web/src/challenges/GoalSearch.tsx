import { useMemo, useState, type ReactNode } from "react";
import { commonName, tierOf } from "../data/country";
import type { Game } from "../game/useGame";
import { SpeciesIcon } from "../hex/SpeciesIcon";
import { layerOf, type Tag } from "../tags/tags";
import { useApp } from "../ui/app";
import { iconOf } from "./Badge";
import { iconOfDraft } from "./Builder";
import { speciesFor, type Goal } from "./challenges";
import { LEAST, plain, searchGoals } from "./search";
import { nameOfGoal } from "./words";

/** So many groups and species show at first. Then more with each press. */
const FIRST_GROUPS = 3;
const FIRST = 12;
const STEP = 60;

/** What is a goal of the challenge by now, and how to change that. */
export interface Picks {
  has: (goal: Goal) => boolean;
  /** Adds a goal, or removes it. */
  toggle: (goal: Goal) => void;
  /** There is no room for another one. */
  full: boolean;
}

/** Finds every species with its photo, and groups and tags, by name. A tap opens the card, and the button beside it adds the goal at once. */
export function GoalSearch({ game, picks, onOpen }: { game: Game; picks: Picks; onOpen: (goal: Goal) => void }) {
  const { country, tags, t } = useApp();
  const b = t.challenges.builder;
  const whole = game.viewOf(country.file.country.id);
  const [query, setQuery] = useState("");
  const { groups, species } = useMemo(() => searchGoals(country, tags, whole, t.tags.names, query), [country, tags, whole, t, query]);
  const wanted = plain(query);
  const nothing = wanted.length >= LEAST && groups.length + species.length === 0;
  return (
    <div className="goal-search">
      <label>{b.find}<span className="field"><input type="search" placeholder={b.findHint} value={query} onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => event.key === "Enter" && event.preventDefault()} autoComplete="off" autoCorrect="off" spellCheck={false} /></span></label>
      <p role="status">{nothing && b.noHit}</p>
      {/* Another search starts with a short list again. */}
      {groups.length > 0 && (
        <section key={`groups ${wanted}`}>
          <h5>{b.groups}</h5>
          <List all={groups} first={FIRST_GROUPS}>{(goal) => <GroupRow key={JSON.stringify(goal)} {...{ goal, picks, onOpen }} />}</List>
        </section>
      )}
      {species.length > 0 && (
        <section key={`species ${wanted}`}>
          <h5>{b.allOf(species.length)}</h5>
          <List all={species} first={FIRST}>{(one) => <SpeciesRow key={one} species={one} {...{ game, picks, onOpen }} />}</List>
        </section>
      )}
    </div>
  );
}

function List<One>({ all, first, children }: { all: readonly One[]; first: number; children: (one: One) => ReactNode }) {
  const { t } = useApp();
  const [shown, setShown] = useState(first);
  return (
    <>
      <ul className="hits">{all.slice(0, shown).map(children)}</ul>
      {all.length > shown && <button type="button" className="quiet" onClick={() => setShown(shown + STEP)}>{t.challenges.more(all.length - shown)}</button>}
    </>
  );
}

interface RowProps {
  picks: Picks;
  onOpen: (goal: Goal) => void;
}

function SpeciesRow({ species, game, picks, onOpen }: RowProps & { species: number; game: Game }) {
  const { country, language, t } = useApp();
  const { taxa } = country.file;
  const goal = useMemo((): Goal => ({ taxa: [taxa.id[species]!] }), [taxa, species]);
  const name = commonName(country, species, language);
  const tier = tierOf(game.viewOf(country.file.country.id), species);
  return (
    <li>
      <button type="button" onClick={() => onOpen(goal)}>
        <SpeciesIcon species={species} frame={tier} />
        <span><b>{name}</b><small>{taxa.name[species] !== name && <><i>{taxa.name[species]}</i> · </>}{t.tiers[tier]}</small></span>
      </button>
      <PickButton {...{ goal, name, picks }} />
    </li>
  );
}

function GroupRow({ goal, picks, onOpen }: RowProps & { goal: Goal }) {
  const { country, tags, language, t } = useApp();
  const name = nameOfGoal(country, language, t, goal);
  const taxon = goal.taxa && country.positionOf.get(goal.taxa[0]!);
  const kind = taxon === undefined ? t.tags.layers[layerOf(goal.tags![0] as Tag)].one : t.ranks[country.file.taxa.rank[taxon]!];
  return (
    <li>
      <button type="button" onClick={() => onOpen(goal)}>
        <img src={iconOf(iconOfDraft(country, { icon: null, goals: [goal] }))} alt="" />
        <span><b>{name}</b><small>{kind} · {t.challenges.builder.allOf(speciesFor(country, tags, goal).size)}</small></span>
      </button>
      <PickButton {...{ goal, name, picks }} />
    </li>
  );
}

/** A plus that becomes a tick once the goal is part of the challenge. */
function PickButton({ goal, name, picks }: { goal: Goal; name: string; picks: Picks }) {
  const { t } = useApp();
  const has = picks.has(goal);
  return (
    <button type="button" className="pick" aria-pressed={has} aria-label={t.challenges.builder.pick(name)} disabled={!has && picks.full} onClick={() => picks.toggle(goal)}>
      <svg viewBox="0 0 20 20" aria-hidden="true"><path d={has ? "m4.500 10.500 3.500 3.500 7.500-8.500" : "M4 10h12M10 4v12"} /></svg>
    </button>
  );
}
