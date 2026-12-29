import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { commonName, lineage, shortName } from "../data/country";
import { FacetPhoto, SHARP } from "../hex/FacetPhoto";
import { HexIcon } from "../hex/HexShape";
import { useApp } from "../ui/app";
import { BothNames } from "./BothNames";
import type { NewFind, ViewOf } from "./finds";
import { Rarity } from "./Rarity";
import { Sheet, closeSheet } from "./Sheet";

const STEP_MS = 340;
/** So many species get a tab of their own. A long absence can bring hundreds, and the last tab lists the others. */
const MOST_TABS = 12;

/** The page of new finds, whether they come from iNaturalist or from practice. Several species stand side by side as tabs. */
export function Reveal({ news, viewOf, onClose }: { news: readonly NewFind[]; viewOf: ViewOf; onClose: () => void }) {
  const { country, language, t } = useApp();
  const [open, setOpen] = useState(0);
  /** Tabs that were open before. Their picture is sharp, and they do not play again. */
  const [seen, setSeen] = useState<ReadonlySet<number>>(new Set());
  const strip = useRef<HTMLDivElement>(null);
  const cards = news.slice(0, MOST_TABS);
  const others = news.slice(MOST_TABS);
  const tabs = cards.length + (others.length > 0 ? 1 : 0);
  const nameOf = (taxon: number) => commonName(country, taxon, language);
  const count = news.reduce((sum, { finds }) => sum + finds.length, 0);

  const go = (tab: number) => {
    setSeen(new Set([...seen, open]));
    setOpen(tab);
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

  const last = open === tabs - 1;
  const next = <button type="button" className="primary" onClick={(event) => (last ? void closeSheet(event.currentTarget) : go(open + 1))}>{last ? t.reveal.back : t.reveal.next}</button>;
  const card = cards[open];
  const content = card
    ? <Card key={open} find={card} known={seen.has(open)} viewOf={viewOf}>{next}</Card>
    : (
      <div className="result">
        <h2>{t.reveal.others(others.length)}</h2>
        <ul className="others">
          {others.map(({ taxon, opened }) => (
            <li key={taxon}><BothNames species={taxon} />{opened.length > 0 && <b>{t.reveal.new}</b>}</li>
          ))}
        </ul>
        {next}
      </div>
    );

  return (
    <Sheet label={tabs === 1 ? t.reveal.label(nameOf(news[0]!.taxon)) : t.reveal.count(count)} className="reveal" onClose={onClose}>
      {tabs === 1 ? content : (
        <>
          <p className="count">{t.reveal.count(count)}</p>
          <div ref={strip} className="new-tabs" role="tablist" aria-label={t.reveal.count(count)} onKeyDown={onKeyDown}>
            {cards.map(({ taxon }, tab) => (
              <button key={taxon} {...tabProps(tab)} aria-label={nameOf(taxon)} title={nameOf(taxon)}>
                <FacetPhoto species={taxon} rings={tab === open || seen.has(tab) ? 10 : 2} />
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

/** The moment of a find: the lineage lights up from kingdom to species while the picture sharpens. */
function Card({ find: { taxon, finds, opened }, known, viewOf, children }: {
  find: NewFind;
  /** Whether the player saw it a moment ago. */
  known: boolean;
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
  const sharpness = done ? SHARP : 1 + Math.floor(((SHARP - 1) * step * step) / (path.length * path.length));

  return (
    <>
      <div className="portrait" onClick={() => setStep(path.length)}><FacetPhoto species={taxon} rings={sharpness} /></div>
      {!done && (
        <ol className="branch">
          {path.map((above, i) => (
            <li key={above} className={i < step ? "lit" : undefined}>
              <span className="sign">{i < step && <HexIcon taxon={above} rows={15} />}</span>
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
          <Rarity species={taxon} finds={finds} viewOf={viewOf} />
          {children}
        </div>
      )}
    </>
  );
}
