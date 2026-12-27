import { STORY, matches, type Chapter, type Find, type Goal } from "@umwelt/game-core";
import { commonName, type Country } from "../data/country";
import { FacetPhoto } from "../hex/FacetPhoto";
import { cellAt, hexPath } from "../hex/grid";
import { chapterText, goalText, inArea } from "../text";
import { useAtlas } from "../ui/atlas";
import { pathOf, tiersOf } from "./finds";
import { Sheet } from "./Sheet";
import type { Game } from "./useGame";

/** One hexagon per step, or a single line of ten when a goal needs more. */
export function GoalPips({ goal, progress }: { goal: Goal; progress: number }) {
  const slots = Math.min(goal.count, 10);
  const filled = Math.floor((progress / goal.count) * slots);
  return (
    <svg className="pips" viewBox={`-1 -1.05 ${(slots * Math.sqrt(3) + 0.27).toFixed(2)} 2.1`} aria-hidden="true">
      {Array.from({ length: slots }, (_, i) => (
        <path key={i} d={hexPath([cellAt(i, 0)], 0.88)} className={i < filled ? "on" : undefined} />
      ))}
    </svg>
  );
}

export function GoalRow({ goal, title, progress, onOpen }: { goal: Goal; title: string; progress: number; onOpen: () => void }) {
  const { t } = useAtlas();
  const done = progress >= goal.count;
  return (
    <li>
      <button type="button" className={`goal ${done ? "done" : ""}`} onClick={onOpen}>
        <span>{title}</span>
        <GoalPips goal={goal} progress={progress} />
        <small>{done ? t.storyPage.done : t.outOf(progress, goal.count)}</small>
      </button>
    </li>
  );
}

export function StoryGoals({ chapter, game, onGoal }: { chapter: Chapter; game: Game; onGoal: (goal: Goal) => void }) {
  const { t } = useAtlas();
  return (
    <ul>
      {chapter.goals.map((goal) => (
        <GoalRow key={goal.id} goal={goal} title={goalText(t, goal).title} progress={game.journey.progress.get(goal.id)!} onOpen={() => onGoal(goal)} />
      ))}
    </ul>
  );
}

/** The main story. Finished chapters fold away, and later ones show only their title. */
export function Story({ game, onGoal }: { game: Game; onGoal: (goal: Goal) => void }) {
  const { t } = useAtlas();
  const { chapter } = game.journey;
  return (
    <section className="story" aria-label={t.storyPage.label}>
      <ol>
        {STORY.map((one, i) => {
          const { title, intro } = chapterText(t, one);
          return (
            <li key={one.id} className={i < chapter ? "past" : i === chapter ? "now" : "ahead"}>
              <span className="number">{i + 1}</span>
              {i > chapter ? (
                <h3>{i === chapter + 1 ? title : t.storyPage.stillDark}</h3>
              ) : (
                <details open={i === chapter}>
                  <summary><h3>{title}</h3>{i < chapter && <small>{t.storyPage.done}</small>}</summary>
                  <p>{intro}</p>
                  <StoryGoals chapter={one} game={game} onGoal={onGoal} />
                </details>
              )}
            </li>
          );
        })}
      </ol>
      {chapter >= STORY.length && <p>{t.storyPage.end}</p>}
      <p className="aside">{t.storyPage.anyFind}</p>
    </section>
  );
}

const SUGGESTIONS = 4;

/**
 * The species in the player's state that would help with a goal, most reported first.
 * `adds` says which taxon a find would add to the goal, or null if none.
 */
export function suggestionsFor(
  game: Game,
  country: Country,
  adds: (find: Pick<Find, "path" | "tiers" | "typical">, species: number) => number | null,
): number[] {
  const { viewOf, area } = game;
  const local = viewOf(area);
  const candidates: number[] = [];
  for (let species = country.firstSpecies; species < country.size; species++) {
    if (local.records[species]! > 0) candidates.push(species);
  }
  candidates.sort((a, b) => local.records[b]! - local.records[a]!);
  const chosen: number[] = [];
  const taken = new Set<number>();
  for (const species of candidates) {
    const { typical, ...tiers } = tiersOf(country, viewOf, species, area);
    const taxon = adds({ path: pathOf(country, species), tiers, typical }, species);
    // One species per genus, family or order, whichever the goal counts.
    if (taxon === null || taken.has(taxon)) continue;
    taken.add(taxon);
    chosen.push(species);
    if (chosen.length === SUGGESTIONS) break;
  }
  return chosen;
}

export function GoalCard({ goal, game, onSpecies, onClose }: {
  goal: Goal;
  game: Game;
  onSpecies: (species: number) => void;
  onClose: () => void;
}) {
  const { country, language, t } = useAtlas();
  const { title, hint } = goalText(t, goal);
  const { unlocked } = game;
  const progress = game.journey.progress.get(goal.id)!;
  const suggestions = progress < goal.count ? suggestionsFor(game, country, (find, species) => {
    const taxon = matches(goal, find);
    if (taxon === null || unlocked.has(species) || (goal.count > 1 && unlocked.has(country.positionOf.get(taxon)!))) return null;
    return taxon;
  }) : [];
  const state = country.areas.find(({ id }) => id === game.area)!;
  return (
    <Sheet label={title} onClose={onClose}>
      <h2>{title}</h2>
      <p className="goal-state">
        <GoalPips goal={goal} progress={progress} /> {progress >= goal.count ? t.storyPage.goalDone : t.outOf(progress, goal.count)}
      </p>
      <p>{hint}</p>
      {suggestions.length > 0 && (
        <>
          <h3>{t.storyPage.mostReported(inArea(state, language))}</h3>
          <p>{t.storyPage.tapForPhoto}</p>
          <ul className="tiles">
            {suggestions.map((species) => (
              <li key={species}>
                <button type="button" onClick={() => onSpecies(species)}>
                  <FacetPhoto species={species} rings={22} />
                  {commonName(country, species, language)}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </Sheet>
  );
}
