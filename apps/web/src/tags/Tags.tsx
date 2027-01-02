import { useMemo, useState, type ComponentProps } from "react";
import { ROOT, commonName, shortName, tierOf } from "../data/country";
import { Sheet, closeSheet } from "../game/Sheet";
import type { Game } from "../game/useGame";
import { HexLock } from "../hex/HexShape";
import { SpeciesIcon } from "../hex/SpeciesIcon";
import { useApp } from "../ui/app";
import { LAYERS, RECORDS, TAGS, isLocked, layerOf, progressOf, within, type Layer, type Tag } from "./tags";
import "./tags.css";

const files = import.meta.glob<string>("./icons/*.png", { eager: true, import: "default", query: "?url&no-inline" });

/** So many species of a tag show at first. The largest tags have thousands. */
const FIRST = 30;
const STEP = 60;

export function TagIcon({ tag }: { tag: Tag }) {
  return <img className="tag-icon" src={files[`./icons/${tag}.png`]} alt="" width="200" height="227" draggable={false} />;
}

/** The padlock at the side of a tag of which nothing was found yet. */
export function TagLock() {
  return (
    <svg className="tag-lock" viewBox="0 0 20 20" aria-hidden="true">
      <circle cx="10" cy="10" r="10" /><path d="M7.200 9V7a2.800 2.800 0 0 1 5.600 0v2" /><rect x="5.500" y="9" width="9" height="6.500" rx="1.200" />
    </svg>
  );
}

/** The cross beside the chosen tag. */
export function ClearTag({ label, onClear }: { label: string; onClear: () => void }) {
  return (
    <button type="button" className="tag-clear" aria-label={label} title={label} onClick={onClear}>
      <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m5 5 10 10M15 5 5 15" /></svg>
    </button>
  );
}

/** The tags of a species as buttons with their names. Those in `fresh` are marked as new. */
function TagRow({ species, fresh = [], onTag }: { species: number; fresh?: readonly Tag[] | undefined; onTag: (tag: Tag) => void }) {
  const { tags, t } = useApp();
  const own = tags.of(species);
  /** What is not known is said, so that a gap does not look like a mistake. */
  const gap = (layer: "role" | "habitat") => tags.basis(species, layer) === null && <li className="gap">{t.tags.unknown[layer]}</li>;
  const row = (layer: Layer) => own.filter((tag) => layerOf(tag) === layer).map((tag) => (
    <li key={tag}>
      <button type="button" onClick={() => onTag(tag)}><TagIcon tag={tag} /><span>{t.tags.names[tag]}</span>{fresh.includes(tag) && <b className="new">{t.reveal.new}</b>}</button>
    </li>
  ));
  return <ul className="tag-row">{row("role")}{gap("role")}{row("habitat")}{gap("habitat")}{row("badge")}</ul>;
}

/** The tags on the card of a species. */
export function SpeciesTags(props: ComponentProps<typeof TagRow>) {
  return <section className="species-tags"><TagRow {...props} /></section>;
}

/** What the tags of a species rest on, if not on data for the species itself. */
export function TagNotes({ species }: { species: number }) {
  const { country, tags, language, t } = useApp();
  const typical = (what: string, group: number) =>
    t.tags.typical(what, country.file.taxa.rank[group]!, shortName(commonName(country, group, language), language));
  const notes = [
    ...(["role", "habitat"] as const).flatMap((layer) => {
      const basis = tags.basis(species, layer);
      if (basis === RECORDS) return [t.tags.fromRecords];
      // That plants live on light needs no source.
      if (basis === null || typeof basis === "number" || country.file.taxa.rank[basis.group] === 0) return [];
      return [typical(t.tags.layers[layer].one, basis.group)];
    }),
    ...tags.of(species).flatMap((tag) => {
      const group = tags.typical(species, tag);
      return group === null ? [] : [typical(t.tags.names[tag], group)];
    }),
  ];
  return notes.length > 0 && <p className="tag-notes">{notes.join(" ")}</p>;
}

/** What the card of a species that was not found yet gives away. */
export function Clues({ species, onTag }: { species: number; onTag: (tag: Tag) => void }) {
  const { tags, t } = useApp();
  if (tags.of(species).length === 0) return null;
  return (
    <section className="species-tags">
      <h3>{t.tags.clues}</h3>
      <p>{t.tags.clueText}</p>
      <TagRow species={species} onTag={onTag} />
    </section>
  );
}

