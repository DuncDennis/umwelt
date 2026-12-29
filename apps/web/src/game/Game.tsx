import { useCallback, useDeferredValue, useEffect, useLayoutEffect, useMemo, useState, type ComponentProps, type ReactNode } from "react";
import { ROOT, commonName, lineage, outOf, presentChildren, settle, shortName, speciesTotal, type Language } from "../data/country";
import { useCountry, type Loaded } from "../data/load";
import { prepareDefaultPhotos } from "../data/defaultPhoto";
import { ONLINE } from "../host";
import { HexText } from "../hex/HexShape";
import { TEXTS, useLanguage } from "../text";
import { AppContext, useApp } from "../ui/app";
import { RankBar, Trail } from "../ui/RankBar";
import { Branches, Legend } from "../world/Branches";
import { layoutOf } from "../world/layout";
import { coloursOf, inkOf } from "../world/light";
import { World } from "../world/World";
import { BETA } from "../version";
import { AccountSheet } from "./AccountSheet";
import { AddFinds } from "./AddFinds";
import { Avatar } from "./Avatar";
import { FindList } from "./FindList";
import { GroupCard, GroupTeaser } from "./GroupCard";
import { Info } from "./Info";
import { InstallSheet } from "./InstallSheet";
import { Legal } from "./Legal";
import { LifeCard } from "./LifeCard";
import { LockedCard } from "./LockedCard";
import { Reveal } from "./Reveal";
import { SpeciesCard } from "./SpeciesCard";
import { loadAccounts, sameLogin, type Account } from "./accounts";
import type { NewFind, Order } from "./finds";
import { installBrowser, stepsSeen, wantsSteps } from "./install";
import { useGame } from "./useGame";
import { useLab, useSample, type Look } from "../lab/useLab";
import { BACKDROPS, PALETTES } from "../lab/looks";
import "./game.css";
import "../lab/lab.css";

export function Game() {
  const data = useCountry();
  const [stored, setStored] = useState<Account[] | null>(null);
  useEffect(() => void loadAccounts().then(setStored), []);
  const [language, toggleLanguage] = useLanguage();
  if (data === "failed") return <p className="notice">{TEXTS[language].failed}</p>;
  if (!data || !stored) return <p className="notice">{TEXTS[language].loading}</p>;
  return <Trial {...data} stored={stored} language={language} onLanguage={toggleLanguage} />;
}

/** Lets the map be compared in different designs. */
function Trial({ plan, ...props }: Omit<ComponentProps<typeof Play>, "look" | "chooser">) {
  const { look, chosen, chooser } = useLab(plan);
  return <Play {...props} plan={chosen} look={look} chooser={chooser} />;
}

/** The last one is only for the practice world. */
const TABS = ["world", "finds", "add"] as const;
type Tab = (typeof TABS)[number];
const tabNow = () => TABS.find((tab) => `#${tab}` === location.hash) ?? "world";
/** From this width on, the finds stand beside the map. The same number is in game.css. */
const isWide = () => matchMedia("(min-width: 900px)").matches;

type Panel =
  | { kind: "accounts" }
  | { kind: "info" }
  /** How to put the app on the home screen. */
  | { kind: "install" }
  | { kind: "legal" }
  /** `from` is the page of new finds that led to the card. */
  | { kind: "species"; species: number; from?: RevealPanel | undefined }
  | { kind: "locked"; taxon: number }
  /** The info text on an unlocked group, or on all life. */
  | { kind: "group"; taxon: number; from?: RevealPanel | undefined }
  | RevealPanel;

interface RevealPanel {
  kind: "reveal";
  news: NewFind[];
}

const fromOf = (panel: Panel | null) => (panel?.kind === "species" || panel?.kind === "group" ? panel.from : undefined);

