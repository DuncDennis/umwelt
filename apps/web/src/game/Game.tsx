import { useCallback, useEffect, useMemo, useState, type ComponentProps } from "react";
import { LEVELS, TITLES, levelShare, needed, type Goal, type Season } from "@umwelt/game-core";
import { ROOT, commonName, isSpecies, lineage, onlySpecies, settle, shortName, speciesTotal, type Country, type Language } from "../data/country";
import { useCountry, type Loaded } from "../data/load";
import { prepareDefaultPhotos } from "../data/defaultPhoto";
import { ONLINE } from "../host";
import { HexText } from "../hex/HexShape";
import { cellAt, hexPath } from "../hex/grid";
import { outside } from "../map/levels";
import { TEXTS, levelText, useLanguage } from "../text";
import { AtlasContext, useAtlas } from "../ui/atlas";
import { LevelBar } from "../ui/LevelBar";
import { RegionOptions } from "../ui/RegionOptions";
import { Branches, Legend } from "../world/Branches";
import { layoutOf, submerge } from "../world/layout";
import { tintsOf } from "../world/light";
import { World } from "../world/World";
import { AddFind } from "./AddFind";
import { FindList } from "./FindList";
import { GroupCard, GroupTeaser } from "./GroupCard";
import { LockedCard } from "./LockedCard";
import { NearbySwitch, TownChooser, useNearby } from "./Nearby";
import { Reveal } from "./Reveal";
import { SpeciesCard } from "./SpeciesCard";
import { SeasonCard, SeasonRow, Seasons } from "./Seasons";
import { GoalCard, LevelGoals, Levels } from "./Levels";
import { useGame, type Celebration, type Game as GameState } from "./useGame";
import "./game.css";

export function Game() {
  const data = useCountry();
  const [language, toggleLanguage] = useLanguage();
  if (data === "failed") return <p className="notice">{TEXTS[language].failed}</p>;
  if (!data) return <p className="notice">{TEXTS[language].loading}</p>;
  return <Play {...data} language={language} onLanguage={toggleLanguage} />;
}

const TABS = ["world", "levels", "finds"] as const;
type Tab = (typeof TABS)[number];
const tabNow = () => TABS.find((tab) => `#${tab}` === location.hash) ?? "world";

type Panel =
  | { kind: "add" }
  | { kind: "goal"; goal: Goal }
  | { kind: "season"; season: Season }
  | { kind: "species"; species: number }
  | { kind: "locked"; taxon: number }
  /** The info text on an unlocked group. */
  | { kind: "group"; taxon: number }
  /** The finds to celebrate, next one first. */
  | { kind: "reveal"; queue: Celebration[] };

