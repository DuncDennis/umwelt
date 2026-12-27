import { SEASONS, editionOf, lastDay, matches, type Season } from "@umwelt/game-core";
import { commonName } from "../data/country";
import { FacetPhoto } from "../hex/FacetPhoto";
import { inArea, seasonText } from "../text";
import { useAtlas } from "../ui/atlas";
import { GoalPips, GoalRow, suggestionsFor } from "./Story";
import { Sheet } from "./Sheet";
import { today, type Game } from "./useGame";

/** The season that is open today. There is one for every day of the year. */
function openSeason(): { season: Season; edition: number } {
  const day = today();
  const season = SEASONS.find((one) => editionOf(one, day) !== null)!;
  return { season, edition: editionOf(season, day)! };
}

const reached = (game: Game, season: Season, edition: number) => game.journey.seasons.get(season.id)?.get(edition) ?? new Set<number>();

/** The first years of all editions that the player completed, oldest first. */
const won = (game: Game, season: Season) =>
  [...(game.journey.seasons.get(season.id) ?? [])].filter(([, taxa]) => taxa.size >= season.count).map(([edition]) => edition).sort((a, b) => a - b);

/** The challenge of this season as one row. */
export function SeasonRow({ game, onOpen }: { game: Game; onOpen: (season: Season) => void }) {
  const { t } = useAtlas();
  const { season, edition } = openSeason();
  return <GoalRow goal={season} title={seasonText(t, season).title} progress={reached(game, season, edition).size} onOpen={() => onOpen(season)} />;
}

/** This season's challenge, and what became of the others in earlier years. */
export function Seasons({ game, onSeason }: { game: Game; onSeason: (season: Season) => void }) {
  const { t } = useAtlas();
  const { season: open, edition } = openSeason();
  return (
    <section className="seasons" aria-label={t.seasons.label}>
      <h2>{t.seasons.label}</h2>
      <p>{t.seasons.until(lastDay(open, edition))}</p>
      <ul><SeasonRow game={game} onOpen={onSeason} /></ul>
      <details>
        <summary>{t.seasons.all}</summary>
        <ul>
          {SEASONS.map((season) => {
            const years = won(game, season);
            return (
              <li key={season.id}>
                <button type="button" className="goal" onClick={() => onSeason(season)}>
                  <span>{seasonText(t, season).title}<br /><small>{t.seasons.window(season.from, season.to)}</small></span>
                  <small>{years.length === 0 ? "" : t.seasons.won(years.length)}</small>
                </button>
              </li>
            );
          })}
        </ul>
      </details>
    </section>
  );
}

export function SeasonCard({ season, game, onSpecies, onClose }: {
  season: Season;
  game: Game;
  onSpecies: (species: number) => void;
  onClose: () => void;
}) {
  const { country, language, t } = useAtlas();
  const { title, hint } = seasonText(t, season);
  const open = openSeason();
  const isOpen = open.season === season;
  const taxa = reached(game, season, open.edition);
  const years = won(game, season);
  const state = country.areas.find(({ id }) => id === game.area)!;
  const suggestions = isOpen && taxa.size < season.count
    ? suggestionsFor(game, country, (find) => {
      const taxon = matches(season, find);
      return taxon === null || taxa.has(taxon) ? null : taxon;
    })
    : [];
  return (
    <Sheet label={title} onClose={onClose}>
      <h2>{title}</h2>
      <p>{isOpen ? t.seasons.until(lastDay(season, open.edition)) : t.seasons.window(season.from, season.to)}</p>
      {isOpen && (
        <p className="goal-state">
          <GoalPips goal={season} progress={Math.min(taxa.size, season.count)} />{" "}
          {taxa.size >= season.count ? t.storyPage.goalDone : t.outOf(taxa.size, season.count)}
        </p>
      )}
      <p>{hint}</p>
      <p>{t.seasons.rule}</p>
      {years.length > 0 && <p>{t.seasons.wonIn(years.map((year) => (season.from <= season.to ? `${year}` : `${year}/${String(year + 1).slice(2)}`)))}</p>}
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
