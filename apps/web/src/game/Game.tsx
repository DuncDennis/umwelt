import { useCallback, useDeferredValue, useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState, type ComponentProps } from "react";
import { ROOT, commonName, lineage, outOf, presentChildren, settle, shortName, speciesTotal, type Language } from "../data/country";
import { ChallengesPage } from "../challenges/Challenges";
import { readLink } from "../challenges/format";
import { useCountry, type Loaded } from "../data/load";
import { prepareDefaultPhotos } from "../data/defaultPhoto";
import { ONLINE } from "../host";
import { prepareMist } from "../hex/mist";
import { RisingLogo } from "../hex/RisingLogo";
import { TagSheet, TagsPage } from "../tags/Tags";
import { isLocked, type Tag } from "../tags/tags";
import { TEXTS, useLanguage } from "../text";
import { AppContext, useApp } from "../ui/app";
import { toggleDark, useDark } from "../ui/dark";
import { InfoIcon } from "../ui/InfoIcon";
import { ModeIcon } from "../ui/ModeIcon";
import { TabIcon } from "../ui/TabIcon";
import { depthOf, glideToTop, jumpTo, jumpToTop } from "../ui/scroll";
import { RankBar, Trail } from "../ui/RankBar";
import { Branches } from "../world/Branches";
import { layoutOf } from "../world/layout";
import { coloursOf, inkOf } from "../world/light";
import { TagLegend } from "../tags/TagMap";
import { World } from "../world/World";
import { BETA } from "../version";
import { AccountSheet } from "./AccountSheet";
import { AddFinds } from "./AddFinds";
import { Avatar } from "./Avatar";
import { FindList, TagLabel } from "./FindList";
import { GroupButton, GroupCard } from "./GroupCard";
import { Info } from "./Info";
import { InstallSheet } from "./InstallSheet";
import { Legal } from "./Legal";
import { LifeCard } from "./LifeCard";
import { LockedCard } from "./LockedCard";
import { NewsCount } from "./News";
import { Reveal } from "./Reveal";
import { SortMenu } from "./SortMenu";
import { SpeciesCard } from "./SpeciesCard";
import { SpeciesPhoto } from "./SpeciesPhoto";
import { Welcome } from "./Welcome";
import { loadAccounts, sameLogin, type Account } from "./accounts";
import type { NewFind, Order } from "./finds";
import { installBrowser, stepsSeen, wantsSteps } from "./install";
import { useGame } from "./useGame";
import "./game.css";

export function Game() {
  const data = useCountry();
  const [stored, setStored] = useState<Account[] | null>(null);
  useEffect(() => void loadAccounts().then(setStored), []);
  const [language, toggleLanguage] = useLanguage();
  if (data === "failed") return <p className="notice">{TEXTS[language].failed}</p>;
  if (!data || !stored) return <div className="notice loading"><RisingLogo /><p>{TEXTS[language].loading}</p></div>;
  return <Play {...data} stored={stored} language={language} onLanguage={toggleLanguage} />;
}

const isLinked = () => readLink(location.hash) !== null;

/** The last one is only for the practice world. */
const TABS = ["world", "finds", "tags", "challenges", "add"] as const;
type Tab = (typeof TABS)[number];
/** A link to a challenge leads to their page, which reads the rest of it. */
const tabNow = () => (isLinked() ? "challenges" : TABS.find((tab) => `#${tab}` === location.hash) ?? "world");
/** From this width on, the finds stand beside the map. The same number is in game.css. */
const isWide = () => matchMedia("(min-width: 900px)").matches;

type Panel =
  /** For a player without any finds. */
  | { kind: "welcome" }
  | { kind: "accounts" }
  | { kind: "info" }
  /** How to put the app on the home screen. */
  | { kind: "install" }
  | { kind: "legal" }
  /** The photo of a species on the whole screen, whether it was found or not. It opens from an icon. */
  | { kind: "photo"; species: number; icon: HTMLElement }
  /** `from` is the page of new finds that led to the card. */
  | { kind: "species"; species: number; from?: RevealPanel | undefined }
  | { kind: "locked"; taxon: number; from?: RevealPanel | undefined }
  /** What a tag means, and its species, in one group if it was opened from the page of tags. */
  | { kind: "tag"; tag: Tag; group?: number | undefined; from?: RevealPanel | undefined }
  /** The info text on an unlocked group, or on all life. */
  | { kind: "group"; taxon: number; from?: RevealPanel | undefined }
  | RevealPanel;