function Play({ country, photos, plan, language, onLanguage }: Loaded & { language: Language; onLanguage: () => void }) {
  const t = TEXTS[language];
  const own = useGame(country);
  // For testing during development. It lasts until the page reloads and touches no finds, XP or saved data.
  const [allOpen, setAllOpen] = useState(false);
  const unlocked = useMemo(() => (allOpen ? withAllGroups(country, own.unlocked) : own.unlocked), [country, own.unlocked, allOpen]);
  const game = { ...own, unlocked };
  const { viewOf, journey, found, celebrations, celebrated } = game;
  const [tab, setTab] = useState<Tab>(tabNow);
  const [wanted, setFocus] = useState(ROOT);
  const [panel, setPanel] = useState<Panel | null>(() => (ONLINE && !game.login && game.finds.length === 0 ? { kind: "add" } : null));
  // The world keeps the old light until the celebration is over, and then spreads the new one.
  const [seen, setSeen] = useState(unlocked);
  const revealing = panel?.kind === "reveal" || celebrations.length > 0;
  useEffect(() => {
    if (!revealing) setSeen(unlocked);
  }, [revealing, unlocked]);

  // A visit to iNaturalist may end while the player reads a card. The celebration waits until that is closed.
  useEffect(() => {
    if (celebrations.length === 0 || (panel && panel.kind !== "add")) return;
    setFocus(ROOT);
    setPanel({ kind: "reveal", queue: celebrations });
    celebrated();
  }, [celebrations, panel, celebrated]);

  useEffect(() => {
    const follow = () => setTab(tabNow());
    addEventListener("hashchange", follow);
    return () => removeEventListener("hashchange", follow);
  }, []);

  // The map shows the photos of all finds sooner or later.
  useEffect(() => prepareDefaultPhotos(journey.species), [journey.species]);

  const atlas = useMemo(() => ({ country, photos, language, t }), [country, photos, language, t]);
  const whole = viewOf(country.file.country.id);
  const nearby = useNearby(country);
  const near = nearby.state.step === "on" ? nearby.state.near : null;
  /** What is on the map: every species, or only those recorded nearby. The player's own finds always stay. */
  const shown = useMemo(
    () => (near ? onlySpecies(country, whole, (species) => near.has(species) || own.unlocked.has(species)) : whole),
    [country, whole, near, own.unlocked],
  );
  // Another username, a deleted record or the filter can take the group off the map. Then the closest one above it shows.
  const focus = useMemo(
    () => lineage(country, wanted).findLast((taxon) => unlocked.has(taxon) && speciesTotal(shown, taxon) > 0) ?? ROOT,
    [country, wanted, unlocked, shown],
  );
  const level = LEVELS[journey.level];
  const openGoal = (goal: Goal) => setPanel({ kind: "goal", goal });
  const openSeason = (season: Season) => setPanel({ kind: "season", season });
  const openSpecies = useCallback((species: number) => setPanel({ kind: "species", species }), []);
  const openGroup = useCallback((taxon: number) => setPanel({ kind: "group", taxon }), []);
  const world = useMemo(() => layoutOf(country, plan), [country, plan]);
  const tints = useMemo(() => tintsOf(country, whole, world), [country, whole, world]);
  const layout = useMemo(() => (shown === whole ? world : submerge(world, shown)), [world, whole, shown]);
  const up = outside(country, shown, { taxon: focus, page: 0 })?.taxon;
  /** Zooms into an unlocked group. A species, or a group with a single one, opens a card instead. */
  const open = useCallback((branch: number) => {
    if (!unlocked.has(branch)) return setPanel({ kind: "locked", taxon: branch });
    const taxon = shown.species[branch] === 1 ? shown.best[branch]! : branch;
    // The only species may still be unknown, while its groups are not.
    if (!unlocked.has(taxon)) openGroup(lineage(country, taxon).findLast((step) => unlocked.has(step))!);
    else if (isSpecies(country, taxon)) openSpecies(taxon);
    else setFocus(settle(country, shown, taxon, (inner) => unlocked.has(inner)));
  }, [country, shown, unlocked, openSpecies, openGroup]);

  return (
    <AtlasContext value={atlas}>
      <div className="game" data-tab={tab}>
        <header>
          <h1><HexText text="umwelt" rows={17} /></h1>
          <label>
            <span className="hidden">{t.game.yourRegion}</span>
            <select id="region" value={game.area} onChange={(event) => game.setArea(event.target.value)}>
              <RegionOptions />
            </select>
          </label>
          <button type="button" lang={language === "en" ? "de" : "en"} aria-label={t.switchLanguage} onClick={onLanguage}>
            {language.toUpperCase()}
          </button>
        </header>

        <Self game={game} />

        <main>
          <section className="view" aria-label={t.game.tree}>
            {import.meta.env.DEV && (
              <button type="button" className="test-only" aria-pressed={allOpen} onClick={() => setAllOpen(!allOpen)}>
                {allOpen ? t.game.testOff : t.game.testOn}
              </button>
            )}
            <LevelBar taxon={focus} view={shown} onOpen={setFocus} />
            <div className="here">
              {up !== undefined && (
                <button type="button" aria-label={t.game.backOut} onClick={() => setFocus(up)}>
                  <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m12.500 4-6 6 6 6" fill="none" stroke="currentColor" strokeWidth="2.800" /></svg>
                </button>
              )}
              <h2>{shortName(commonName(country, focus, language), language)}</h2>
              <p>
                {t.speciesOutOf(focus === ROOT ? journey.species.size : found.get(focus) ?? 0, speciesTotal(shown, focus))}
              </p>
            </div>
            <GroupTeaser taxon={focus} view={whole} onOpen={() => openGroup(focus)} />
            <NearbySwitch nearby={nearby} />
            <Explorer view={shown} layout={layout} tints={tints} focus={focus} unlocked={seen} found={found} onOpen={open} />
            <Legend focus={focus} />
            {level && (
              <div className="next">
                <p><a href="#levels">{t.game.next(journey.level + 1, levelText(t, level).title)}</a></p>
                <LevelGoals level={level} game={game} onGoal={openGoal} />
              </div>
            )}
            <div className="next">
              <p><a href="#levels">{t.seasons.label}</a></p>
              <ul><SeasonRow game={game} onOpen={openSeason} /></ul>
            </div>
          </section>
          <div className="side">
            {tab === "finds" ? <FindList game={game} onSpecies={openSpecies} /> : (
              <>
                <Seasons game={game} onSeason={openSeason} />
                <Levels game={game} onGoal={openGoal} />
              </>
            )}
          </div>
        </main>

        <nav aria-label={t.game.main}>
          {TABS.map((name) => (
            <a key={name} href={`#${name}`} aria-current={tab === name ? "page" : undefined}>{t.game.tabs[name]}</a>
          ))}
          <button type="button" className="primary" onClick={() => setPanel({ kind: "add" })}>{t.game.addFind}</button>
        </nav>
      </div>

      <TownChooser nearby={nearby} />
      {panel?.kind === "add" && <AddFind game={game} onClose={() => setPanel(null)} />}
      {panel?.kind === "reveal" && (
        <Reveal
          key={panel.queue.length}
          find={panel.queue[0]!.find}
          outcome={panel.queue[0]!.outcome}
          viewOf={viewOf}
          more={panel.queue.length - 1}
          onClose={() => {
            if (panel.queue.length > 1) return setPanel({ kind: "reveal", queue: panel.queue.slice(1) });
            setPanel(null);
            if (tab !== "world") location.hash = "#world";
          }}
        />
      )}
      {panel?.kind === "season" && <SeasonCard season={panel.season} game={game} onSpecies={openSpecies} onClose={() => setPanel(null)} />}
      {panel?.kind === "goal" && <GoalCard goal={panel.goal} game={own} onSpecies={openSpecies} onClose={() => setPanel(null)} />}
      {panel?.kind === "species" && <SpeciesCard key={panel.species} species={panel.species} game={game} onGroup={openGroup} onClose={() => setPanel(null)} />}
      {panel?.kind === "group" && unlocked.has(panel.taxon) && (
        <GroupCard key={panel.taxon} taxon={panel.taxon} game={game} onGroup={openGroup} onClose={() => setPanel(null)} />
      )}
      {panel?.kind === "locked" && <LockedCard taxon={panel.taxon} game={game} onClose={() => setPanel(null)} />}
    </AtlasContext>
  );
}