function Play({ country, photos, plan, stored, language, onLanguage, look, chooser }: Loaded & {
  look: Look;
  chooser: ReactNode;
  /** The accounts on the device. */
  stored: readonly Account[];
  language: Language;
  onLanguage: () => void;
}) {
  const t = TEXTS[language];
  const game = useSample(country, useGame(country, stored), look.finds);
  const { viewOf, accounts, species, unlocked, found, celebrations, celebrated } = game;
  const [asked, setTab] = useState<Tab>(tabNow);
  const practising = !game.login;
  // The picture in the header is that of the open account, so it does not pulse while another one is synchronised.
  const { sync } = game;
  const reading = sync.state === "reading" && !accounts.some(({ login }) => login !== game.login && sameLogin(login, sync.login));
  const tab = asked === "add" && !practising ? "world" : asked;
  const [wanted, setFocus] = useState(ROOT);
  // Another account or a deleted record can lock the group on the map again. Then the closest one above it shows.
  const focus = useMemo(() => lineage(country, wanted).findLast((taxon) => unlocked.has(taxon)) ?? ROOT, [country, wanted, unlocked]);
  // Without any finds, the question for a username comes first.
  const welcome = (): Panel | null => (ONLINE && look.finds === "own" && accounts.length === 0 && game.practice.length === 0 ? { kind: "accounts" } : null);
  // On a phone the steps for installing come before it, because on an iPhone the app does not see what the browser stored.
  const [panel, setPanel] = useState<Panel | null>(() => (ONLINE && wantsSteps() ? { kind: "install" } : welcome()));
  // The world keeps the old light until the celebration is over, and then spreads the new one.
  const [seen, setSeen] = useState(unlocked);
  const revealing = panel?.kind === "reveal" || fromOf(panel) !== undefined || celebrations.length > 0;
  useEffect(() => {
    if (!revealing) setSeen(unlocked);
  }, [revealing, unlocked]);

  // A visit to iNaturalist may end while the player reads a card. The celebration waits until that is closed.
  useEffect(() => {
    if (celebrations.length === 0 || (panel && panel.kind !== "accounts")) return;
    setFocus(ROOT);
    setPanel({ kind: "reveal", news: celebrations });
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

  const whole = viewOf(country.file.country.id);
  const layout = useMemo(() => layoutOf(country, plan), [country, plan]);
  const land = useMemo(() => {
    const colours = coloursOf(country, whole, layout, look.palette === "today" ? null : PALETTES[look.palette]);
    return { colours, inkOf: (species: number) => inkOf(colours, species), backdrop: BACKDROPS[look.backdrop] };
  }, [country, whole, layout, look.palette, look.backdrop]);
  const app = useMemo(() => ({ country, photos, language, t, ...land }), [country, photos, language, t, land]);
  const openSpecies = useCallback((species: number) => setPanel({ kind: "species", species }), []);
  const openGroup = useCallback((taxon: number) => setPanel((panel) => ({ kind: "group", taxon, from: fromOf(panel) })), []);
  const close = useCallback(() => setPanel(null), []);
  /** On a phone the map is a page of its own. */
  const toWorld = () => {
    if (tab !== "world" && !isWide()) location.hash = "#world";
  };
  /** The end of the celebration. The new light spreads on the map. */
  const endReveal = () => {
    setPanel(null);
    toWorld();
  };
  /** The new finds stay open below a card that was opened from them. */
  const finds = panel?.kind === "reveal" ? panel : fromOf(panel);
  const returns = finds && finds.news.length > 1;
  /** Closes a card. With several new finds, one that was opened from there leads back to them. */
  const leaveCard = () => {
    const from = fromOf(panel);
    if (!from) close();
    else if (returns) setPanel(from);
    else endReveal();
  };
  /** What a card asked to light up on the map. It is a new object each time, so that asking again lights it up again. */
  const [sought, setSought] = useState<{ taxon: number } | null>(null);
  /** Leads from a card to the map. A group fills it. One hexagon cannot, so a species lights up in the closest group with others. */
  const showOnMap = (taxon: number) => {
    const alone = whole.species[taxon] === 1;
    setFocus(alone ? outOf(country, whole, taxon) ?? ROOT : settle(country, whole, taxon, (inner) => unlocked.has(inner)));
    setSought(alone ? { taxon } : null);
    // The card closes to show the map, and not the new finds that led to it.
    setPanel((panel) => (fromOf(panel) ? { ...panel!, from: undefined } as Panel : panel));
    toWorld();
    // The finds can be scrolled far down, and the map is at the top.
    scrollTo(0, 0);
  };
  /** The list of finds starts anew in every group, but keeps its order. */
  const [order, setOrder] = useState<Order>("level");
  /** The list of finds can be long. It follows a moment later, so that it does not hold up the start of a zoom. */
  const listed = useDeferredValue(focus);
  /** The group that fills the map after a branch was opened, or null for a branch that shows a card instead. */
  const insideOf = useCallback(
    (branch: number) => (unlocked.has(branch) && whole.species[branch] !== 1 ? settle(country, whole, branch, (inner) => unlocked.has(inner)) : null),
    [country, whole, unlocked],
  );
  const outsideOf = useCallback((group: number) => outOf(country, whole, group), [country, whole]);
  const up = outsideOf(focus);
  /** Zooms into an unlocked group. A species, or a group with a single one, opens a card instead. */
  const open = useCallback((branch: number) => {
    const inside = insideOf(branch);
    if (inside !== null) return setFocus(inside);
    if (!unlocked.has(branch)) return setPanel({ kind: "locked", taxon: branch });
    const taxon = whole.best[branch]!;
    // The only species may still be unknown, while its groups are not.
    if (!unlocked.has(taxon)) openGroup(lineage(country, taxon).findLast((step) => unlocked.has(step))!);
    else openSpecies(taxon);
  }, [country, whole, unlocked, insideOf, openSpecies, openGroup]);

  return (
    <AppContext value={app}>
      <div className="game" data-tab={tab}>
        <header>
          <h1><img src={`${import.meta.env.BASE_URL}favicon.png`} alt="" width="42" height="42" /><HexText text="umwelt" rows={17} />{BETA && <span className="beta">Beta</span>}</h1>
          <button type="button" lang={language === "en" ? "de" : "en"} aria-label={t.switchLanguage} onClick={onLanguage}>
            {language.toUpperCase()}
          </button>
          <button type="button" aria-label={t.accounts.button(game.login)} aria-busy={reading} onClick={() => setPanel({ kind: "accounts" })}>
            <Avatar account={game.account} />
          </button>
          <button type="button" aria-label={t.info.title} onClick={() => setPanel({ kind: "info" })}>
            <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 1.500 17.400 5.800v8.400L10 18.500l-7.400-4.300V5.800ZM10 9v5M10 5.500v1.800" /></svg>
          </button>
        </header>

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
            {chooser}
            <Explorer key={`${look.layout}/${look.palette}/${look.backdrop}/${look.finds}`} view={whole} layout={layout} focus={focus} unlocked={seen} found={found} sought={sought} onOpen={open} onGo={setFocus} insideOf={insideOf} outsideOf={outsideOf} />
            <GroupTeaser taxon={focus} view={whole} onOpen={() => openGroup(focus)} />
            <Legend />
          </section>
          <div className="side">
            {practising && (
              <nav aria-label={t.game.beside}>
                <a href="#finds" aria-current={tab !== "add" ? "page" : undefined}>{t.game.tabs.finds}</a>
                <a href="#add" aria-current={tab === "add" ? "page" : undefined}>{t.game.tabs.add}</a>
              </nav>
            )}
            {tab !== "add" && <FindList key={listed} game={game} view={whole} focus={listed} order={order} onOrder={setOrder} onOpen={open} />}
            {/* It stays while hidden, so that a look at the map does not lose what was picked. */}
            {practising && <AddFinds game={game} hidden={tab !== "add"} />}
          </div>
        </main>

        <nav aria-label={t.game.main}>
          {TABS.filter((name) => name !== "add" || practising).map((name) => (
            <a key={name} href={`#${name}`} aria-current={tab === name ? "page" : undefined}>{t.game.tabs[name]}</a>
          ))}
        </nav>
      </div>

      {panel?.kind === "accounts" && <AccountSheet game={game} onClose={close} />}
      {panel?.kind === "info" && (
        <Info whole={whole} onInstall={() => setPanel({ kind: "install" })} onLegal={() => setPanel({ kind: "legal" })} onClose={close} />
      )}
      {panel?.kind === "install" && (
        <InstallSheet
          browser={installBrowser() ?? "otherAndroid"}
          onClose={() => {
            stepsSeen();
            setPanel(welcome());
          }}
        />
      )}
      {panel?.kind === "legal" && <Legal onClose={close} />}
      {finds && (
        <Reveal
          news={finds.news}
          covered={panel !== finds}
          viewOf={viewOf}
          onSpecies={(species) => setPanel({ kind: "species", species, from: finds })}
          onClose={endReveal}
        />
      )}
      {panel?.kind === "group" && panel.taxon === ROOT && (
        <LifeCard
          game={game}
          onMap={showOnMap}
          onKingdom={(taxon) => (unlocked.has(taxon) ? openGroup(taxon) : setPanel({ kind: "locked", taxon }))}
          onClose={close}
        />
      )}
      {panel?.kind === "species" && (
        <SpeciesCard
          key={panel.species}
          species={panel.species}
          game={game}
          returns={returns}
          onMap={showOnMap}
          onGroup={openGroup}
          onClose={leaveCard}
        />
      )}
      {panel?.kind === "group" && unlocked.has(panel.taxon) && (
        <GroupCard key={panel.taxon} taxon={panel.taxon} game={game} returns={returns} onMap={showOnMap} onGroup={openGroup} onClose={leaveCard} />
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
  const { country } = useApp();
  const { view, focus, unlocked, found } = props;
  // The level bar changes the group too, and what was lit up is then no branch of it any more. The map is ahead of the
  // rest of the page, and may already have lit up a branch of the new group.
  useLayoutEffect(() => setPointed((lit) => (lit !== null && presentChildren(country, view, focus).includes(lit) ? lit : null)), [focus]);
  return (
    <>
      <World {...props} pointed={pointed} onPoint={setPointed} onOpen={open} />
      <Branches key={focus} view={view} focus={focus} unlocked={unlocked} found={found} onPoint={setPointed} onOpen={open} />
    </>
  );
}
