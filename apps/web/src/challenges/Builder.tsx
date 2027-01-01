import { useEffect, useMemo, useState, type ReactNode } from "react";
import { commonName, type Country, type Language } from "../data/country";
import type { Game } from "../game/useGame";
import { TAGS, type Tag } from "../tags/tags";
import { useApp } from "../ui/app";
import { Badge, DRAWINGS, NOT_STARTED, drawingOf, iconOf } from "./Badge";
import { say, speciesFor, type Challenge, type Goal, type Spot } from "./challenges";
import { MOST, readFile, type ChallengeFile, type LevelFile } from "./format";
import { LANDS, spotAt, type Box } from "./land";
import { nameOfArea, nameOfGoal, needsText } from "./words";

/** A challenge while the player is still making it. */
export interface Draft {
  title: string;
  about: string;
  /** Null while the first goal gives the picture. */
  icon: string | null;
  where: "anywhere" | "region" | "circle" | "border";
  regions: string[];
  spot: Spot | null;
  km: number;
  goals: Goal[];
  levels: LevelFile[];
  /** The challenge that this one is a copy of. */
  from: Challenge | null;
}
export const EMPTY: Draft = { title: "", about: "", icon: null, where: "anywhere", regions: [], spot: null, km: 10, goals: [], levels: [{}], from: null };

/** A copy has its texts in one language, which is the one in which the player changes them. */
export const draftOf = (challenge: Challenge, language: Language): Draft => ({
  title: say(challenge.title, language), about: challenge.about ? say(challenge.about, language) : "", icon: challenge.icon,
  where: challenge.border ? "border" : challenge.circle ? "circle" : challenge.regions ? "region" : "anywhere",
  regions: challenge.regions ?? [], spot: challenge.circle ? [challenge.circle[0], challenge.circle[1]] : null, km: challenge.circle?.[2] ?? EMPTY.km,
  goals: challenge.goals, levels: challenge.levels, from: challenge,
});

export const iconOfDraft = (country: Country, { icon, goals }: Pick<Draft, "icon" | "goals">): string => {
  if (icon) return icon;
  const [first] = goals;
  const taxon = first?.taxa && country.positionOf.get(first.taxa[0]!);
  return taxon !== undefined ? drawingOf(country, taxon) : first?.tags?.[0] ?? "tree";
};

/** Where it holds, or null while that is still missing. */
export function placeOf({ where, regions, spot, km, from }: Draft): Pick<ChallengeFile, "border" | "circle" | "regions"> | null {
  if (where === "region") return regions.length > 0 ? { regions } : null;
  if (where === "circle") return spot ? { circle: [spot[0], spot[1], km] } : null;
  return where === "border" ? { border: from!.border! } : {};
}

/** The file, or null while something is missing or a level is not harder than the one before. */
export function fileOf(country: Country, draft: Draft): ChallengeFile | null {
  const place = placeOf(draft);
  if (!place) return null;
  const tips = draft.from?.tips;
  try {
    return readFile({
      format: 1, title: draft.title, ...(draft.about.trim() && { about: draft.about }), ...(tips && { tips }), icon: iconOfDraft(country, draft), ...place, levels: draft.levels, goals: draft.goals,
    });
  } catch {
    return null;
  }
}

const KM = [1, 2, 5, 10, 15, 25, 50, 100, 200, 300];
const COUNTS = [1, 2, 3, 4, 5, 6, 7, 8, 10, 12, 15, 20, 25, 30, 40, 50, 75, 100, 150, 200, 300, 400, 500, 750, 1000, 1500, 2000];
const HITS = 8;
/** "Spitz-Ahorn" and "Spitzahorn" are the same tree. */
const plain = (text: string) => text.toLowerCase().replace(/[^\p{L}]/gu, "");