interface RevealPanel {
  kind: "reveal";
  news: NewFind[];
}

/** The page of new finds, if it is open or a card was opened from there. */
const fromOf = (panel: Panel | null) => (panel?.kind === "reveal" ? panel : panel && "from" in panel ? panel.from : undefined);

function Play({ country, photos, plan, tags, stored, language, onLanguage }: Loaded & {
  /** The accounts on the device. */
  stored: readonly Account[];
  language: Language;
  onLanguage: () => void;
}) {
  const t = TEXTS[language];
  const dark = useDark();
  const game = useGame(country, tags, stored);
  const { viewOf, accounts, species, unlocked, found, news, arrived, announced } = game;
  const [asked, setTab] = useState<Tab>(tabNow);
  const practising = !game.login;
  const everySpecies = practising && game.allUnlocked;
  // The picture in the header is that of the open account, so it does not pulse while another one is synchronised.
  const { sync } = game;
  const reading = sync.state === "reading" && !accounts.some(({ login }) => login !== game.login && sameLogin(login, sync.login));
  const tab = asked === "add" && !practising ? "world" : asked;
  const [wanted, setFocus] = useState(ROOT);
  // Another account or a deleted record can lock the group on the map again. Then the closest one above it shows.
  const focus = useMemo(() => lineage(country, wanted).findLast((taxon) => unlocked.has(taxon)) ?? ROOT, [country, wanted, unlocked]);
  // Without any finds, the question for a username comes first.
  const welcome = (): Panel | null => (ONLINE && accounts.length === 0 && game.practice.length === 0 && !game.allUnlocked ? { kind: "welcome" } : null);
  // On a phone the steps for installing come before it, because on an iPhone the app does not see what the browser stored.
  // Whoever follows a link to a challenge sees that first.
  const [panel, setPanel] = useState<Panel | null>(() => (isLinked() ? null : ONLINE && wantsSteps() ? { kind: "install" } : welcome()));
  // The world keeps the old light until the celebration is over, and then spreads the new one.
  const [seen, setSeen] = useState(unlocked);
  const finds = fromOf(panel);
  const revealing = finds !== undefined || arrived;
  useEffect(() => {
    if (!revealing) setSeen(unlocked);
  }, [revealing, unlocked]);

  // A visit to iNaturalist may end while the player reads a card. The celebration waits until that is closed.
  const [onChallenge, setOnChallenge] = useState(false);
  useEffect(() => {
    if (!arrived || onChallenge || (panel && panel.kind !== "accounts")) return;
    setPanel({ kind: "reveal", news });
    announced();
  }, [arrived, news, panel, onChallenge, announced]);
  /** Opens the new finds again that the player has not looked at. */
  const openNews = useCallback(() => setPanel({ kind: "reveal", news }), [news]);

  useEffect(() => void prepareMist(), []);

  // The map shows the photos of all finds sooner or later. Those of the open account go first, which is what was asked for last.
  useEffect(() => {
    for (const { records } of accounts) prepareDefaultPhotos(new Set(records?.finds.map(({ taxon }) => taxon)));
    // With every species unlocked that would be hundreds of requests. The photos then come as they are looked at.
    if (!everySpecies) prepareDefaultPhotos(species);
  }, [accounts, species, everySpecies]);

  const whole = viewOf(country.file.country.id);
  const layout = useMemo(() => layoutOf(country, plan), [country, plan]);
  const land = useMemo(() => {
    const colours = coloursOf(country, whole, layout);
    return { colours, inkOf: (species: number) => inkOf(colours, species) };
  }, [country, whole, layout]);
  const app = useMemo(() => ({ country, photos, tags, language, t, dark, ...land }), [country, photos, tags, language, t, dark, land]);
  const openSpecies = useCallback((species: number) => setPanel({ kind: "species", species }), []);
  /** The tag whose species are lit up on the map. */
  const [chosen, setTag] = useState<Tag | null>(null);
  // Another account may have no find with it.
  const tag = chosen && !isLocked(tags, chosen, unlocked) ? chosen : null;
  const openTag = useCallback((tag: Tag, group?: number) => setPanel((panel) => ({ kind: "tag", tag, group, from: fromOf(panel) })), []);
  /** The card of a species, or the clues about one that was not found yet. */
  const openAny = useCallback((one: number) => setPanel((panel) => (
    unlocked.has(one) ? { kind: "species", species: one, from: fromOf(panel) } : { kind: "locked", taxon: one, from: fromOf(panel) }
  )), [unlocked]);
  const openGroup = useCallback((taxon: number) => setPanel((panel) => ({ kind: "group", taxon, from: fromOf(panel) })), []);
  const close = useCallback(() => setPanel(null), []);
  /** On a phone the map is a page of its own, and the challenges put another map in its place. */
  const toWorld = () => {
    if (tab !== "world" && (tab === "challenges" || !isWide())) location.hash = "#world";
  };
  /** The new finds stay open below a card that was opened from them, and closing it leads back to them. */
  const returns = finds !== undefined;
  const leaveCard = () => setPanel(finds ?? null);
  /** What a card asked to light up on the map. It is a new object each time, so that asking again lights it up again. */
  const [sought, setSought] = useState<{ taxon: number } | null>(null);
  /** Leads from a card to the map. A group fills it. One hexagon cannot, so a species lights up in the closest group with others. */
  const showOnMap = (taxon: number) => {
    const alone = whole.species[taxon] === 1;
    setFocus(alone ? outOf(country, whole, taxon) ?? ROOT : settle(country, whole, taxon, (inner) => unlocked.has(inner)));
    setSought(alone ? { taxon } : null);
    // The card closes to show the map, and not the new finds that led to it.
    setPanel((panel) => (panel && "from" in panel ? { ...panel, from: undefined } : panel));
    toWorld();
    // The finds can be scrolled far down, and the map is at the top.
    scrollTo(0, 0);
  };
  /** The logo leads back to what the app starts with: the map of all life. */
  const toStart = () => {
    setFocus(ROOT);
    setSought(null);
    scrollTo(0, 0);
  };
  /** The list of finds starts anew in every group, but keeps its order. */
  const [order, setOrder] = useState<Order>("level");
  /** The list of finds can be long. It follows a moment later, so that it does not hold up the start of a zoom. */
  const listed = useDeferredValue(focus);
  const listedTag = useDeferredValue(tag);
  /** What stands beside the map on a wide screen, and is a page of its own on a phone. In another group or with another tag it starts at the top again. */
  const side = useRef<HTMLDivElement>(null);
  /** Where the page of challenges puts its map, which takes the place of the map of species. */
  const [chart, setChart] = useState<HTMLElement | null>(null);
  const beside = tab === "world" ? "finds" : tab;
  useLayoutEffect(() => void (side.current!.scrollTop = 0), [listed, listedTag]);
  /** How far down each page was when the player left it. It counts until the page shows something else. */
  const depths = useRef(new Map<Tab, number[]>());
  useLayoutEffect(() => void depths.current.delete("finds"), [listed, listedTag, game.login]);
  useLayoutEffect(() => void depths.current.delete("tags"), [listed, game.login]);
  // The page is still the old one here. Once the new one is in its place, nothing tells any more how far down it was.
  const follow = useEffectEvent(() => {
    const depth = depthOf(side.current!);
    if (depth) depths.current.set(beside, depth);
    // A link shows its own part of the page.
    if (isLinked()) depths.current.delete("challenges");
    setTab(tabNow());
  });
  useEffect(() => {
    const turn = () => follow();
    addEventListener("hashchange", turn);
    return () => removeEventListener("hashchange", turn);
  }, []);
  // The map of the challenges comes a moment after their page, and moves everything below it.
  useLayoutEffect(() => {
    const depth = depthOf(side.current!) && depths.current.get(beside);
    if (depth) jumpTo(side.current!, depth);
    else jumpToTop(side.current!);
  }, [tab, chart]);
  /** The group that fills the map after a branch was opened, or null for a branch that shows a card instead. */
  const insideOf = useCallback(
    (branch: number) => (unlocked.has(branch) && whole.species[branch] !== 1 ? settle(country, whole, branch, (inner) => unlocked.has(inner)) : null),
    [country, whole, unlocked],
  );
  const outsideOf = useCallback((group: number) => outOf(country, whole, group), [country, whole]);
  const up = outsideOf(focus);
  const foundHere = focus === ROOT ? species.size : found.get(focus) ?? 0;
  /** Pressing the button of the page that is open: the map goes out one level, and any other page back to its top. */
  const again = () => {
    if (tab !== "world") glideToTop(side.current!);
    else if (up !== null) setFocus(up);
  };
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
          <h1>
            <a href="#world" aria-label={t.game.home} onClick={toStart}>
              <img src={`${import.meta.env.BASE_URL}favicon.png`} alt="" width="42" height="42" />
              <span>umwelt{BETA && <small>Beta</small>}</span>
            </a>
          </h1>
          <button type="button" lang={language === "en" ? "de" : "en"} aria-label={t.switchLanguage} onClick={onLanguage}>
            {language.toUpperCase()}
          </button>
          <button type="button" aria-label={t.switchMode(dark)} onClick={toggleDark}>
            <ModeIcon dark={dark} />
          </button>
          <button type="button" aria-label={t.accounts.button(game.login)} aria-busy={reading} onClick={() => setPanel({ kind: "accounts" })}>
            <Avatar account={game.account} />
          </button>
          <button type="button" aria-label={t.info.title} onClick={() => setPanel({ kind: "info" })}>
            <InfoIcon />
          </button>
        </header>

        <main>
          <div className="place">
            <RankBar taxon={focus} view={whole} onOpen={setFocus} />
            <Trail taxon={focus} />
            {tag && tab === "finds" && <TagLabel {...{ game, focus, tag }} onClear={() => setTag(null)} />}
            <div className="here">
              {up !== null && (
                <button type="button" className="back" aria-label={t.game.backOut} onClick={() => setFocus(up)}>
                  <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m12.500 4-6 6 6 6" fill="none" stroke="currentColor" strokeWidth="2.800" /></svg>
                </button>
              )}
              <div className="heading">
                <div className="name">
                  <h2>{shortName(commonName(country, focus, language), language)}</h2>
                  <GroupButton taxon={focus} onOpen={() => openGroup(focus)} />
                  <p>{t.speciesOutOf(foundHere, speciesTotal(whole, focus))}</p>
                </div>
                {tab === "finds" && foundHere > 0 && <SortMenu order={order} onOrder={setOrder} />}
              </div>
            </div>
          </div>
          <section className="view" aria-label={t.game.tree}>
            <Explorer view={whole} layout={layout} focus={focus} unlocked={seen} found={found} sought={sought} onOpen={open} onGo={setFocus} insideOf={insideOf} outsideOf={outsideOf} tag={tag} onTag={setTag} />
          </section>
          {tab === "challenges" && <section ref={setChart} className="chart" aria-label={t.challenges.map} />}
          <div ref={side} className="side">
            <nav aria-label={t.game.beside}>
              {(["finds", "tags", "challenges", "add"] as const).filter((name) => name !== "add" || practising).map((name) => {
                // Beside the map, the finds show until something else is asked for.
                const current = name === beside;
                return <a key={name} href={`#${name}`} aria-current={current ? "page" : undefined} onClick={() => current && glideToTop(side.current!)}>{t.game.tabs[name]}{name === "finds" && <NewsCount news={news} />}</a>;
              })}
            </nav>
            {tab === "tags" && <TagsPage game={game} focus={listed} onTag={openTag} />}
            {tab === "challenges" && <ChallengesPage game={game} chart={chart} onCard={setOnChallenge} onAccounts={() => setPanel({ kind: "accounts" })} onPhoto={(species, icon) => setPanel({ kind: "photo", species, icon })} onSpecies={openSpecies} />}
            {/* It stays while hidden, so that the way back leads to the same place in a list that was made longer. */}
            <FindList key={`${listed} ${listedTag}`} hidden={beside !== "finds"} game={game} view={whole} focus={listed} tag={listedTag} onTag={setTag} order={order} onOrder={setOrder} onOpen={open} onNews={openNews} />
            {/* It stays while hidden, so that a look at the map does not lose what was picked. */}
            {practising && <AddFinds game={game} hidden={tab !== "add"} />}
          </div>
        </main>

        <nav aria-label={t.game.main}>
          {TABS.filter((name) => name !== "add" || practising).map((name) => (
            <a key={name} href={`#${name}`} aria-current={tab === name ? "page" : undefined} onClick={() => tab === name && again()}>
              <TabIcon page={name} />
              <span>{t.game.tabs[name]}{name === "finds" && <NewsCount news={news} />}</span>
            </a>
          ))}
        </nav>
      </div>

      {panel?.kind === "welcome" && <Welcome game={game} onClose={close} />}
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
      {panel?.kind === "photo" && <SpeciesPhoto species={panel.species} from={panel.icon} onClose={close} />}
      {panel?.kind === "legal" && <Legal onClose={close} />}
      {finds && (
        <Reveal
          news={finds.news}
          covered={panel !== finds}
          game={game}
          onSpecies={openAny}
          onMap={showOnMap}
          onGroup={openGroup}
          onTag={openTag}
          onClose={close}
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
          // A find that waits for a confirmation has a card before its groups are unlocked.
          onGroup={(taxon) => (unlocked.has(taxon) ? openGroup(taxon) : setPanel({ kind: "locked", taxon, from: fromOf(panel) }))}
          onTag={openTag}
          onClose={leaveCard}
        />
      )}
      {panel?.kind === "tag" && (
        <TagSheet
          key={panel.tag}
          tag={panel.tag}
          group={panel.group}
          game={game}
          returns={returns}
          onSpecies={openAny}
          onMap={() => {
            setTag(panel.tag);
            // From the page of an open group, the map stays there.
            if (panel.group === undefined || panel.group === ROOT) toStart();
            else scrollTo(0, 0);
            // As in showOnMap: the way leads to the map, and not back to the new finds.
            setPanel({ ...panel, from: undefined });
            toWorld();
          }}
          onClose={leaveCard}
        />
      )}
      {panel?.kind === "group" && unlocked.has(panel.taxon) && (
        <GroupCard key={panel.taxon} taxon={panel.taxon} game={game} returns={returns} onMap={showOnMap} onGroup={openGroup} onClose={leaveCard} />
      )}
      {panel?.kind === "locked" && <LockedCard key={panel.taxon} taxon={panel.taxon} game={game} onTag={openTag} onClose={leaveCard} />}
    </AppContext>
  );
}

