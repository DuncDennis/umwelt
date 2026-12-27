import { useEffect, useState } from "react";
import { LEVELS, RANKS, facets, total, type Outcome } from "@umwelt/game-core";
import { commonName, isSpecies, lineage, shortName } from "../data/country";
import { FacetPhoto } from "../hex/FacetPhoto";
import { HexText } from "../hex/HexShape";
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
  const { country, language } = useAtlas();
  const { taxa, ranks } = country.file;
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
    [`${xp.branches / 10} new ${xp.branches === 10 ? "branch" : "branches"}`, xp.branches],
    ["Rarity", xp.rarity],
    ["Seen again", xp.repeat],
    [outcome.goals.length === 1 ? "Story goal" : "Story goals", xp.goals],
    [outcome.chapters.length === 1 ? "Chapter done" : "Chapters done", xp.chapters],
  ];

  return (
    <Sheet label={`New find: ${name}`} className={`reveal ${done ? "done" : ""}`} onClose={onClose}>
      <div className="portrait" onClick={() => setStep(path.length)}><FacetPhoto species={picture} rings={sharpness} /></div>
      <ol className="branch">
        {path.map((above, i) => (
          <li key={above} className={i < step ? "lit" : undefined}>
            <small>{ranks[taxa.rank[above]!]}</small>
            <span>{i < step ? shortName(commonName(country, above, language)) : "…"}</span>
            {i < step && opened.has(taxa.id[above]!) && <b>new</b>}
          </li>
        ))}
      </ol>
      {done && (
        <div className="result">
          <h2>{name}</h2>
          {isSpecies(country, taxon)
            ? <Rarity species={taxon} area={find.area} viewOf={viewOf} />
            : <p>Identified to {RANKS[taxa.rank[taxon]!]}. A more exact name lights up the rest of the branch.</p>}
          {find.status === "counts" ? (
            <dl>
              {earned.filter(([, value]) => value > 0).map(([label, value]) => (
                <div key={label}><dt>{label}</dt><dd>+{value}</dd></div>
              ))}
              <div className="sum"><dt>XP</dt><dd>+{total(outcome)}</dd></div>
            </dl>
          ) : (
            <p>{find.status === "waiting" ? "XP follows once the iNaturalist community confirms it." : "From before your journey, so it lights the tree without XP."}</p>
          )}
          {outcome.goals.length > 0 && (
            <ul className="goals-done">
              {outcome.goals.map((goal) => <li key={goal.id}>{goal.title}</li>)}
            </ul>
          )}
          {up && (
            <div className="level-up">
              <HexText text={LEVELS[outcome.level.after]!.title} />
              <p>
                Level {outcome.level.after}, {LEVELS[outcome.level.after]!.gloss}. Your eye grew from{" "}
                {facets(LEVELS[outcome.level.before]!.rings)} to {facets(rings)} facets, so you see every species more sharply.
              </p>
            </div>
          )}
          <button type="button" className="primary" onClick={onClose}>{more > 0 ? `Next find, ${more} more` : "Back to the eye"}</button>
        </div>
      )}
    </Sheet>
  );
}
