import { Fragment, useMemo, useState, type ReactNode } from "react";
import { ROOT, commonName, isSpecies, shortName, tierOf, type AreaView } from "../data/country";
import { Emblem } from "../hex/Emblem";
import { SpeciesIcon } from "../hex/SpeciesIcon";
import { areaName } from "../text";
import { ClearTag, TagIcon } from "../tags/Tags";
import { within, type Tag } from "../tags/tags";
import { useApp } from "../ui/app";
import { ORDERS, branchesOf, findsOf, markOf, raritiesOf, sitesOf, timesOf, type Order } from "./finds";
import { SyncStatus } from "./AccountSheet";
import { NewsButton } from "./News";
import type { Game } from "./useGame";
import { StepIcon } from "./Welcome";

/** So many species show under each heading at first, so that all branches of a large group are close at hand. */
const FIRST = 12;
const STEP = 60;

interface ListProps {
  game: Pick<Game, "found" | "finds">;
  view: AreaView;
  focus: number;
  onOpen: (taxon: number) => void;
}

/** The finds in the open group, or with a tag only those that have it. `all` counts them without the tag. */
function useTagged(game: Game, focus: number, tag: Tag | null) {
  const { country, tags } = useApp();
  const all = focus === ROOT ? game.species.size : game.found.get(focus) ?? 0;
  const left = useMemo(() => (tag ? findsOf(country, tags.having(tag), game.found, game.finds) : game), [country, tags, tag, game.found, game.finds]);
  const count = useMemo(() => (tag ? within(country, tags.having(tag), focus).filter((one) => left.found.has(one)).length : all), [country, tags, tag, focus, left, all]);
  return { left, count, all };
}

/** Says that only the finds with a tag show, and brings all of them back. */
export function TagLabel({ game, focus, tag, onClear }: { game: Game; focus: number; tag: Tag; onClear: () => void }) {
  const { t } = useApp();
  const { count, all } = useTagged(game, focus, tag);
  return (
    <div className="only">
      <TagIcon tag={tag} />
      <p>
        <b>{t.tags.names[tag]}</b>
        <small>{count === 0 ? t.finds.noneTagged : t.finds.tagged(count, all)}</small>
      </p>
      <ClearTag label={t.finds.showAll} onClear={onClear} />
    </div>
  );
}

/** The species found in the open group, in the order that the buttons at the top choose. With a tag, only those that have it. The tag and the buttons stay while the list scrolls. */
export function FindList({ hidden, game, tag, onTag, order, onOrder, onNews, ...rest }: Omit<ListProps, "game"> & {
  hidden: boolean;
  game: Game;
  /** The tag that is lit up on the map, if any. */
  tag: Tag | null;
  onTag: (tag: Tag | null) => void;
  order: Order;
  onOrder: (order: Order) => void;
  /** Opens the new finds at which the player has not looked yet. */
  onNews: () => void;
}) {
  const { t } = useApp();
  const { login } = game;
  const { focus } = rest;
  const { left, count, all } = useTagged(game, focus, tag);
  const props = { ...rest, game: left };
  return (
    <section className="finds" aria-label={t.finds.label} hidden={hidden}>
      {/* On a phone the tag and the order stand around the name of the group instead, see Game.tsx. */}
      <div className="head">
        {tag && <TagLabel {...{ game, focus, tag }} onClear={() => onTag(null)} />}
        <div className="top">
          <h2>{all === 0 ? t.finds.nothing : t.finds.count(count)}</h2>
          {count > 0 && (
            <div className="orders" role="group" aria-label={t.finds.sortBy}>
              {ORDERS.map((one) => (
                <button key={one} type="button" aria-pressed={one === order} onClick={() => onOrder(one)}>{t.finds.orders[one]}</button>
              ))}
            </div>
          )}
        </div>
      </div>
      {/* Another order is another list, which starts at its top. */}
      <div key={order} className="found-list">
        {game.news.length > 0 && <NewsButton news={game.news} view={rest.view} onOpen={onNews} />}
        {!login && count > 0 && <p>{t.finds.onlyPractice}</p>}
        {all === 0 && (login ? <FirstFind game={game} /> : <p>{t.finds.emptyPractice} <a href="#add">{t.finds.toAdd}</a></p>)}
        {order === "level" && <ByLevel {...props} />}
        {order === "rarity" && <ByRarity {...props} />}
        {(order === "time" || order === "place") && <ByObservation order={order} {...props} />}
      </div>
    </section>
  );
}

/** What an account without any finds shows instead: how to get the first one. Before its records were read, nobody knows whether it has any. */
function FirstFind({ game }: { game: Game }) {
  const { t } = useApp();
  const { title, steps, posted } = t.finds.first;
  if (!game.account?.records) return <SyncStatus game={game} />;
  return (
    <div className="first-find">
      <p>{title}</p>
      <ol>{steps.map((step, i) => <li key={step}><StepIcon step={i} />{step}</li>)}</ol>
      <p><small>{posted}</small></p>
    </div>
  );
}

