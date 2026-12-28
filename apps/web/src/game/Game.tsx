import { useCallback, useEffect, useLayoutEffect, useMemo, useState, type ComponentProps } from "react";
import { LEVELS, TITLES, levelShare, needed, type Goal, type Season } from "@umwelt/game-core";
import { ROOT, commonName, isSpecies, lineage, outOf, settle, shortName, speciesTotal, type Language } from "../data/country";
import { useCountry, type Loaded } from "../data/load";
import { prepareDefaultPhotos } from "../data/defaultPhoto";
import { ONLINE } from "../host";
import { HexText } from "../hex/HexShape";
import { cellAt, hexPath } from "../hex/grid";
import { TEXTS, levelText, useLanguage } from "../text";
import { AppContext, useApp } from "../ui/app";
import { RankBar, Trail } from "../ui/RankBar";
import { Branches, Legend } from "../world/Branches";
import { layoutOf } from "../world/layout";
import { World } from "../world/World";
import { AccountSheet } from "./AccountSheet";
import { Avatar } from "./Avatar";
import { FindList } from "./FindList";
import { GroupCard, GroupTeaser } from "./GroupCard";
import { Info } from "./Info";
import { LockedCard } from "./LockedCard";
import { Reveal } from "./Reveal";
import { SpeciesCard } from "./SpeciesCard";
import { SeasonCard, SeasonRow, Seasons } from "./Seasons";
import { GoalCard, LevelGoals, Levels } from "./Levels";
import { loadAccounts, type Account } from "./accounts";
import { useGame, type Celebration, type Game as GameState } from "./useGame";
import "./game.css";

export function Game() {
  const data = useCountry();
  const [stored, setStored] = useState<Account[] | null>(null);
  useEffect(() => void loadAccounts().then(setStored), []);
  const [language, toggleLanguage] = useLanguage();
  if (data === "failed") return <p className="notice">{TEXTS[language].failed}</p>;
  if (!data || !stored) return <p className="notice">{TEXTS[language].loading}</p>;
  return <Play {...data} stored={stored} language={language} onLanguage={toggleLanguage} />;
}

const TABS = ["world", "levels", "finds"] as const;
type Tab = (typeof TABS)[number];
const tabNow = () => TABS.find((tab) => `#${tab}` === location.hash) ?? "world";

type Panel =
  | { kind: "accounts" }
  | { kind: "info" }
  | { kind: "goal"; goal: Goal }
  | { kind: "season"; season: Season }
  | { kind: "species"; species: number }
  | { kind: "locked"; taxon: number }
  /** The info text on an unlocked group. */
  | { kind: "group"; taxon: number }
  /** The finds to celebrate, next one first. */
  | { kind: "reveal"; queue: Celebration[] };

