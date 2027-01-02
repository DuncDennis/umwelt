import { useEffect, useMemo, useState, type ReactNode } from "react";
import { commonName } from "../data/country";
import { sizedUrl } from "../data/photos";
import { Avatar } from "../game/Avatar";
import { useBefriend } from "../game/AccountSheet";
import { sameLogin } from "../game/accounts";
import { MapButton } from "../game/MapButton";
import { Sheet } from "../game/Sheet";
import type { Game } from "../game/useGame";
import { SpeciesIcon } from "../hex/SpeciesIcon";
import { ONLINE, home } from "../host";
import { TagIcon } from "../tags/Tags";
import type { Tag } from "../tags/tags";
import type { Texts } from "../text";
import { useApp } from "../ui/app";
import { isSolved } from "./Badge";
import { bestOf, isTimed, needsOf, pictureOf, say, speciesFor, speciesOf, type Challenge, type Found, type Goal, type Progress, type Reached } from "./challenges";
import { pack, privateLink, publicLink } from "./format";
import type { Site } from "./land";
import { Stage } from "./Stage";
import { isOwn, nameOfGoal, needsText, placeText } from "./words";

/** So many species of a goal show at first, and so many of the player's own finds. Then more with each press. */
const FIRST = 12;
const FIRST_OWN = 6;
const STEP = 60;

/** Opens the photo of a species from its icon. */
export type OpenPhoto = (species: number, icon: HTMLElement) => void;
export interface Opens {
  onPhoto: OpenPhoto;
  /** Opens the card of a species that the player has found, confirmed or not. */
  onSpecies: (species: number) => void;
}

/** The card of a challenge with all that belongs to it, in a frame that turns green with the badge. `site` and `km` are null for one that holds everywhere, or if the player's place is not known. */
export function ChallengeCard({ challenge, site, km, progress, game, state, onMap, onRefresh, onAccounts, onClose, children, ...opens }: {
  challenge: Challenge;
  site: Site | null;
  km: number | null;
  progress: Progress;
  game: Game;
  state: "reading" | "failed" | "read";
  /** Shows its area on the map. */
  onMap: () => void;
  onRefresh: () => void;
  onAccounts: () => void;
  onClose: () => void;
  /** What can be done with the challenge. */
  children: ReactNode;
} & Opens) {
  const { country, language, t } = useApp();
  const { level, levelFound, levels } = progress;
  const areas = site ? site.where : [country.file.country.id];
  const news = level === levels ? t.challenges.done : levelFound > level ? t.challenges.allFound : level > 0 ? t.challenges.reached(level) : null;
  const tips = challenge.tips?.[language] ?? challenge.tips?.en ?? challenge.tips?.de ?? [];
  const next = needsOf(challenge, level).species;
  const title = say(challenge.title, language);
  return (
    <Sheet label={title} className="challenge" frame={isSolved(progress) ? "earned" : "open"} onClose={onClose}>
      <Stage icon={challenge.icon} standing={progress} site={site} />
      <h2>{title}</h2>
      <p className="chips">
        <span>{challenge.secret && <Lock />}{challenge.secret ? t.challenges.secret : t.challenges.shared}</span>
        <span>{site ? placeText(country, language, site) : t.challenges.anywhere}</span>
        {km !== null && <span>{km === 0 ? t.challenges.here : t.challenges.away(Math.max(1, Math.round(km)))}</span>}
      </p>
      {challenge.about && <p>{say(challenge.about, language)}</p>}
      {(challenge.by || challenge.on) && <Maker challenge={challenge} game={game} />}
      {news && <p className="score"><b>{news}</b></p>}
      <ol className="steps">
        {challenge.levels.map((_, i) => (
          <li key={i} className={i < level ? "reached" : i === level ? "next" : ""}>
            <span>{i < level ? <LevelSign confirmed /> : i < levelFound ? <LevelSign confirmed={false} /> : <i>{i + 1}</i>}</span>
            <div>
              {levels > 1 && <b>{t.challenges.level(i + 1)}</b>}
              <p>{needsText(t, challenge, i)}</p>
              {i === level && <Gauge {...progress} />}
            </div>
          </li>
        ))}
      </ol>
      {children}
      {site && <div className="ways"><MapButton onClick={onMap} /></div>}
      {game.login || game.finds.length > 0 ? (
        <ul className="levels-key">
          <li><LevelSign confirmed={false} /><span>{t.challenges.waiting}</span></li>
          <li><LevelSign confirmed /><span>{t.challenges.confirmed}</span></li>
        </ul>
      ) : null}
      {game.login ? (
        <div className="ways">
          <button type="button" className="quiet" disabled={state === "reading"} onClick={onRefresh}>{state === "reading" ? t.challenges.reading : t.challenges.look}</button>
          <span role="status">{state === "failed" && t.challenges.readFailed}</span>
        </div>
      ) : (
        <div className="ways">
          <p>{t.challenges.noAccount}</p>
          <button type="button" className="quiet" onClick={onAccounts}>{t.accounts.add}</button>
        </div>
      )}
      {partsOf(challenge.goals).map(({ part, goals }, i) => (
        <section key={i}>
          {part && <h3>{say(part, language)}</h3>}
          <ul>{goals.map(({ goal, index }) => <GoalRow key={index} {...{ goal, need: next, areas, game }} reached={progress.goals[index]!} {...opens} />)}</ul>
        </section>
      ))}
      <h3>{t.challenges.tipsTitle}</h3>
      <ul className="tips">{[...tips, ...t.challenges.rules, challenge.goals.some(isTimed) ? t.challenges.someTime : t.challenges.anyTime].map((tip) => <li key={tip}>{tip}</li>)}</ul>
    </Sheet>
  );
}

