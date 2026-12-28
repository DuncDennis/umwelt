import { LEVELS, TITLES, matches, needed, type Find, type Goal, type Level } from "@umwelt/game-core";
import { commonName, type Country } from "../data/country";
import { DarkHex } from "../hex/DarkHex";
import { cellAt, hexPath } from "../hex/grid";
import { goalText, inArea, levelText } from "../text";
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
        <small>{done ? t.levelsPage.done : t.outOf(progress, goal.count)}</small>
      </button>
    </li>
  );
}

export function LevelGoals({ level, game, onGoal }: { level: Level; game: Game; onGoal: (goal: Goal) => void }) {
  const { t } = useAtlas();
  return (
    <ul>
      {level.goals.map((goal) => (
        <GoalRow key={goal.id} goal={goal} title={goalText(t, goal).title} progress={game.journey.progress.get(goal.id)!} onOpen={() => onGoal(goal)} />
      ))}
    </ul>
  );
}

/** The ten levels. Finished ones fold away with what they taught, and later ones show only their title. */
export function Levels({ game, onGoal }: { game: Game; onGoal: (goal: Goal) => void }) {
  const { t } = useAtlas();
  const { level: done } = game.journey;
  return (
    <section className="path" aria-label={t.levelsPage.label}>
      <ol>
        {LEVELS.map((level, i) => {
          const { title, intro, when, learned } = levelText(t, level);
          return (
            <li key={level.id} className={i < done ? "past" : i === done ? "now" : "ahead"}>
              <span className="number">{i + 1}</span>
              {i > done ? (
                <h3>{i === done + 1 ? title : t.levelsPage.stillDark}</h3>
              ) : (
                <details open={i === done}>
                  <summary><h3>{title}</h3>{i < done && <small>{t.levelsPage.done}</small>}</summary>
                  <p>{i < done ? learned : intro}</p>
                  {i === done && when && <p>{when}</p>}
                  {i === done && <p><b>{t.levelsPage.enough(needed(level), level.goals.length, TITLES[i + 1]!)}</b></p>}
                  <LevelGoals level={level} game={game} onGoal={onGoal} />
                </details>
              )}
            </li>
          );
        })}
      </ol>
      {done >= LEVELS.length && <p>{t.levelsPage.end}</p>}
      <p className="aside">{t.levelsPage.anyFind}</p>
    </section>
  );
}

const SUGGESTIONS = 4;

/**
 * The species that would help with a goal, those most reported in Central Europe first.
 * `adds` says which taxon a find would add to the goal, or null if none.
 */
export function suggestionsFor(
  game: Game,
  country: Country,
  adds: (find: Pick<Find, "path" | "tiers" | "typical">, species: number) => number | null,
): number[] {
  const { viewOf } = game;
  const whole = viewOf(country.file.country.id);
  const candidates: number[] = [];
  for (let species = country.firstSpecies; species < country.size; species++) {
    if (whole.records[species]! > 0) candidates.push(species);
  }
  candidates.sort((a, b) => whole.records[b]! - whole.records[a]!);
  const chosen: number[] = [];
  const taken = new Set<number>();
  for (const species of candidates) {
    const { country: tier } = tiersOf(country, viewOf, species, null);
    // The region of a find is not known beforehand, so its tier is guessed and no species is suggested as typical.
    const taxon = adds({ path: pathOf(country, species), tiers: { country: tier, state: tier }, typical: false }, species);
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
  return (
    <Sheet label={title} onClose={onClose}>
      <h2>{title}</h2>
      <p className="goal-state">
        <GoalPips goal={goal} progress={progress} /> {progress >= goal.count ? t.levelsPage.goalDone : t.outOf(progress, goal.count)}
      </p>
      <p>{hint}</p>
      {suggestions.length > 0 && (
        <>
          <h3>{t.levelsPage.mostReported(inArea(country.file.country, language))}</h3>
          <p>{t.levelsPage.tapForPhoto}</p>
          <ul className="tiles">
            {suggestions.map((species) => (
              <li key={species}>
                <button type="button" onClick={() => onSpecies(species)}>
                  <DarkHex taxon={species} />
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
