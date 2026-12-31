import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { commonName, isSpecies, lineage, shortName, tierOf } from "../data/country";
import { Emblem } from "../hex/Emblem";
import { PhotoMist } from "../hex/PhotoMist";
import { SpeciesIcon } from "../hex/SpeciesIcon";
import { TagIcon } from "../tags/Tags";
import { useApp } from "../ui/app";
import { BothNames } from "./BothNames";
import { CardFrame } from "./CardFrame";
import type { NewFind } from "./finds";
import { levelsOf } from "./Levels";
import { countNews } from "./News";
import { Sheet } from "./Sheet";
import { NAMED, SpeciesStory, type Ways } from "./SpeciesCard";
import { useDeck } from "./useDeck";
import type { Game } from "./useGame";

/** After the mist has begun to dissolve, the name follows. Then the tags come, and the levels one after the other. */
const MIST_MS = 950;
const STEP_MS = 280;
/** Without a connection the photo may never come, and the card goes on without it. */
const WAIT_MS = 3000;
/** So many species get a card of their own. A long absence can bring hundreds, and the last card lists the others. */
const MOST_TABS = 12;
/** So many cards at the top of the stack can be seen. The others are empty until they come up. */
const IN_SIGHT = 3;

/** Where the player is in the deck. */
interface RevealPlace {
  open: number;
  /** Cards that have come up. They keep what they hold. */
  filled: ReadonlySet<number>;
}
const placeAt = (open: number, filled: ReadonlySet<number>, tabs: number): RevealPlace =>
  ({ open, filled: new Set([...filled, ...Array.from({ length: IN_SIGHT }, (_, i) => (open + i) % tabs)]) });

/** The page of new finds, whether they come from iNaturalist or from practice. Each species is a card in a stack, and a row of hexagons shows them all. */
export function Reveal({ news, covered, game, onSpecies, onClose, ...ways }: Ways & {
  news: readonly NewFind[];
  /** Whether a card that was opened from here lies on it. */
  covered: boolean;
  game: Game;
  onSpecies: (species: number) => void;
  onClose: () => void;
}) {
  const { country, language, t } = useApp();
  const strip = useRef<HTMLDivElement>(null);
  const cards = news.slice(0, MOST_TABS);
  const others = news.slice(MOST_TABS);
  const tabs = cards.length + (others.length > 0 ? 1 : 0);
  const [{ open, filled }, setPlace] = useState(() => placeAt(0, new Set(), tabs));
  /** Cards at which the player has looked. */
  const [seen, setSeen] = useState<ReadonlySet<number>>(new Set());
  const nameOf = (taxon: number) => commonName(country, taxon, language);
  const rarityOf = (taxon: number) => tierOf(game.viewOf(country.file.country.id), taxon);
  const count = countNews(news);
  const deck = useDeck(open, useCallback((card) => setPlace((now) => (now.open === card ? now : placeAt(card, now.filled, tabs))), [tabs]));

  const onSeen = useCallback((card: number) => setSeen((seen) => (seen.has(card) ? seen : new Set([...seen, card]))), []);
  // The list of the others has nothing to wait for.
  useEffect(() => {
    if (open === cards.length) onSeen(open);
  }, [open, cards.length, onSeen]);
  const { see } = game;
  useEffect(() => {
    if (seen.size > 0) see([...seen].flatMap((card) => (card === MOST_TABS ? news.slice(MOST_TABS) : [news[card]!])).flatMap(({ finds }) => finds));
  }, [seen, news, see]);

  // Only the row itself scrolls, and not the page.
  useLayoutEffect(() => {
    const tab = strip.current?.children[open] as HTMLElement | undefined;
    if (tab) strip.current!.scrollLeft = tab.offsetLeft - (strip.current!.clientWidth - tab.offsetWidth) / 2;
  }, [open]);
  // The arrow keys turn the cards wherever the focus is. In the row of hexagons it follows. After the last card comes the first.
  useEffect(() => {
    if (covered) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.key !== "ArrowRight" && event.key !== "ArrowLeft") || event.altKey || event.ctrlKey || event.metaKey || tabs === 1) return;
      // There they move the slider of a sound recording.
      if ((event.target as Element).closest("input")) return;
      event.preventDefault();
      const next = event.key === "ArrowRight";
      if (next) deck.send({ x: -1, y: 0 }, 1.6);
      else deck.go((open + tabs - 1) % tabs);
      const card = (open + (next ? 1 : tabs - 1)) % tabs;
      if (strip.current?.contains(document.activeElement)) (strip.current.children[card] as HTMLElement).focus({ preventScroll: true });
    };
    addEventListener("keydown", onKeyDown);
    return () => removeEventListener("keydown", onKeyDown);
  }, [open, tabs, covered, deck.go, deck.send]);

  const tabProps = (tab: number) => ({
    type: "button" as const, role: "tab", id: `new-${tab}`, "aria-selected": tab === open, "aria-controls": `find-${tab}`, tabIndex: tab === open ? 0 : -1,
    onClick: () => deck.go(tab),
  });
  const panelProps = (tab: number) => (tabs === 1 ? {} : { role: "tabpanel", id: `find-${tab}`, "aria-labelledby": `new-${tab}` });

  return (
    <Sheet label={tabs === 1 ? t.reveal.label(nameOf(news[0]!.taxon)) : t.reveal.count(count)} className="reveal" handle onClose={onClose}>
      <p className="count">{t.reveal.count(count)}</p>
      {tabs > 1 && (
        <div ref={strip} className="new-tabs" role="tablist" aria-label={t.reveal.count(count)}>
          {cards.map(({ taxon, finds }, tab) => (
            <button key={taxon} {...tabProps(tab)} aria-label={finds.length > 1 ? `${nameOf(taxon)}, ${t.reveal.observations(finds.length)}` : nameOf(taxon)} title={nameOf(taxon)}>
              <SpeciesIcon species={taxon} frame={rarityOf(taxon)} open={seen.has(tab) ? 1 : 0} />
              <Times count={finds.length} />
            </button>
          ))}
          {others.length > 0 && <button {...tabProps(cards.length)} aria-label={t.reveal.others(others.length)}>+{t.number(others.length)}</button>}
        </div>
      )}
      <div ref={deck.stack} className="deck">
        {cards.map((find, tab) => (
          <div key={find.taxon} className="find-card" data-top={tab === open || undefined} {...panelProps(tab)}>
            {filled.has(tab) && <Card find={find} card={tab} active={tab === open} game={game} onSeen={onSeen} {...ways} />}
            {filled.has(tab) && <CardFrame tier={rarityOf(find.taxon)} whole />}
            <span className="shade" />
          </div>
        ))}
        {others.length > 0 && (
          <div className="find-card" data-top={open === cards.length || undefined} {...panelProps(cards.length)}>
            <div className="face others" inert={open !== cards.length}>
              <h2>{t.reveal.others(others.length)}</h2>
              <ul>
                {others.map((find) => (
                  <li key={find.taxon}>
                    <button type="button" onClick={() => onSpecies(find.taxon)}><BothNames species={find.taxon} /></button>
                    <Unlocked find={find} />
                    {find.opened.length > 0 && <b className="new">{t.reveal.new}</b>}
                  </li>
                ))}
              </ul>
            </div>
            <span className="shade" />
          </div>
        )}
      </div>
    </Sheet>
  );
}