function Play({ country, photos, plan, stored, language, onLanguage }: Loaded & {
  /** The accounts on the device. */
  stored: readonly Account[];
  language: Language;
  onLanguage: () => void;
}) {
  const t = TEXTS[language];
  const game = useGame(country, stored);
  const { viewOf, journey, accounts, species, unlocked, found, celebrations, celebrated } = game;
  const [tab, setTab] = useState<Tab>(tabNow);
  const [wanted, setFocus] = useState(ROOT);
  // Another account or a deleted record can lock the group on the map again. Then the closest one above it shows.
  const focus = useMemo(() => lineage(country, wanted).findLast((taxon) => unlocked.has(taxon)) ?? ROOT, [country, wanted, unlocked]);
  const [panel, setPanel] = useState<Panel | null>(() => (ONLINE && accounts.length === 0 && game.practice.length === 0 ? { kind: "accounts" } : null));
  // The world keeps the old light until the celebration is over, and then spreads the new one.
  const [seen, setSeen] = useState(unlocked);
  const revealing = panel?.kind === "reveal" || celebrations.length > 0;
  useEffect(() => {
    if (!revealing) setSeen(unlocked);
  }, [revealing, unlocked]);

  // A visit to iNaturalist may end while the player reads a card. The celebration waits until that is closed.
  useEffect(() => {
    if (celebrations.length === 0 || (panel && panel.kind !== "accounts")) return;
    setFocus(ROOT);
    setPanel({ kind: "reveal", queue: celebrations });
    celebrated();
  }, [celebrations, panel, celebrated]);

  useEffect(() => {
    const follow = () => setTab(tabNow());
    addEventListener("hashchange", follow);
    return () => removeEventListener("hashchange", follow);
  }, []);

  // The map shows the photos of all finds sooner or later. Those of the open account go first, which is what was asked for last.
  useEffect(() => {
    for (const { records } of accounts) prepareDefaultPhotos(new Set(records?.finds.map(({ taxon }) => taxon)));
    prepareDefaultPhotos(species);
  }, [accounts, species]);

  const app = useMemo(() => ({ country, photos, language, t }), [country, photos, language, t]);
  const whole = viewOf(country.file.country.id);
  const level = LEVELS[journey.level];
  const openGoal = (goal: Goal) => setPanel({ kind: "goal", goal });
  const openSeason = (season: Season) => setPanel({ kind: "season", season });
  const openSpecies = useCallback((species: number) => setPanel({ kind: "species", species }), []);
  const openGroup = useCallback((taxon: number) => setPanel({ kind: "group", taxon }), []);
  const close = useCallback(() => setPanel(null), []);
  const layout = useMemo(() => layoutOf(country, plan), [country, plan]);
  const up = outOf(country, whole, focus);
  /** Zooms into an unlocked group. A species, or a group with a single one, opens a card instead. */
  const open = useCallback((branch: number) => {
    if (!unlocked.has(branch)) return setPanel({ kind: "locked", taxon: branch });
    const taxon = whole.species[branch] === 1 ? whole.best[branch]! : branch;
    // The only species may still be unknown, while its groups are not.
    if (!unlocked.has(taxon)) openGroup(lineage(country, taxon).findLast((step) => unlocked.has(step))!);
    else if (isSpecies(country, taxon)) openSpecies(taxon);
    else setFocus(settle(country, whole, taxon, (inner) => unlocked.has(inner)));
  }, [country, whole, unlocked, openSpecies, openGroup]);

  return (
    <AppContext value={app}>
      <div className="game" data-tab={tab}>
        <header>
          <h1><HexText text="umwelt" rows={17} /></h1>
          <button type="button" lang={language === "en" ? "de" : "en"} aria-label={t.switchLanguage} onClick={onLanguage}>
            {language.toUpperCase()}
          </button>
          <button type="button" aria-label={t.accounts.button(game.login)} aria-busy={game.sync.state === "reading"} onClick={() => setPanel({ kind: "accounts" })}>
            <Avatar account={game.account} />
          </button>
          <button type="button" aria-label={t.info.title} onClick={() => setPanel({ kind: "info" })}>
            <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 1.500 17.400 5.800v8.400L10 18.500l-7.400-4.300V5.800ZM10 9v5M10 5.500v1.800" /></svg>
          </button>
        </header>

        <Self game={game} />

        <main>
          <div className="place">
            <RankBar taxon={focus} view={whole} onOpen={setFocus} />
            <Trail taxon={focus} />
            <div className="here">
              {up !== null && (
                <button type="button" aria-label={t.game.backOut} onClick={() => setFocus(up)}>
                  <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m12.500 4-6 6 6 6" fill="none" stroke="currentColor" strokeWidth="2.800" /></svg>
                </button>
              )}
              <h2>{shortName(commonName(country, focus, language), language)}</h2>
              <p>
                {t.speciesOutOf(focus === ROOT ? species.size : found.get(focus) ?? 0, speciesTotal(whole, focus))}
              </p>
            </div>
          </div>
          <section className="view" aria-label={t.game.tree}>
            <Explorer view={whole} layout={layout} focus={focus} unlocked={seen} found={found} onOpen={open} onOut={() => up !== null && setFocus(up)} />
            <GroupTeaser taxon={focus} view={whole} onOpen={() => openGroup(focus)} />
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
            {tab === "finds" ? <FindList key={focus} game={game} view={whole} focus={focus} onOpen={open} /> : (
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
        </nav>
      </div>

      {panel?.kind === "accounts" && <AccountSheet game={game} onClose={close} />}
      {panel?.kind === "info" && <Info onClose={close} />}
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
      {panel?.kind === "season" && <SeasonCard season={panel.season} game={game} onSpecies={openSpecies} onClose={close} />}
      {panel?.kind === "goal" && <GoalCard goal={panel.goal} game={game} onSpecies={openSpecies} onClose={close} />}
      {panel?.kind === "species" && <SpeciesCard key={panel.species} species={panel.species} game={game} onGroup={openGroup} onClose={close} />}
      {panel?.kind === "group" && unlocked.has(panel.taxon) && (
        <GroupCard key={panel.taxon} taxon={panel.taxon} game={game} onGroup={openGroup} onClose={close} />
      )}
      {panel?.kind === "locked" && <LockedCard taxon={panel.taxon} game={game} onClose={close} />}
    </AppContext>
  );
}

/** The map and its branches. It remembers what the pointer is on, so that hovering renders nothing else. */
function Explorer({ onOpen, ...props }: Omit<ComponentProps<typeof World>, "pointed" | "onPoint">) {
  const [pointed, setPointed] = useState<number | null>(null);
  const open = useCallback((taxon: number) => {
    setPointed(null);
    onOpen(taxon);
  }, [onOpen]);
  const { view, focus, unlocked, found } = props;
  // The level bar changes the group too, and what was lit up is then no branch of it any more.
  useLayoutEffect(() => setPointed(null), [focus]);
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
  const { t } = useApp();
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
