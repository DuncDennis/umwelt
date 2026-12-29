import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { commonName, isSpecies, lineage, shortName, tierOf } from "../data/country";
import { SpeciesIcon } from "../hex/SpeciesIcon";
import { Emblem } from "../hex/Emblem";
import { useApp } from "../ui/app";
import { BothNames } from "./BothNames";
import type { NewFind, ViewOf } from "./finds";
import { Rarity } from "./Rarity";
import { Sheet } from "./Sheet";

const STEP_MS = 340;
/** So many species get a tab of their own. A long absence can bring hundreds, and the last tab lists the others. */
const MOST_TABS = 12;

/** Where the player is among the tabs. */
export interface RevealPlace {
  open: number;
  /** Tabs that were open before. Their picture shows, and they do not play again. */
  seen: ReadonlySet<number>;
}

/** The page of new finds, whether they come from iNaturalist or from practice. Several species stand side by side as tabs. */
export function Reveal({ news, start, viewOf, onSpecies, onClose }: {
  news: readonly NewFind[];
  /** Where to go on after a look at the card of a species. */
  start?: RevealPlace | undefined;
  viewOf: ViewOf;
  /** Opens the card of a species. `place` leads back to here. */
  onSpecies: (species: number, place: RevealPlace) => void;
  onClose: () => void;
}) {
  const { country, language, t } = useApp();
  const [{ open, seen }, setPlace] = useState<RevealPlace>(start ?? { open: 0, seen: new Set() });
  const strip = useRef<HTMLDivElement>(null);
  const cards = news.slice(0, MOST_TABS);
  const others = news.slice(MOST_TABS);
  const tabs = cards.length + (others.length > 0 ? 1 : 0);
  const nameOf = (taxon: number) => commonName(country, taxon, language);
  const count = news.reduce((sum, { finds }) => sum + finds.length, 0);

  // The strip starts at its first tab again after a look at a card.
  useLayoutEffect(() => void strip.current?.children[open]?.scrollIntoView({ block: "nearest", inline: "center" }), []);

  const go = (tab: number) => {
    setPlace({ open: tab, seen: new Set([...seen, open]) });
    const button = strip.current?.children[tab] as HTMLElement | undefined;
    button?.focus();
    button?.scrollIntoView({ block: "nearest", inline: "center" });
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const to = { ArrowRight: (open + 1) % tabs, ArrowLeft: (open + tabs - 1) % tabs, Home: 0, End: tabs - 1 }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    go(to);
  };
  const tabProps = (tab: number) => ({
    type: "button" as const, role: "tab", id: `new-${tab}`, "aria-selected": tab === open, "aria-controls": "new-find", tabIndex: tab === open ? 0 : -1,
    onClick: () => go(tab),
  });

  const card = cards[open];
  const actions = card && (
    <div className="actions">
      <button type="button" className={open < tabs - 1 ? "quiet" : "primary"} onClick={() => onSpecies(card.taxon, { open, seen: new Set([...seen, open]) })}>{t.reveal.toSpecies}</button>
      {open < tabs - 1 && <button type="button" className="primary" onClick={() => go(open + 1)}>{t.reveal.next}</button>}
    </div>
  );
  const content = card
    ? <Card key={open} find={card} known={seen.has(open)} alone={tabs === 1} viewOf={viewOf}>{actions}</Card>
    : (
      <div className="result">
        <h2>{t.reveal.others(others.length)}</h2>
        <ul className="others">
          {others.map(({ taxon, opened }) => (
            <li key={taxon}>
              <BothNames species={taxon} />
              <Unlocked opened={opened} small />
              {opened.length > 0 && <b>{t.reveal.new}</b>}
            </li>
          ))}
        </ul>
      </div>
    );

  return (
    <Sheet label={tabs === 1 ? t.reveal.label(nameOf(news[0]!.taxon)) : t.reveal.count(count)} className="reveal" onClose={onClose}>
      {tabs === 1 ? content : (
        <>
          <p className="count">{t.reveal.count(count)}</p>
          <div ref={strip} className="new-tabs" role="tablist" aria-label={t.reveal.count(count)} onKeyDown={onKeyDown}>
            {cards.map(({ taxon, finds }, tab) => (
              <button key={taxon} {...tabProps(tab)} aria-label={finds.length > 1 ? `${nameOf(taxon)}, ${t.reveal.observations(finds.length)}` : nameOf(taxon)} title={nameOf(taxon)}>
                <SpeciesIcon species={taxon} open={tab === open || seen.has(tab) ? 1 : 0} />
                <Times count={finds.length} />
              </button>
            ))}
            {others.length > 0 && <button {...tabProps(cards.length)} aria-label={t.reveal.others(others.length)}>+{t.number(others.length)}</button>}
          </div>
          <div id="new-find" role="tabpanel" aria-labelledby={`new-${open}`}>{content}</div>
        </>
      )}
    </Sheet>
  );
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

/** The moment of a find: the lineage lights up from kingdom to species while the picture opens. */
function Card({ find: { taxon, finds, opened }, known, alone, viewOf, children }: {
  find: NewFind;
  /** Whether the player saw it a moment ago. */
  known: boolean;
  /** Without tabs, the large picture has the number of observations. */
  alone: boolean;
  viewOf: ViewOf;
  children: ReactNode;
}) {
  const { country, language, t } = useApp();
  const { taxa } = country.file;
  const path = lineage(country, taxon);
  const calm = known || matchMedia("(prefers-reduced-motion: reduce)").matches;
  const [step, setStep] = useState(calm ? path.length : 0);
  const done = step >= path.length;
  useEffect(() => {
    if (done) return;
    const timer = setTimeout(() => setStep(step + 1), STEP_MS);
    return () => clearTimeout(timer);
  }, [step, done]);
  const share = Math.min(1, step / path.length);

  return (
    <>
      <div className="portrait" onClick={() => setStep(path.length)}><SpeciesIcon species={taxon} frame={tierOf(viewOf(country.file.country.id), taxon)} open={share * share} />{alone && <Times count={finds.length} />}</div>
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
      {done && (
        <div className="result">
          <h2>{commonName(country, taxon, language)}</h2>
          <p>
            {opened.length > 0 ? t.reveal.unlocked(opened.length - 1) : t.reveal.again}
            {finds.length > 1 && ` ${t.reveal.observations(finds.length)}`}
          </p>
          <Unlocked opened={opened} />
          <Rarity species={taxon} finds={finds} viewOf={viewOf} />
          {children}
        </div>
      )}
    </>
  );
}