/** The number of new observations of a species, on the corner of its hexagon. One is not worth a number. */
function Times({ count }: { count: number }) {
  const { t } = useApp();
  return count > 1 && <span className="times" aria-hidden="true">{t.number(count)}</span>;
}

/** The groups that a species in the list of the others unlocked, from the kingdom down, and then the tags. */
function Unlocked({ find: { opened, tags } }: { find: NewFind }) {
  const { country, language, t } = useApp();
  const groups = opened.map((id) => country.positionOf.get(id)!).filter((taxon) => !isSpecies(country, taxon));
  if (groups.length + tags.length === 0) return null;
  return (
    <ul className="unlocked" aria-label={t.reveal.groups}>
      {groups.map((taxon) => {
        const label = `${t.ranks[country.file.taxa.rank[taxon]!]}: ${shortName(commonName(country, taxon, language), language)}`;
        return <li key={taxon} role="img" aria-label={label} title={label}><Emblem taxon={taxon} /></li>;
      })}
      {tags.map((tag) => <li key={tag} role="img" aria-label={t.tags.names[tag]} title={t.tags.names[tag]}><TagIcon tag={tag} /></li>)}
    </ul>
  );
}

/**
 * The card of a species that was just found. Once it is on top, it plays: the mist before the photo dissolves, the tags
 * come, and the levels light up from the kingdom down. From then on it is the card that the species keeps.
 */
function Card({ find, card, active, game, onSeen, ...ways }: Ways & {
  find: NewFind;
  /** Its place in the row. */
  card: number;
  active: boolean;
  game: Game;
  onSeen: (card: number) => void;
}) {
  const { country } = useApp();
  /** The name, the tags, each level, and the rest. */
  const steps = levelsOf(lineage(country, find.taxon)).length + 3;
  const [step, setStep] = useState(() => (matchMedia("(prefers-reduced-motion: reduce)").matches ? steps : 0));
  /** The mist waits for the photo. */
  const [ready, setReady] = useState(false);
  const [lifts, setLifts] = useState(false);
  const done = step >= steps;
  const finish = useCallback(() => {
    setReady(true);
    setStep(steps);
  }, [steps]);
  useEffect(() => {
    if (active && ready) setLifts(true);
    // Who puts the card away while the mist dissolves has seen it. It does not play again.
    if (!active && lifts) finish();
  }, [active, ready, lifts, finish]);
  useEffect(() => {
    if (done || !active) return;
    const timer = setTimeout(() => (lifts ? setStep(step + 1) : setReady(true)), step > 0 ? STEP_MS : lifts ? MIST_MS : WAIT_MS);
    return () => clearTimeout(timer);
  }, [step, done, active, lifts]);
  const named = step >= NAMED && (active || lifts);
  useEffect(() => {
    if (named) onSeen(card);
  }, [named, card, onSeen]);

  const story = useRef<HTMLDivElement>(null);
  // A card comes round again with its picture in sight. It scrolls back while it is on its way to the bottom.
  useEffect(() => {
    if (active) return;
    for (const sound of story.current!.querySelectorAll("audio")) sound.pause();
    const timer = setTimeout(() => story.current?.scrollTo({ top: 0, behavior: "instant" }), 300);
    return () => clearTimeout(timer);
  }, [active]);

  return (
    <div className="face" inert={!active}>
      <div
        ref={story}
        className="story"
        tabIndex={-1}
        // While it plays, a tap goes to the end. What it hits may not be there yet.
        onClickCapture={(event) => {
          if (done) return;
          event.preventDefault();
          event.stopPropagation();
          finish();
        }}
      >
        <SpeciesStory species={find.taxon} game={game} news={find} step={done ? Infinity : step} veil={<PhotoMist species={find.taxon} lifts={lifts} />} onPhoto={() => setReady(true)} {...ways} />
      </div>
    </div>
  );
}
