import { useEffect, useState } from "react";
import { LEVELS, XP, facets, total, type Outcome } from "@umwelt/game-core";
import { commonName, isSpecies, lineage, shortName } from "../data/country";
import { FacetPhoto } from "../hex/FacetPhoto";
import { HexText } from "../hex/HexShape";
import { goalText, seasonText } from "../text";
import { useAtlas } from "../ui/atlas";
import type { SavedFind, ViewOf } from "./finds";
import { Rarity } from "./Rarity";
import { Sheet } from "./Sheet";

const STEP_MS = 340;

/** The moment of a find: the lineage lights up from kingdom to species while the picture sharpens. */
export function Reveal({ find, outcome, viewOf, more, onClose }: {
  find: SavedFind;
  outcome: Outcome;
  viewOf: ViewOf;
  /** Finds that wait to be shown after this one. */
  more: number;
  onClose: () => void;
}) {
  const { country, language, t } = useAtlas();
  const { taxa } = country.file;
  const taxon = country.positionOf.get(find.taxon)!;
  const path = lineage(country, taxon);
  const opened = new Set(outcome.opened);
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const [step, setStep] = useState(calm ? path.length : 0);
  const done = step >= path.length;
  useEffect(() => {
    if (done) return;
    const timer = setTimeout(() => setStep(step + 1), STEP_MS);
    return () => clearTimeout(timer);
  }, [step, done]);

  const name = commonName(country, taxon, language);
  const { rings } = LEVELS[outcome.level.after]!;
  const sharpness = done ? rings : 1 + Math.floor(((rings - 1) * step * step) / (path.length * path.length));
  const picture = isSpecies(country, taxon) ? taxon : viewOf(country.file.country.id).best[taxon]!;
  const { xp } = outcome;
  const up = outcome.level.after > outcome.level.before;
  const earned: [string, number][] = [
    [t.reveal.branches(xp.branches / XP.branch), xp.branches],
    [t.reveal.rarity, xp.rarity],
    [t.reveal.again, xp.repeat],
    [t.reveal.goals(outcome.goals.length), xp.goals],
    [t.reveal.chapters(outcome.chapters.length), xp.chapters],
    [t.reveal.season, xp.seasons],
  ];

  return (
    <Sheet label={t.reveal.label(name)} className={`reveal ${done ? "done" : ""}`} onClose={onClose}>
      <div className="portrait" onClick={() => setStep(path.length)}><FacetPhoto species={picture} rings={sharpness} /></div>
      <ol className="branch">
        {path.map((above, i) => (
          <li key={above} className={i < step ? "lit" : undefined}>
            <small>{t.ranks[taxa.rank[above]!]}</small>
            <span>{i < step ? shortName(commonName(country, above, language), language) : "…"}</span>
            {i < step && opened.has(taxa.id[above]!) && <b>{t.reveal.new}</b>}
          </li>
        ))}
      </ol>
      {done && (
        <div className="result">
          <h2>{name}</h2>
          {isSpecies(country, taxon)
            ? <Rarity species={taxon} area={find.area} viewOf={viewOf} />
            : <p>{t.reveal.onlyTo(t.ranks[taxa.rank[taxon]!]!)}</p>}
          {find.confirmed ? (
            <dl>
              {earned.filter(([, value]) => value > 0).map(([label, value]) => (
                <div key={label}><dt>{label}</dt><dd>+{value}</dd></div>
              ))}
              <div className="sum"><dt>XP</dt><dd>+{total(outcome)}</dd></div>
            </dl>
          ) : (
            <p>{t.reveal.waiting}</p>
          )}
          {outcome.goals.length + outcome.seasons.length > 0 && (
            <ul className="goals-done">
              {outcome.goals.map((goal) => <li key={goal.id}><span>{t.reveal.goalReached}</span> {goalText(t, goal).title}</li>)}
              {outcome.seasons.map(({ season }) => <li key={season.id}><span>{t.reveal.goalReached}</span> {seasonText(t, season).title}</li>)}
            </ul>
          )}
          {up && (
            <div className="level-up">
              <HexText text={LEVELS[outcome.level.after]!.title} />
              <p>
                {t.game.level(outcome.level.after)}. {t.reveal.grew(facets(LEVELS[outcome.level.before]!.rings), facets(rings))}
              </p>
            </div>
          )}
          <button type="button" className="primary" onClick={onClose}>{more > 0 ? t.reveal.next(more) : t.reveal.back}</button>
        </div>
      )}
    </Sheet>
  );
}