/** One tag: what it means, and its species in a group. Those not found yet show their other tags as clues. */
export function TagSheet({ tag, group, game, returns, onMap, onSpecies, onClose }: {
  tag: Tag;
  /** The group whose species count. Without one, all do. */
  group?: number | undefined;
  game: Game;
  /** See Sheet. */
  returns?: boolean | undefined;
  onMap: () => void;
  onSpecies: (species: number) => void;
  onClose: () => void;
}) {
  const { country, tags, language, t } = useApp();
  const layer = layerOf(tag);
  const whole = game.viewOf(country.file.country.id);
  const { known, missing } = useMemo(() => {
    const all = [...within(country, tags.having(tag), group ?? ROOT)].sort((a, b) => whole.records[b]! - whole.records[a]!);
    return { known: all.filter((one) => game.unlocked.has(one)), missing: all.filter((one) => !game.unlocked.has(one)) };
  }, [country, tags, tag, group, whole, game.unlocked]);
  const caution = t.tags.cautions[tag];
  return (
    <Sheet label={t.tags.names[tag]} className="tag-card" returns={returns} onClose={onClose}>
      <div className="tag-head">
        <TagIcon tag={tag} />
        <div>
          <small>{t.tags.layers[layer].one}{group !== undefined && ` · ${shortName(commonName(country, group, language), language)}`}</small>
          <h2>{t.tags.names[tag]}</h2>
          <p>{t.tags.found(known.length, known.length + missing.length)}</p>
        </div>
      </div>
      <p>{t.tags.meanings[tag]}</p>
      {caution && <p className="caution">{caution}</p>}
      {isLocked(tags, tag, game.unlocked) ? <p className="needs-find"><TagLock />{t.tags.findFirst}</p> : (
        <div className="ways">
          <button type="button" className="quiet" onClick={(event) => {
            onMap();
            void closeSheet(event.currentTarget, true);
          }}>{t.tags.onMap}</button>
        </div>
      )}
      {known.length > 0 && <h3>{t.tags.known}</h3>}
      <Tiles species={known}>
        {(species) => (
          <button type="button" onClick={() => onSpecies(species)}>
            <span className="picture"><SpeciesIcon species={species} frame={tierOf(whole, species)} /></span>
            {commonName(country, species, language)}
          </button>
        )}
      </Tiles>
      {missing.length > 0 && <h3>{t.tags.missing}</h3>}
      {missing.length > FIRST && <p>{t.tags.missingFirst}</p>}
      <Tiles species={missing}>
        {(species) => (
          <button type="button" aria-label={[t.tags.notFound, ...tags.of(species).map((one) => t.tags.names[one])].join(", ")} onClick={() => onSpecies(species)}>
            <span className="picture"><span className="dark-hex"><HexLock /></span></span>
            <span className="clue-row">{tags.of(species).filter((one) => one !== tag).map((one) => <TagIcon key={one} tag={one} />)}</span>
          </button>
        )}
      </Tiles>
    </Sheet>
  );
}

/** Species as tiles, a few at first. */
export function Tiles({ species, children }: { species: readonly number[]; children: (species: number) => React.ReactNode }) {
  const { t } = useApp();
  const [shown, setShown] = useState(FIRST);
  if (species.length === 0) return null;
  return (
    <>
      <ul className="tiles">{species.slice(0, shown).map((one) => <li key={one}>{children(one)}</li>)}</ul>
      {species.length > shown && <button type="button" className="quiet" onClick={() => setShown(shown + STEP)}>{t.tags.more(species.length - shown)}</button>}
    </>
  );
}

/** The page with the progress of every tag in the open group. */
export function TagsPage({ game, focus, onTag }: { game: Game; focus: number; onTag: (tag: Tag, group: number) => void }) {
  const { country, tags, t } = useApp();
  const progress = useMemo(
    () => new Map(TAGS.map((tag) => [tag, progressOf(country, tags, tag, focus, game.unlocked)])),
    [country, tags, focus, game.unlocked],
  );
  return (
    <section className="tags-page" aria-label={t.tags.title}>
      {(Object.keys(LAYERS) as Layer[]).map((layer) => (
        <section key={layer}>
          <h2>{t.tags.layers[layer].title}</h2>
          <p>{t.tags.layers[layer].rule}</p>
          <ul className="tag-grid">
            {LAYERS[layer].map((tag) => {
              const { all, known, locked } = progress.get(tag)!;
              return (
                <li key={tag}>
                  {/* The page is about the open group. A tag that is not in it shows all its species. */}
                  <button type="button" className={locked || all === 0 ? "grey" : undefined} onClick={() => onTag(tag, all === 0 ? ROOT : focus)}>
                    <span className="sign"><TagIcon tag={tag} />{locked && <TagLock />}</span>
                    <b>{t.tags.names[tag]}{locked && <span className="hidden">, {t.tags.locked}</span>}</b>
                    <small>{all === 0 ? t.tags.nothing : t.outOf(known, all)}</small>
                    {all > 0 && <span className="gauge" aria-hidden="true"><i style={{ width: `${known === 0 ? 0 : Math.max(4, (known / all) * 100)}%` }} /></span>}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </section>
  );
}
