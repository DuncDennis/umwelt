import type { Tier } from "@umwelt/game-core";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { commonName, isSpecies, lineage, shortName, tierOf } from "../data/country";
import { defaultPhoto } from "../data/defaultPhoto";
import { sizedUrl } from "../data/photos";
import { SpeciesIcon } from "../hex/SpeciesIcon";
import { Emblem } from "../hex/Emblem";
import { metalInk } from "../hex/frame";
import { useApp } from "../ui/app";
import { BothNames } from "./BothNames";
import type { NewFind, ViewOf } from "./finds";
import { Rarity } from "./Rarity";
import { Sheet } from "./Sheet";
import { useDeck } from "./useDeck";

/** After the mist has begun to dissolve, the name follows. Then the levels come one after the other. */
const MIST_MS = 950;
const STEP_MS = 280;
/** Without a connection the photo may never come, and the card goes on without it. */
const WAIT_MS = 3000;
/** So many species get a card of their own. A long absence can bring hundreds, and the last card lists the others. */
const MOST_TABS = 12;

/** Where the player is in the deck. */
interface RevealPlace {
  open: number;
  /** Cards that have played or were left before. Their picture shows, and they do not play again. */
  seen: ReadonlySet<number>;
}

/** The page of new finds, whether they come from iNaturalist or from practice. Each species is a card in a stack, and a row of hexagons shows them all. */
export function Reveal({ news, covered, viewOf, onSpecies, onClose }: {
  news: readonly NewFind[];
  /** Whether the card of a species that was opened from here lies on it. */
  covered: boolean;
  viewOf: ViewOf;
  onSpecies: (species: number) => void;
  onClose: () => void;
}) {
  const { country, language, t, inkOf } = useApp();
  const [{ open, seen }, setPlace] = useState<RevealPlace>({ open: 0, seen: new Set() });
  const strip = useRef<HTMLDivElement>(null);
  const cards = news.slice(0, MOST_TABS);
  const others = news.slice(MOST_TABS);
  const tabs = cards.length + (others.length > 0 ? 1 : 0);
  const nameOf = (taxon: number) => commonName(country, taxon, language);
  const rarityOf = (taxon: number) => tierOf(viewOf(country.file.country.id), taxon);
  const count = news.reduce((sum, { finds }) => sum + finds.length, 0);
  const deck = useDeck(open, useCallback((card) => setPlace((now) => (now.open === card ? now : { open: card, seen: new Set([...now.seen, now.open]) })), []));

  /** The hexagon of a card clears once the card has shown its photo. */
  const onPlayed = useCallback(() => setPlace((now) => (now.seen.has(now.open) ? now : { ...now, seen: new Set([...now.seen, now.open]) })), []);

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
  const panelProps = (tab: number) => (tabs === 1 ? {} : { role: "tabpanel", id: `find-${tab}`, "aria-labelledby": `new-${tab}`, "aria-hidden": tab !== open });

  return (
    <Sheet label={tabs === 1 ? t.reveal.label(nameOf(news[0]!.taxon)) : t.reveal.count(count)} className="reveal" onClose={onClose}>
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
          <div key={find.taxon} className="find-card" data-top={tab === open || undefined} {...panelProps(tab)} style={looksOf(rarityOf(find.taxon), inkOf(find.taxon))}>
            <Card find={find} active={tab === open} known={seen.has(tab)} alone={tabs === 1} viewOf={viewOf} onPlayed={onPlayed} onSpecies={() => {
              onPlayed();
              onSpecies(find.taxon);
            }} />
            <span className="shade" />
          </div>
        ))}
        {others.length > 0 && (
          <div className="find-card" {...panelProps(cards.length)}>
            <div className="face others">
              <h2>{t.reveal.others(others.length)}</h2>
              <ul>
                {others.map(({ taxon, opened }) => (
                  <li key={taxon}>
                    <BothNames species={taxon} />
                    <Unlocked opened={opened} />
                    {opened.length > 0 && <b>{t.reveal.new}</b>}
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

/** The edge of a card is of the metal for its rarity, and the colour that the species has on the map shines through at the top. */
function looksOf(tier: Tier, ink: string) {
  // On a dark ground, a night sky needs a light line.
  const light = tier === "legendary" ? "var(--night-soft)" : metalInk(tier, 1);
  return { "--light": light, "--shade": metalInk(tier, -1), "--glow": ink } as CSSProperties;
}

/** The number of new observations of a species, on the corner of its hexagon. One is not worth a number. */
function Times({ count }: { count: number }) {
  const { t } = useApp();
  return count > 1 && <span className="times" aria-hidden="true">{t.number(count)}</span>;
}

/** The groups that a species in the list of the others unlocked, from the kingdom down. */
function Unlocked({ opened }: { opened: readonly number[] }) {
  const { country, language, t } = useApp();
  const groups = opened.map((id) => country.positionOf.get(id)!).filter((taxon) => !isSpecies(country, taxon));
  if (groups.length === 0) return null;
  return (
    <ul className="unlocked" aria-label={t.reveal.groups}>
      {groups.map((taxon) => {
        const label = `${t.ranks[country.file.taxa.rank[taxon]!]}: ${shortName(commonName(country, taxon, language), language)}`;
        return <li key={taxon} role="img" aria-label={label} title={label}><Emblem taxon={taxon} /></li>;
      })}
    </ul>
  );
}

/** The moment of a find: the mist before the photo dissolves, and the levels of the species light up from the kingdom down. It waits until its card is on top. */
function Card({ find: { taxon, finds, opened }, active, known, alone, viewOf, onPlayed, onSpecies }: {
  find: NewFind;
  active: boolean;
  /** Whether the player saw it a moment ago. */
  known: boolean;
  /** Without a row of hexagons, the large picture has the number of observations. */
  alone: boolean;
  viewOf: ViewOf;
  onPlayed: () => void;
  onSpecies: () => void;
}) {
  const { country, language, t } = useApp();
  const { taxa } = country.file;
  const levels = lineage(country, taxon).filter((step) => step !== taxon);
  /** The mist, the name, each level, and the rarity. */
  const steps = levels.length + 2;
  const [calm] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [played, setStep] = useState(0);
  /** Whether the mist has begun to dissolve. It waits for the photo. */
  const [lifting, setLifting] = useState(false);
  // Also the card that is on top from the start begins behind the mist.
  const [open, setOpen] = useState(known || calm);
  useEffect(() => {
    if (active) setOpen(true);
  }, [active]);
  const step = known || calm ? steps : played;
  const done = step >= steps;
  useEffect(() => {
    if (done || !active) return;
    const timer = setTimeout(() => setStep(step + 1), step > 0 ? STEP_MS : lifting ? MIST_MS : WAIT_MS);
    return () => clearTimeout(timer);
  }, [step, done, active, lifting]);
  useEffect(() => {
    if (done && active && !known) onPlayed();
  }, [done, active, known, onPlayed]);
  // The card of the species shows this photo at once, instead of a moment after it has opened.
  useEffect(() => {
    if (active) defaultPhoto(taxa.id[taxon]!).then((photo) => photo && (new Image().src = sizedUrl(photo.url, "medium")), () => {});
  }, [active, taxon, taxa]);
  // A card comes round again with its picture in sight. It scrolls back while it is on its way to the bottom.
  const story = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (active) return;
    const timer = setTimeout(() => story.current!.scrollTo({ top: 0, behavior: "instant" }), 300);
    return () => clearTimeout(timer);
  }, [active]);

  return (
    <div className="face">
      {/* What does not fit on the screen scrolls inside the card, and the button stays in sight. */}
      <div ref={story} className="story" tabIndex={-1}>
        <div className="portrait" onClick={() => active && setStep(steps)}>
          <SpeciesIcon species={taxon} frame={tierOf(viewOf(country.file.country.id), taxon)} open={open ? 1 : 0} onLift={() => setLifting(true)} />
          {alone && <Times count={finds.length} />}
        </div>
        {/* Everything has its place from the start, and only becomes visible. So nothing moves, and the end is what stays. */}
        <div className={step > 0 ? "shown" : undefined}>
          <h2>{commonName(country, taxon, language)}</h2>
          <p>
            {opened.length > 0 ? t.reveal.unlocked(opened.length - 1) : t.reveal.again}
            {finds.length > 1 && ` ${t.reveal.observations(finds.length)}`}
          </p>
        </div>
        <ol className="found-levels">
          {levels.map((level, i) => (
            <li key={level} className={step > i + 1 ? "shown" : undefined}>
              <Emblem taxon={level} />
              <small>{t.ranks[taxa.rank[level]!]}</small>
              <span>{shortName(commonName(country, level, language), language)}</span>
              {opened.includes(taxa.id[level]!) && <b>{t.reveal.new}</b>}
            </li>
          ))}
        </ol>
        <div className={done ? "shown" : undefined}><Rarity species={taxon} finds={finds} viewOf={viewOf} /></div>
      </div>
      {/* On a card below, a click brings the card up instead. */}
      <button type="button" className="primary" tabIndex={active ? 0 : -1} onClick={() => active && onSpecies()}>{t.reveal.toSpecies}</button>
    </div>
  );
}
