import type { Tier } from "@umwelt/game-core";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { commonName, isSpecies, lineage, shortName, tierOf } from "../data/country";
import { SpeciesIcon } from "../hex/SpeciesIcon";
import { Emblem } from "../hex/Emblem";
import { metalInk } from "../hex/frame";
import { useApp } from "../ui/app";
import { BothNames } from "./BothNames";
import type { NewFind, ViewOf } from "./finds";
import { Rarity } from "./Rarity";
import { Sheet } from "./Sheet";
import { useDeck } from "./useDeck";

const STEP_MS = 340;
/** So many species get a card of their own. A long absence can bring hundreds, and the last card lists the others. */
const MOST_TABS = 12;

/** Where the player is in the deck. */
export interface RevealPlace {
  open: number;
  /** Cards that were open before. Their picture shows, and they do not play again. */
  seen: ReadonlySet<number>;
}

/** The page of new finds, whether they come from iNaturalist or from practice. Each species is a card in a stack, and a row of hexagons shows them all. */
export function Reveal({ news, start, viewOf, onSpecies, onClose }: {
  news: readonly NewFind[];
  /** Where to go on after a look at the card of a species. */
  start?: RevealPlace | undefined;
  viewOf: ViewOf;
  /** Opens the card of a species. `place` leads back to here. */
  onSpecies: (species: number, place: RevealPlace) => void;
  onClose: () => void;
}) {
  const { country, language, t, inkOf } = useApp();
  const [{ open, seen }, setPlace] = useState<RevealPlace>(start ?? { open: 0, seen: new Set() });
  const strip = useRef<HTMLDivElement>(null);
  const cards = news.slice(0, MOST_TABS);
  const others = news.slice(MOST_TABS);
  const tabs = cards.length + (others.length > 0 ? 1 : 0);
  const nameOf = (taxon: number) => commonName(country, taxon, language);
  const rarityOf = (taxon: number) => tierOf(viewOf(country.file.country.id), taxon);
  const count = news.reduce((sum, { finds }) => sum + finds.length, 0);
  const deck = useDeck(open, useCallback((card) => setPlace((now) => (now.open === card ? now : { open: card, seen: new Set([...now.seen, now.open]) })), []));

  // The deck starts at its first card again after a look at the page of a species.
  useLayoutEffect(() => deck.go(open, "instant"), []);
  // Only the row itself scrolls, and not the page.
  useLayoutEffect(() => {
    const tab = strip.current?.children[open] as HTMLElement | undefined;
    if (tab) strip.current!.scrollLeft = tab.offsetLeft - (strip.current!.clientWidth - tab.offsetWidth) / 2;
  }, [open]);
  // The arrow keys turn the cards wherever the focus is. In the row of hexagons it follows.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const card = { ArrowRight: open + 1, ArrowLeft: open - 1 }[event.key];
      if (card === undefined || event.altKey || event.ctrlKey || event.metaKey) return;
      event.preventDefault();
      if (card < 0 || card >= tabs) return;
      deck.go(card);
      if (strip.current?.contains(document.activeElement)) (strip.current.children[card] as HTMLElement).focus({ preventScroll: true });
    };
    addEventListener("keydown", onKeyDown);
    return () => removeEventListener("keydown", onKeyDown);
  }, [open, tabs, deck.go]);

  const tabProps = (tab: number) => ({
    type: "button" as const, role: "tab", id: `new-${tab}`, "aria-selected": tab === open, "aria-controls": `find-${tab}`, tabIndex: tab === open ? 0 : -1,
    onClick: () => deck.go(tab),
  });
  const panelProps = (tab: number) => (tabs === 1 ? {} : { role: "tabpanel", id: `find-${tab}`, "aria-labelledby": `new-${tab}`, "aria-hidden": tab !== open });
  const shown = cards[open];

  return (
    <Sheet label={tabs === 1 ? t.reveal.label(nameOf(news[0]!.taxon)) : t.reveal.count(count)} className="reveal" onClose={onClose}>
      <p className="count">{t.reveal.count(count)}</p>
      {tabs > 1 && (
        <div ref={strip} className="new-tabs" role="tablist" aria-label={t.reveal.count(count)}>
          {cards.map(({ taxon, finds }, tab) => (
            <button key={taxon} {...tabProps(tab)} aria-label={finds.length > 1 ? `${nameOf(taxon)}, ${t.reveal.observations(finds.length)}` : nameOf(taxon)} title={nameOf(taxon)}>
              <SpeciesIcon species={taxon} frame={rarityOf(taxon)} open={tab === open || seen.has(tab) ? 1 : 0} />
              <Times count={finds.length} />
            </button>
          ))}
          {others.length > 0 && <button {...tabProps(cards.length)} aria-label={t.reveal.others(others.length)}>+{t.number(others.length)}</button>}
        </div>
      )}
      <div className="deck" tabIndex={-1} style={{ "--cards": tabs } as CSSProperties} {...deck.props}>
        <div className="track">
          <div className="stops">{Array.from({ length: tabs }, (_, tab) => <span key={tab} />)}</div>
          <div ref={deck.stack} className="stack">
            {cards.map((find, tab) => (
              <div key={find.taxon} className="find-card" {...panelProps(tab)} style={looksOf(rarityOf(find.taxon), inkOf(find.taxon))}>
                <Card find={find} active={tab === open} known={seen.has(tab)} alone={tabs === 1} viewOf={viewOf} />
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
                        <Unlocked opened={opened} small />
                        {opened.length > 0 && <b>{t.reveal.new}</b>}
                      </li>
                    ))}
                  </ul>
                </div>
                <span className="shade" />
              </div>
            )}
          </div>
        </div>
      </div>
      <div className="actions" hidden={!shown}>
        <button type="button" className="primary" onClick={() => shown && onSpecies(shown.taxon, { open, seen: new Set([...seen, open]) })}>{t.reveal.toSpecies}</button>
      </div>
    </Sheet>
  );
}

