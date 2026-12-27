import { useCallback, useEffect, useMemo, useState } from "react";
import { LEVELS, STORY, type Goal } from "@umwelt/game-core";
import { ROOT, commonName, isSpecies, settle, shortName, speciesTotal, type Language } from "../data/country";
import { useCountry, type Loaded } from "../data/load";
import { Eye } from "../eye/Eye";
import { Branches, Legend } from "../eye/Branches";
import { layOut } from "../eye/layout";
import { HexText } from "../hex/HexShape";
import { cellAt, hexPath } from "../hex/grid";
import { outside } from "../map/levels";
import { AtlasContext } from "../ui/atlas";
import { LevelBar } from "../ui/LevelBar";
import { AddFind } from "./AddFind";
import { Finds } from "./Finds";
import { LockedCard } from "./LockedCard";
import { Reveal } from "./Reveal";
import { SpeciesCard } from "./SpeciesCard";
import { GoalCard, GoalRow, Story } from "./Story";
import { useGame, type Game as GameState } from "./useGame";
import "./game.css";

export function Game() {
  const data = useCountry();
  if (data === "failed") return <p className="notice">The species data did not load. Check your connection and reload the page.</p>;
  if (!data) return <p className="notice">Opening the eye…</p>;
  return <Play {...data} />;
}

const TABS = ["eye", "story", "finds"] as const;
type Tab = (typeof TABS)[number];
const TAB_NAMES: Record<Tab, string> = { eye: "Eye", story: "Story", finds: "Finds" };
const tabNow = () => TABS.find((tab) => `#${tab}` === location.hash) ?? "eye";

type Panel =
  | { kind: "add" }
  | { kind: "goal"; goal: Goal }
  | { kind: "species"; species: number }
  | { kind: "locked"; taxon: number }
  /** Positions of the finds to celebrate, next one first. */
  | { kind: "reveal"; queue: number[] };

/** More finds than this at once are added without a show for each. */
const MOST_REVEALS = 5;