/** Who made it, and when. Whoever made a private one can become a friend, because it names their account on iNaturalist. */
function Maker({ challenge, game }: { challenge: Challenge; game: Game }) {
  const { t } = useApp();
  const { by, on, secret } = challenge;
  const { asked, befriend } = useBefriend(game);
  const own = isOwn(challenge, game.login);
  const day = on && t.challenges.madeOn(on);
  if (!by || !secret) return <small>{[by && t.challenges.made(by), day].filter(Boolean).join(" · ")}</small>;
  const known = game.accounts.find(({ login }) => sameLogin(login, by));
  return (
    <div className="maker">
      <Avatar account={known ?? { login: by, icon: null }} />
      <p>
        <b>{own ? t.challenges.yours : t.challenges.made(by)}</b>
        {day && <small>{day}</small>}
        {known && !own && <small><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m4 10.500 4 4 8-9" /></svg>{t.accounts.isFriend}</small>}
      </p>
      {!known && !own && ONLINE && <button type="button" className="quiet" disabled={asked.state === "asking"} onClick={() => void befriend(by)}>{t.accounts.befriend}</button>}
      {!known && <p role="status">{asked.text}</p>}
    </div>
  );
}

/** Goals in a row with the same heading. */
function partsOf(goals: readonly Goal[]) {
  const parts: { part: Goal["part"]; goals: { goal: Goal; index: number }[] }[] = [];
  goals.forEach((goal, index) => {
    const last = parts.at(-1);
    if (last && JSON.stringify(last.part) === JSON.stringify(goal.part)) last.goals.push({ goal, index });
    else parts.push({ part: goal.part, goals: [{ goal, index }] });
  });
  return parts;
}

export function Gauge({ confirmed, found }: { confirmed: number; found: number }) {
  return <span className="gauge" aria-hidden="true"><i className="waiting" style={{ width: `${found * 100}%` }} /><i style={{ width: `${confirmed * 100}%` }} /></span>;
}

/** The sign of a private challenge. */
export const Lock = () => <svg className="secret" viewBox="0 0 20 20" aria-hidden="true"><path d="M6.500 9V6.500a3.500 3.500 0 0 1 7 0V9" /><rect x="4" y="9" width="12" height="8" rx="1.500" /></svg>;

/** The days of which finds count for a goal, behind a clock. Nothing if all do. */
export function TimeRange({ goal }: { goal: Goal }) {
  const { t } = useApp();
  return isTimed(goal) ? <span className="time-range"><Clock label={t.challenges.onlyFinds} />{t.challenges.range(goal)}</span> : null;
}
export const Clock = ({ label }: { label?: string }) => <svg viewBox="0 0 20 20" {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}><circle cx="10" cy="10" r="7.500" /><path d="M10 5.500V10l3 2" /></svg>;

/** The sign of a level in the corner of a picture: three dots for a find that waits, and a tick for a confirmed one. */
function LevelSign({ confirmed }: { confirmed: boolean }) {
  return (
    <svg className={confirmed ? "level-sign" : "level-sign waiting"} viewBox="0 0 20 20" aria-hidden="true">
      <circle cx="10" cy="10" r="10" />
      {confirmed ? <path d="m5 10.500 3.500 3.500 6.500-8" /> : <path d="M5.500 10h.01M10 10h.01M14.500 10h.01" />}
    </svg>
  );
}

const signText = (t: Texts, { confirmed }: Found) => (confirmed ? t.challenges.isConfirmed : t.challenges.isWaiting);

/** The picture of a species with the level of the player's find. A tap opens it on the whole screen. */
function PhotoButton({ species, find, label, onPhoto }: { species: number; find: Found | undefined; label: string; onPhoto: OpenPhoto }) {
  const { t } = useApp();
  return (
    <button type="button" aria-label={[t.challenges.enlarge(label), ...(find ? [signText(t, find)] : [])].join(", ")} onClick={({ currentTarget }) => onPhoto(species, currentTarget.querySelector<HTMLElement>(".species-icon")!)}>
      <span className="picture"><SpeciesIcon species={species} />{find && <LevelSign confirmed={find.confirmed} />}</span>
    </button>
  );
}

/** All finds of the player for a goal, by species. The name leads to the card of the species, and each find to its page on iNaturalist. */
function OwnFinds({ finds, onSpecies }: { finds: readonly Found[]; onSpecies: (species: number) => void }) {
  const { country, language, t } = useApp();
  const [shown, setShown] = useState(FIRST_OWN);
  if (finds.length === 0) return null;
  const groups = new Map<number, { species: number | null; name: string; finds: Found[] }>();
  for (const find of finds.slice(0, shown)) {
    const key = find.species ?? -find.taxon!.id;
    if (!groups.has(key)) groups.set(key, { species: find.species, name: find.species === null ? find.taxon!.name : commonName(country, find.species, language), finds: [] });
    groups.get(key)!.finds.push(find);
  }
  return (
    <div className="own-finds">
      <h4>{t.challenges.yourFinds(finds.length)}</h4>
      {[...groups].map(([key, { species, name, finds }]) => (
        <div key={key} className="own-species">
          {species === null ? <p className="to-card">{name}</p> : (
            <button type="button" className="to-card" aria-label={t.challenges.toCard(name)} onClick={() => onSpecies(species)}>
              <b>{name}</b>
              <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m7.500 4 6 6-6 6" /></svg>
            </button>
          )}
          <ul className="tiles">
            {finds.map((find, i) => {
              const day = find.on ? t.challenges.day(find.on) : t.card.noDate;
              const picture = (
                <>
                  <span className="picture">
                    {find.photo ? <img src={sizedUrl(find.photo, "small")} alt="" loading="lazy" decoding="async" /> : species !== null && find.id === null ? <SpeciesIcon species={species} /> : <i><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 8v4M6.500 5v10M10 7v6M13.500 3v14M17 8v4" /></svg></i>}
                    <LevelSign confirmed={find.confirmed} />
                  </span>
                  <small>{day}</small>
                </>
              );
              return (
                <li key={find.id ?? i}>
                  {find.id === null ? <span>{picture}</span> : (
                    <a href={`https://www.inaturalist.org/observations/${find.id}`} target="_blank" rel="noreferrer" aria-label={[name, day, signText(t, find)].join(", ")}>{picture}</a>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
      {finds.length > shown && <button type="button" className="quiet" onClick={() => setShown(shown + STEP)}>{t.challenges.more(finds.length - shown)}</button>}
    </div>
  );
}

/** `need` is the number of species that the next level asks for, and `areas` are where the challenge holds. */
function GoalRow({ goal, need, areas, reached, game, onPhoto, onSpecies }: { goal: Goal; need: number; areas: readonly string[]; reached: Reached; game: Game } & Opens) {
  const { country, tags, language, t } = useApp();
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState(FIRST);
  const count = speciesFor(country, tags, goal).size;
  const species = useMemo(() => (open ? speciesOf(country, tags, goal, areas.map(game.viewOf)) : []), [open, country, tags, goal, areas, game.viewOf]);
  const best = useMemo(() => bestOf(reached.finds), [reached]);
  const picture = pictureOf(country, game.viewOf(country.file.country.id), goal);
  const name = nameOfGoal(country, language, t, goal);
  const first = [...best.values()].find(({ confirmed }) => confirmed) ?? [...best.values()][0];
  const [tag] = goal.tags ?? [];
  const waiting = reached.found - reached.confirmed;
  const have = reached.each?.filter(({ confirmed }) => confirmed >= need).length;
  const isMet = reached.confirmed >= need;
  return (
    <li className={isMet ? "met" : undefined}>
      <div className="goal">
        {picture !== null ? <PhotoButton species={picture} find={first} label={name} onPhoto={onPhoto} />
          : tag ? <span className="picture"><TagIcon tag={tag as Tag} />{isMet ? <LevelSign confirmed /> : reached.found >= need && <LevelSign confirmed={false} />}</span> : <span />}
        <div>
          <b>{name}</b>
          <TimeRange goal={goal} />
          {goal.hint && <p>{say(goal.hint, language)}</p>}
          {goal.each && <p>{t.challenges.each[goal.each]}</p>}
          {reached.each ? <p className="tally">{t.challenges[goal.each === "role" ? "eachPart" : "eachHabitat"](have!, reached.each.length)}</p>
            : (need > 1 || reached.confirmed > 1) && (
              <>
                <p className="tally">{isMet ? t.challenges.builder.allOf(reached.confirmed) : t.challenges.part(reached.confirmed, need)}{waiting > 0 && <small> {t.challenges.plusWaiting(waiting)}</small>}</p>
                <Gauge confirmed={Math.min(1, reached.confirmed / need)} found={Math.min(1, reached.found / need)} />
              </>
            )}
        </div>
      </div>
      {reached.each && (
        <ul className="each">
          {reached.each.map(({ tag, found, confirmed }) => (
            <li key={tag} className={confirmed >= need ? "met" : undefined}>
              <span className="picture"><TagIcon tag={tag} />{confirmed >= need ? <LevelSign confirmed /> : found >= need && <LevelSign confirmed={false} />}</span>
              <small>{t.tags.names[tag]}</small>
            </li>
          ))}
        </ul>
      )}
      <OwnFinds finds={reached.finds} onSpecies={onSpecies} />
      {count > 1 && (
        <button type="button" className="unfold" aria-expanded={open} onClick={() => setOpen(!open)}>
          {t.challenges.species(count)}
          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m4 7 6 6 6-6" /></svg>
        </button>
      )}
      {open && (
        <>
          <ul className="tiles">
            {species.slice(0, shown).map((one) => {
              const name = commonName(country, one, language);
              const find = best.get(one);
              return (
                <li key={one}>
                  <PhotoButton species={one} find={find} label={name} onPhoto={onPhoto} />
                  {find ? <button type="button" className="known" aria-label={t.challenges.toCard(name)} onClick={() => onSpecies(one)}>{name}</button> : <span>{name}</span>}
                </li>
              );
            })}
          </ul>
          {species.length > shown && <button type="button" className="quiet" onClick={() => setShown(shown + STEP)}>{t.challenges.more(species.length - shown)}</button>}
        </>
      )}
    </li>
  );
}

/** An arrow out of a box, a pencil, a bin, a bookmark and a tick. */
const DEEDS = {
  share: "M6.500 8H4v9h12V8h-2.500M10 12.500V2.500M6.500 6 10 2.500 13.500 6",
  change: "m3.500 16.500.9-3.900 9.300-9.300 3 3-9.300 9.300ZM11.500 5.500l3 3",
  remove: "M3 5.500h14M8 5V3h4v2M5 5.500 6 17h8l1-11.500M8.500 8.500v5.500M11.500 8.500v5.500",
  keep: "M5.500 3h9v14.500L10 14l-4.500 3.500Z",
  done: "m4 10.500 4 4 8-9",
};

/** What stands in a button of the row below a challenge: an icon on a long hexagon, and its name below. */
export const Deed = ({ icon, children }: { icon: keyof typeof DEEDS; children: ReactNode }) => (
  <>
    <i><svg viewBox="0 0 20 20" aria-hidden="true"><path d={DEEDS[icon]} /></svg></i>
    <span>{children}</span>
  </>
);

/** Passes a link on, with the sheet of the device or else through the clipboard. Where neither works, the link shows. As a `deed` it has an icon. */
export function Share({ link, title, label, className = "quiet", deed = false }: { link: string | null; title: string; label: string; className?: string; deed?: boolean }) {
  const { t } = useApp();
  const [state, setState] = useState<"idle" | "copied" | "shown">("idle");
  useEffect(() => setState("idle"), [link]);
  const share = async () => {
    if (!link) return;
    try {
      if (navigator.share && matchMedia("(pointer: coarse)").matches) return await navigator.share({ title, url: link });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
    }
    try {
      await navigator.clipboard.writeText(link);
      setState("copied");
    } catch {
      setState("shown");
    }
  };
  const text = state === "copied" ? t.challenges.copied : label;
  return (
    <>
      <button type="button" className={className} disabled={!link} onClick={() => void share()}>{deed ? <Deed icon={state === "copied" ? "done" : "share"}>{text}</Deed> : text}</button>
      {state === "shown" && link && (
        <label className="by-hand">{t.challenges.copyByHand}<span className="field"><input readOnly value={link} onFocus={({ currentTarget }) => currentTarget.select()} /></span></label>
      )}
    </>
  );
}

/** The link to a challenge. One to a private challenge takes a moment, because it holds all of it. */
export function useLink(challenges: readonly Challenge[]): string | null {
  const [link, setLink] = useState<string | null>(null);
  useEffect(() => {
    let current = true;
    const [first] = challenges;
    setLink(first && !first.secret ? publicLink(home(), first.id) : null);
    if (first?.secret) {
      void Promise.all(challenges.map(({ id: _, secret: __, ...file }) => pack(file))).then((codes) => current && setLink(privateLink(home(), codes)));
    }
    return () => {
      current = false;
    };
  }, [challenges]);
  return link;
}