/** The edge of a card is of the metal for its rarity, and the colour that the species has on the map shines through at the top. */
function looksOf(tier: Tier, ink: string) {
  // On a dark ground, a night sky needs a light line.
  const light = tier === "legendary" ? "#b9a3d8" : metalInk(tier, 1);
  return { "--light": light, "--shade": metalInk(tier, -1), "--glow": ink } as CSSProperties;
}

/** The number of new observations of a species, on the corner of its hexagon. One is not worth a number. */
function Times({ count }: { count: number }) {
  const { t } = useApp();
  return count > 1 && <span className="times" aria-hidden="true">{t.number(count)}</span>;
}

/** The groups that a new species unlocked, from the kingdom down, each with its icon. The small ones in a list are icons only. */
function Unlocked({ opened, small }: { opened: readonly number[]; small?: boolean }) {
  const { country, language, t } = useApp();
  const groups = opened.map((id) => country.positionOf.get(id)!).filter((taxon) => !isSpecies(country, taxon));
  if (groups.length === 0) return null;
  return (
    <ul className={small ? "unlocked small" : "unlocked"} aria-label={t.reveal.groups}>
      {groups.map((taxon) => {
        const rank = t.ranks[country.file.taxa.rank[taxon]!]!;
        const name = shortName(commonName(country, taxon, language), language);
        return small
          ? <li key={taxon} role="img" aria-label={`${rank}: ${name}`} title={`${rank}: ${name}`}><Emblem taxon={taxon} /></li>
          : <li key={taxon}><Emblem taxon={taxon} /><small>{rank}</small><span>{name}</span></li>;
      })}
    </ul>
  );
}

/** The moment of a find: the lineage lights up from kingdom to species while the picture opens. It waits until its card is in the middle. */
function Card({ find: { taxon, finds, opened }, active, known, alone, viewOf }: {
  find: NewFind;
  active: boolean;
  /** Whether the player saw it a moment ago. */
  known: boolean;
  /** Without a row of hexagons, the large picture has the number of observations. */
  alone: boolean;
  viewOf: ViewOf;
}) {
  const { country, language, t } = useApp();
  const { taxa } = country.file;
  const path = lineage(country, taxon);
  const [calm] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [played, setStep] = useState(0);
  const step = known || calm ? path.length : played;
  const done = step >= path.length;
  useEffect(() => {
    if (done || !active) return;
    const timer = setTimeout(() => setStep(step + 1), STEP_MS);
    return () => clearTimeout(timer);
  }, [step, done, active]);
  const share = Math.min(1, step / path.length);

  return (
    <div className="face">
      <div className="portrait" onClick={() => active && setStep(path.length)}>
        <SpeciesIcon species={taxon} frame={tierOf(viewOf(country.file.country.id), taxon)} open={share * share} />
        {alone && <Times count={finds.length} />}
      </div>
      {!done && (
        <ol className="branch">
          {path.map((above, i) => (
            <li key={above} className={i < step ? "lit" : undefined}>
              <span className="sign">{i < step && <Emblem taxon={above} />}</span>
              <small>{t.ranks[taxa.rank[above]!]}</small>
              <span>{i < step ? shortName(commonName(country, above, language), language) : "…"}</span>
              {i < step && opened.includes(taxa.id[above]!) && <b>{t.reveal.new}</b>}
            </li>
          ))}
        </ol>
      )}
      {/* It takes its place from the start, so that the cards keep their height. */}
      <div className={done ? "result" : "result waiting"}>
        <h2>{commonName(country, taxon, language)}</h2>
        <p>
          {opened.length > 0 ? t.reveal.unlocked(opened.length - 1) : t.reveal.again}
          {finds.length > 1 && ` ${t.reveal.observations(finds.length)}`}
        </p>
        <Unlocked opened={opened} />
        <Rarity species={taxon} finds={finds} viewOf={viewOf} />
      </div>
    </div>
  );
}