/** Ordered like the tree of life. A heading opens its group on the map. */
function ByLevel({ game: { found }, view, focus, onOpen }: ListProps) {
  const { country, language } = useApp();
  const branches = useMemo(() => branchesOf(country, view, focus, found), [country, view, focus, found]);
  const single = branches.filter(({ taxon }) => isSpecies(country, taxon)).map(({ taxon }) => taxon);
  const heading = (taxon: number, content: ReactNode) => (
    <button type="button" onClick={() => onOpen(taxon)}>
      {shortName(commonName(country, taxon, language), language)} {content}
      <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m7.500 4 6 6-6 6" /></svg>
    </button>
  );
  return (
    <>
      {single.length > 0 && <Tiles view={view} species={single} first={STEP} onOpen={onOpen} />}
      <Sections
        sections={branches.filter(({ taxon }) => !isSpecies(country, taxon)).map(({ taxon, species, parts }) => ({
          key: taxon, species, parts: parts.map((part) => ({ key: part.taxon, species: part.species })),
        }))}
        heading={heading}
        tiles={(species) => <Tiles view={view} species={species} first={FIRST} onOpen={onOpen} />}
      />
    </>
  );
}

/** Ordered by the date or the place of the observations. The headings then say nothing about the tree, so each picture has the icon of its group. */
function ByObservation({ game: { finds }, view, focus, onOpen, order }: ListProps & { order: "time" | "place" }) {
  const { country, language, t } = useApp();
  const sections = useMemo(() => (order === "time" ? timesOf : sitesOf)(country, focus, finds), [country, focus, finds, order]);
  const title = (key: string | null, isPart: boolean) => {
    if (order === "time") return key === null ? t.card.noDate : isPart ? t.finds.month(key) : key;
    if (key === null) return isPart ? t.finds.noRegion : t.card.noPlace;
    return areaName(country.areas.find(({ id }) => id === key)!, language);
  };
  return (
    <Sections
      sections={sections}
      heading={(key, content, isPart) => <span>{title(key, isPart)} {content}</span>}
      tiles={(species) => <Tiles view={view} species={species} first={FIRST} marksIn={focus} onOpen={onOpen} />}
    />
  );
}

/** Ordered by the rarity in Central Europe, the rarest first. */
function ByRarity({ game: { found }, view, focus, onOpen }: ListProps) {
  const { country, t } = useApp();
  const tiers = useMemo(() => raritiesOf(country, view, focus, found), [country, view, focus, found]);
  return (
    <Sections
      sections={tiers.map((tier) => ({ ...tier, parts: [] }))}
      heading={(tier, content) => <span><span className="tier">{t.tiers[tier]}</span> {content}</span>}
      tiles={(species) => <Tiles view={view} species={species} first={FIRST} marksIn={focus} onOpen={onOpen} />}
    />
  );
}

interface Listed<Key> {
  key: Key;
  species: readonly number[];
}

/** Species below one or two levels of headings. */
function Sections<Key extends string | number | null>({ sections, heading, tiles }: {
  sections: readonly (Listed<Key> & { parts: readonly Listed<Key>[] })[];
  /** What a heading holds, around the number of its species. */
  heading: (key: Key, content: ReactNode, isPart: boolean) => ReactNode;
  tiles: (species: readonly number[]) => ReactNode;
}) {
  const { t } = useApp();
  const count = ({ species }: Listed<Key>) => <small>{t.number(species.length)}</small>;
  return sections.map((section) => {
    // A handful of species needs no headings of its own. They still stand in the same order.
    const parts = section.species.length > FIRST ? section.parts : [];
    return (
      <section key={section.key}>
        <h3>{heading(section.key, count(section), false)}</h3>
        {parts.length === 0 && tiles(section.species)}
        {parts.map((part) => (
          <Fragment key={part.key}>
            <h4>{heading(part.key, count(part), true)}</h4>
            {tiles(part.species)}
          </Fragment>
        ))}
      </section>
    );
  });
}

/** The frame of a picture shows the rarity in Central Europe. With `marksIn`, the icon in its corner shows the branch of that group. */
function Tiles({ view, species, first, marksIn, onOpen }: {
  view: AreaView;
  species: readonly number[];
  first: number;
  marksIn?: number;
  onOpen: (species: number) => void;
}) {
  const { country, language, t } = useApp();
  const [shown, setShown] = useState(first);
  return (
    <>
      <ul className="tiles">
        {species.slice(0, shown).map((taxon) => {
          const tier = tierOf(view, taxon);
          const mark = marksIn === undefined ? null : markOf(country, marksIn, taxon);
          const about = mark === null ? t.tiers[tier] : `${t.tiers[tier]}, ${shortName(commonName(country, mark, language), language)}`;
          return (
            <li key={taxon}>
              <button type="button" title={about} onClick={() => onOpen(taxon)}>
                <span className="picture">
                  <SpeciesIcon species={taxon} frame={tier} />
                  {mark !== null && <Emblem taxon={mark} />}
                </span>
                {commonName(country, taxon, language)}
                <span className="hidden">, {about}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {species.length > shown && (
        <button type="button" className="quiet" onClick={() => setShown(shown + STEP)}>{t.finds.more(species.length - shown)}</button>
      )}
    </>
  );
}