/** The unlocked taxa and every group. Species stay as they are. */
function withAllGroups(country: Country, unlocked: ReadonlySet<number>): Set<number> {
  const all = new Set(unlocked);
  for (const taxon of country.positionOf.values()) if (!isSpecies(country, taxon)) all.add(taxon);
  return all;
}

/** The map and its branches. It remembers what the pointer is on, so that hovering renders nothing else. */
function Explorer({ onOpen, ...props }: Omit<ComponentProps<typeof World>, "pointed" | "onPoint">) {
  const [pointed, setPointed] = useState<number | null>(null);
  const open = useCallback((taxon: number) => {
    setPointed(null);
    onOpen(taxon);
  }, [onOpen]);
  const { view, focus, unlocked, found } = props;
  return (
    <>
      <World {...props} pointed={pointed} onPoint={setPointed} onOpen={open} />
      <Branches key={focus} view={view} focus={focus} unlocked={unlocked} found={found} onPoint={setPointed} onOpen={open} />
    </>
  );
}

const CELLS = 18;

/** The player: title and the way to the next level, as a row of facets. */
function Self({ game: { journey: { level, xp, progress } } }: { game: GameState }) {
  const { t } = useAtlas();
  const title = TITLES[level]!;
  const next = LEVELS[level];
  const share = next ? levelShare(next, progress) : 1;
  const done = next ? next.goals.filter(({ id, count }) => progress.get(id)! >= count).length : 0;
  return (
    <section className="self" aria-label={t.game.you}>
      <HexText key={title} text={title} />
      <p>{t.game.level(level)}</p>
      <svg viewBox={`-1 -1.05 ${((CELLS + 0.5) * Math.sqrt(3) + 0.2).toFixed(2)} 3.6`} aria-hidden="true">
        {[0, 1].map((row) =>
          Array.from({ length: CELLS }, (_, i) => (
            <path key={`${row}/${i}`} d={hexPath([cellAt(i, row)], 0.86)} className={i * 2 + row < Math.floor(share * CELLS * 2) ? "on" : undefined} />
          )))}
      </svg>
      <p>{next ? t.game.goalsOf(done, needed(next)) : t.game.allLevels}<br /><small>{t.game.xp(xp)}</small></p>
    </section>
  );
}