function Play({ country, photos }: Loaded) {
  const game = useGame(country);
  const { save, update, viewOf, journey, unlocked, found } = game;
  const [tab, setTab] = useState<Tab>(tabNow);
  const [language, setLanguage] = useState<Language>("en");
  const [focus, setFocus] = useState(ROOT);
  const [panel, setPanel] = useState<Panel | null>(null);
  // The eye keeps the old light until the celebration is over, and then spreads the new one.
  const [seen, setSeen] = useState(unlocked);
  const revealing = panel?.kind === "reveal";
  useEffect(() => {
    if (!revealing) setSeen(unlocked);
  }, [revealing, unlocked]);

  useEffect(() => {
    const follow = () => setTab(tabNow());
    addEventListener("hashchange", follow);
    return () => removeEventListener("hashchange", follow);
  }, []);

  const atlas = useMemo(() => ({ country, photos, language }), [country, photos, language]);
  const whole = viewOf(country.file.country.id);
  const chapter = STORY[journey.chapter];
  const openGoal = (goal: Goal) => setPanel({ kind: "goal", goal });
  const openSpecies = useCallback((species: number) => setPanel({ kind: "species", species }), []);
  const layout = useMemo(() => layOut(country, whole), [country, whole]);
  const up = outside(country, whole, { taxon: focus, page: 0 })?.taxon;
  /** Zooms into an unlocked group. A species, or a group with a single one, opens a card instead. */
  const open = (branch: number) => {
    const taxon = whole.species[branch] === 1 ? whole.best[branch]! : branch;
    if (!unlocked.has(taxon)) setPanel({ kind: "locked", taxon });
    else if (isSpecies(country, taxon)) openSpecies(taxon);
    else setFocus(settle(country, whole, taxon));
  };

  return (
    <AtlasContext value={atlas}>
      <div className="game" data-tab={tab}>
        <header>
          <h1><HexText text="umwelt" rows={17} /></h1>
          <label>
            <span className="hidden">Your state</span>
            <select id="state" value={save.area} onChange={(event) => update({ area: event.target.value })}>
              {country.areas.slice(1).map(({ id, name, local }) => (
                <option key={id} value={id}>{language === "de" ? local : name}</option>
              ))}
            </select>
          </label>
          <button
            type="button"
            aria-label={language === "en" ? "Show German species names" : "Show English species names"}
            onClick={() => setLanguage(language === "en" ? "de" : "en")}
          >
            {language === "en" ? "EN" : "DE"}
          </button>
        </header>

        <Self game={game} />

        <main>
          <section className="view" aria-label="Tree of life">
            <LevelBar taxon={focus} view={whole} onOpen={setFocus} />
            <div className="here">
              {up !== undefined && (
                <button type="button" aria-label="Back out" onClick={() => setFocus(up)}>
                  <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m12.500 4-6 6 6 6" fill="none" stroke="currentColor" strokeWidth="2.800" /></svg>
                </button>
              )}
              <h2>{shortName(commonName(country, focus, language))}</h2>
              <p>
                {(focus === ROOT ? journey.species.size : found.get(focus) ?? 0).toLocaleString("en")} of{" "}
                {speciesTotal(whole, focus).toLocaleString("en")} species
              </p>
            </div>
            <Eye
              view={whole}
              layout={layout}
              focus={focus}
              unlocked={seen}
              found={found}
              rings={LEVELS[journey.level]!.rings}
              onFocus={setFocus}
              onOpen={open}
            />
            <Branches key={focus} view={whole} focus={focus} unlocked={seen} found={found} onOpen={open} />
            <Legend />
            {chapter && (
              <div className="next">
                <p><a href="#story">Chapter {journey.chapter + 1}: {chapter.title}</a></p>
                <ul>{chapter.goals.map((goal) => <GoalRow key={goal.id} goal={goal} game={game} onOpen={openGoal} />)}</ul>
              </div>
            )}
          </section>
          <div className="side">
            {tab === "finds" ? <Finds game={game} onSpecies={openSpecies} /> : <Story game={game} onGoal={openGoal} />}
          </div>
        </main>

        <nav aria-label="Main">
          {TABS.map((name) => (
            <a key={name} href={`#${name}`} aria-current={tab === name ? "page" : undefined}>{TAB_NAMES[name]}</a>
          ))}
          <button type="button" className="primary" onClick={() => setPanel({ kind: "add" })}>Add a find</button>
        </nav>
      </div>

      {panel?.kind === "add" && (
        <AddFind
          game={game}
          onClose={() => setPanel(null)}
          onAdded={(finds, count) => {
            update({ finds });
            setFocus(ROOT);
            const queue = finds.map((_, i) => i).slice(finds.length - count);
            setPanel({ kind: "reveal", queue: queue.slice(-MOST_REVEALS) });
          }}
        />
      )}
      {panel?.kind === "reveal" && journey.outcomes[panel.queue[0]!] && (
        <Reveal
          key={panel.queue[0]}
          find={save.finds[panel.queue[0]!]!}
          outcome={journey.outcomes[panel.queue[0]!]!}
          viewOf={viewOf}
          more={panel.queue.length - 1}
          onClose={() => {
            if (panel.queue.length > 1) return setPanel({ kind: "reveal", queue: panel.queue.slice(1) });
            setPanel(null);
            if (tab !== "eye") location.hash = "#eye";
          }}
        />
      )}
      {panel?.kind === "goal" && <GoalCard goal={panel.goal} game={game} onSpecies={openSpecies} onClose={() => setPanel(null)} />}
      {panel?.kind === "species" && <SpeciesCard key={panel.species} species={panel.species} game={game} onClose={() => setPanel(null)} />}
      {panel?.kind === "locked" && <LockedCard taxon={panel.taxon} game={game} onClose={() => setPanel(null)} />}
    </AtlasContext>
  );
}

const XP_CELLS = 18;

/** The player: level name and the way to the next one, as a row of facets. */
function Self({ game: { journey: { level, xp } } }: { game: GameState }) {
  const { title, gloss, from } = LEVELS[level]!;
  const next = LEVELS[level + 1];
  const share = next ? (xp - from) / (next.from - from) : 1;
  return (
    <section className="self" aria-label="You">
      <HexText key={title} text={title} />
      <p>Level {level}, {gloss}</p>
      <svg viewBox={`-1 -1.05 ${((XP_CELLS + 0.5) * Math.sqrt(3) + 0.2).toFixed(2)} 3.6`} aria-hidden="true">
        {[0, 1].map((row) =>
          Array.from({ length: XP_CELLS }, (_, i) => (
            <path key={`${row}/${i}`} d={hexPath([cellAt(i, row)], 0.86)} className={i * 2 + row < share * XP_CELLS * 2 ? "on" : undefined} />
          )))}
      </svg>
      <p>{next ? `${xp.toLocaleString("en")} of ${next.from.toLocaleString("en")} XP` : `${xp.toLocaleString("en")} XP`}</p>
    </section>
  );
}