/**
 * The map with the legend of the tags on it, and the branches of the open group below. It remembers what the pointer is
 * on, so that hovering renders nothing else.
 */
function Explorer({ onOpen, onTag, ...props }: Omit<ComponentProps<typeof World>, "pointed" | "onPoint" | "onBeside" | "children"> & { onTag: (tag: Tag | null) => void }) {
  const [pointed, setPointed] = useState<number | null>(null);
  const [legend, setLegend] = useState(false);
  const open = useCallback((taxon: number) => {
    setPointed(null);
    onOpen(taxon);
  }, [onOpen]);
  const { country } = useApp();
  const { view, focus, unlocked, found, tag } = props;
  // The level bar changes the group too, and what was lit up is then no branch of it any more. The map is ahead of the
  // rest of the page, and may already have lit up a branch of the new group.
  useLayoutEffect(() => setPointed((lit) => (lit !== null && presentChildren(country, view, focus).includes(lit) ? lit : null)), [focus]);
  return (
    <>
      <World {...props} pointed={pointed} onPoint={setPointed} onOpen={open} onBeside={legend ? () => setLegend(false) : null}>
        <TagLegend open={legend} onToggle={() => setLegend(!legend)} {...{ tag, focus, unlocked }} onChoose={onTag} />
      </World>
      <Branches key={focus} view={view} focus={focus} unlocked={unlocked} found={found} onPoint={setPointed} onOpen={open} />
    </>
  );
}