/** The form for a challenge of one's own. `view` is the part of Central Europe on the map, and `finder` the search for a place on it. */
export function Builder({ draft, game, view, finder, onDraft, onSave, onCancel }: {
  draft: Draft;
  game: Game;
  view: Box | null;
  finder: ReactNode;
  onDraft: (draft: Draft) => void;
  onSave: (file: ChallengeFile) => void;
  onCancel: () => void;
}) {
  const { country, tags, language, t } = useApp();
  const b = t.challenges.builder;
  const [picking, setPicking] = useState(false);
  const change = (part: Partial<Draft>) => onDraft({ ...draft, ...part });
  const { title, about, where, regions, spot, km, goals, levels, from } = draft;
  const icon = iconOfDraft(country, draft);
  const file = fileOf(country, draft);

  // The circle follows the middle of the map.
  useEffect(() => {
    if (where !== "circle" || !view) return;
    const [lat, lon] = spotAt({ x: (view.left + view.right) / 2, y: (view.top + view.bottom) / 2 }).map((one) => Math.round(one * 1e4) / 1e4) as [number, number];
    if (spot?.[0] !== lat || spot[1] !== lon) change({ spot: [lat, lon] });
  }, [view, where]);

  const sizes = goals.map((goal) => speciesFor(country, tags, goal).size).sort((a, b) => b - a);
  /** Levels are changed together, so that one never asks for more goals than there are. */
  const setLevel = (level: number, next: LevelFile) => change({ levels: levels.map((one, i) => (i === level ? next : one)) });
  const setGoals = (goals: Goal[]) => change({
    goals, levels: levels.map(({ goals: needed, ...level }) => ({ ...level, ...(needed !== undefined && needed < goals.length && { goals: needed }) })),
  });
  const isHarder = levels.every((level, i) => {
    const before = levels[i - 1];
    const needs = ({ goals: needed = goals.length, species = 1 }: LevelFile) => [needed, species] as const;
    if (!before) return true;
    const [[g, s], [h, r]] = [needs(level), needs(before)];
    return g >= h && s >= r && (g > h || s > r);
  });
  const last = levels.at(-1)!;
  const places = (["anywhere", "region", "circle", "border"] as const).filter((one) => one !== "border" || from?.border);

  return (
    <form className="builder" onSubmit={(event) => {
      event.preventDefault();
      if (file) onSave(file);
    }}>
      <div className="title">
        <Badge icon={icon} standing={{ ...NOT_STARTED, confirmed: 1, found: 1, level: levels.length, levels: levels.length }} />
        <div>
          <h3>{title.trim() || (from ? b.changing : b.title)}</h3>
          <button type="button" className="link" aria-expanded={picking} onClick={() => setPicking(!picking)}>{picking ? b.fewer : b.icons}</button>
        </div>
      </div>
      {from && <p className="note">{b.changingHint}</p>}
      {picking && (
        <ul className="drawings">
          {DRAWINGS.map((name) => <li key={name}><button type="button" aria-label={name} aria-pressed={name === icon} onClick={() => change({ icon: name })}><img src={iconOf(name)} alt="" loading="lazy" draggable={false} /></button></li>)}
        </ul>
      )}

      <label>{b.name}<span className="field"><input value={title} maxLength={MOST.title} placeholder={b.nameHint} onChange={(event) => change({ title: event.target.value })} autoComplete="off" /></span></label>
      <h4>{b.where}</h4>
      <div className="switch" role="group" aria-label={b.where}>
        {places.map((one) => <button key={one} type="button" aria-pressed={where === one} onClick={() => change({ where: one })}>{b.places[one]}</button>)}
      </div>
      {where === "region" && (
        <label>{b.region}
          <span className="field">
            <select value={regions.join(" ")} onChange={(event) => change({ regions: event.target.value.split(" ").filter(Boolean) })}>
              {regions.length !== 1 && <option value={regions.join(" ")}>{regions.length === 0 ? "…" : regions.map((id) => nameOfArea(country, language, id)).join(", ")}</option>}
              {LANDS.filter(({ kind }) => kind === "country").map(({ id }) => {
                const states = LANDS.filter((land) => land.id.startsWith(`${id}-`)).map(({ id }) => ({ id, name: nameOfArea(country, language, id) })).sort((a, b) => a.name.localeCompare(b.name, language));
                const name = nameOfArea(country, language, id);
                return states.length === 0 ? <option key={id} value={id}>{name}</option> : (
                  <optgroup key={id} label={name}>
                    <option value={id}>{name}</option>
                    {states.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
                  </optgroup>
                );
              })}
            </select>
          </span>
        </label>
      )}
      {where === "circle" && (
        <>
          <p className="note">{b.moveMap}</p>
          {finder}
          <Stepper label={b.radius(km)} value={km} steps={KM} hidden onChange={(km) => change({ km })} />
        </>
      )}

      <h4>{b.goals}</h4>
      {goals.length === 0 && <p>{b.goalsHint}</p>}
      {goals.length > 0 && (
        <ul className="picked">
          {goals.map((goal, i) => {
            const name = nameOfGoal(country, language, t, goal);
            return (
              <li key={`${i} ${name}`}>
                <img src={iconOf(iconOfDraft(country, { icon: null, goals: [goal] }))} alt="" />
                <span><b>{name}</b><small>{b.allOf(speciesFor(country, tags, goal).size)}</small></span>
                <button type="button" className="tool" aria-label={b.drop(name)} onClick={() => setGoals(goals.filter((one) => one !== goal))}>
                  <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m5 5 10 10M15 5 5 15" /></svg>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {goals.length < MOST.goals && <GoalSearch game={game} taken={goals} onPick={(goal) => setGoals([...goals, goal])} />}

      <h4>{b.levels}</h4>
      {levels.map((level, i) => {
        const needed = level.goals ?? goals.length;
        const { species = 1 } = level;
        const most = sizes[Math.max(0, needed - 1)] ?? 1;
        return (
          <fieldset key={i}>
            <legend>{b.level(i + 1)}{goals.length > 0 && <small>{needsText(t, { goals, levels }, i)}</small>}</legend>
            {goals.length > 1 && (
              <Stepper label={b.goalsNeeded} value={needed} steps={goals.map((_, i) => i + 1)} onChange={(value) => setLevel(i, { ...(value < goals.length && { goals: value }), ...(species > 1 && { species }) })} />
            )}
            <Stepper label={goals.length > 1 ? b.speciesNeeded : b.speciesOnly} value={species} steps={COUNTS.filter((count) => count <= most)} onChange={(value) => setLevel(i, { ...(level.goals !== undefined && { goals: level.goals }), ...(value > 1 && { species: value }) })} />
            {i > 0 && i === levels.length - 1 && <button type="button" className="link" onClick={() => change({ levels: levels.slice(0, -1) })}>{b.dropLevel(i + 1)}</button>}
          </fieldset>
        );
      })}
      {!isHarder && <p className="note" role="status">{b.tooEasy}</p>}
      {levels.length < MOST.levels && goals.length > 0 && (
        <button type="button" className="quiet" onClick={() => change({ levels: [...levels, { ...last, species: COUNTS.find((count) => count >= (last.species ?? 1) * 3)! }] })}>{b.addLevel}</button>
      )}

      <label className="last">{b.about}<textarea value={about} maxLength={MOST.about} rows={3} placeholder={b.aboutHint} onChange={(event) => change({ about: event.target.value })} /></label>

      {!file && isHarder && <p className="note" role="status">{where === "circle" && !spot ? b.moveMap : b.missing}</p>}
      <div className="ends">
        <button type="submit" className="primary" disabled={!file}>{b.save}</button>
        <button type="button" className="quiet" onClick={onCancel}>{b.cancel}</button>
      </div>
    </form>
  );
}

/** A number between two buttons. `hidden` leaves it out if the label says it already. */
function Stepper({ label, value, steps, hidden, onChange }: { label: string; value: number; steps: readonly number[]; hidden?: boolean; onChange: (value: number) => void }) {
  const { t } = useApp();
  const [less, more] = [steps.findLast((step) => step < value), steps.find((step) => step > value)];
  return (
    <div className="stepper" role="group" aria-label={label}>
      <span>{label}</span>
      <button type="button" aria-label={t.challenges.builder.less} disabled={less === undefined} onClick={() => onChange(less!)}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h12" /></svg></button>
      {!hidden && <output>{value}</output>}
      <button type="button" aria-label={t.challenges.builder.more} disabled={more === undefined} onClick={() => onChange(more!)}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h12M10 4v12" /></svg></button>
    </div>
  );
}

/** Finds species, groups and tags by name. */
function GoalSearch({ game, taken, onPick }: { game: Game; taken: readonly Goal[]; onPick: (goal: Goal) => void }) {
  const { country, tags, language, t } = useApp();
  const b = t.challenges.builder;
  const whole = game.viewOf(country.file.country.id);
  const [query, setQuery] = useState("");
  const wanted = plain(query);
  const asked = wanted.length >= 2;
  const hits = useMemo((): Goal[] => {
    if (!asked) return [];
    const { id, en, de, name, rank } = country.file.taxa;
    const own = TAGS.filter((tag) => plain(t.tags.names[tag]).includes(wanted));
    const found: { taxon: number; starts: boolean }[] = [];
    for (let taxon = 0; taxon < country.size; taxon++) {
      if (!whole.records[taxon]) continue;
      const names = [en[taxon]!, de[taxon]!, name[taxon]!].map(plain).filter((name) => name.includes(wanted));
      if (names.length > 0) found.push({ taxon, starts: names.some((name) => name.startsWith(wanted)) });
    }
    found.sort((a, b) => Number(b.starts) - Number(a.starts) || rank[a.taxon]! - rank[b.taxon]! || whole.records[b.taxon]! - whole.records[a.taxon]!);
    return [...own.map((tag): Goal => ({ tags: [tag] })), ...found.map(({ taxon }): Goal => ({ taxa: [id[taxon]!] }))].slice(0, HITS);
  }, [asked, wanted, country, whole, t]);
  const keys = new Set(taken.map((goal) => JSON.stringify(goal)));
  return (
    <div className="goal-search">
      <label>{b.find}<span className="field"><input type="search" placeholder={b.findHint} value={query} onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => event.key === "Enter" && event.preventDefault()} autoComplete="off" autoCorrect="off" spellCheck={false} /></span></label>
      <p role="status">{asked && hits.length === 0 && b.noHit}</p>
      <ul className="hits">
        {hits.filter((goal) => !keys.has(JSON.stringify(goal))).map((goal) => {
          const taxon = goal.taxa && country.positionOf.get(goal.taxa[0]!);
          const tag = goal.tags?.[0] as Tag | undefined;
          const name = taxon !== undefined ? commonName(country, taxon, language) : t.tags.names[tag!];
          const count = speciesFor(country, tags, goal).size;
          return (
            <li key={JSON.stringify(goal)}>
              <button type="button" onClick={() => {
                onPick(goal);
                setQuery("");
              }}>
                <img src={iconOf(iconOfDraft(country, { icon: null, goals: [goal] }))} alt="" />
                <span>{name} <small>{taxon === undefined ? t.tags.title : country.file.taxa.name[taxon]}{count > 1 && ` · ${b.allOf(count)}`}</small></span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
