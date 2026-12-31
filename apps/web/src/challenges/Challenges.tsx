import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { commonName } from "../data/country";
import { sizedUrl } from "../data/photos";
import { turn } from "../data/pace";
import type { Game } from "../game/useGame";
import { SpeciesIcon } from "../hex/SpeciesIcon";
import { ONLINE } from "../host";
import type { Texts } from "../text";
import { useApp } from "../ui/app";
import { challengesNear, goalsOf, progressOf, readLocalFinds, speciesOf, speciesOnMap, type Challenge, type Found, type Goal, type LocalFind, type Progress } from "./challenges";
import { keepPlace, keptPlace, knownPlace, locate, mayLocate, searchPlaces, type Place } from "./places";
import "./challenges.css";

const get = async (url: string) => {
  await turn();
  return fetch(url, { cache: "no-store" });
};

/** So many species of a goal show at first. */
const FIRST = 12;
/** So many of the player's own finds do. */
const FIRST_OWN = 6;

/** Opens the photo of a species from its icon. */
type OpenPhoto = (species: number, icon: HTMLElement) => void;

interface Opens {
  onPhoto: OpenPhoto;
  /** Opens the card of a species that the player has found, confirmed or not. */
  onSpecies: (species: number) => void;
}

type Search = { state: "idle" | "locating" | "searching" | "noLocation" | "failed" | "nothing" } | { state: "hits"; hits: Place[] };

/** The page that finds out where the player is and shows the challenges there. */
export function ChallengesPage({ game, onAccounts, ...opens }: { game: Game; onAccounts: () => void } & Opens) {
  const { t } = useApp();
  const [place, setPlace] = useState(keptPlace);
  const [search, setSearch] = useState<Search>({ state: "idle" });
  const [typed, setTyped] = useState("");
  /** Goes up with every search, so that a late answer to an earlier one does not count. */
  const latest = useRef(0);

  const choose = (place: Place) => {
    latest.current++;
    keepPlace(place);
    setPlace(place);
    setTyped("");
    setSearch({ state: "idle" });
  };
  const run = async (state: "locating" | "searching", work: () => Promise<void>, failed: Search["state"] & ("noLocation" | "failed")) => {
    const mine = ++latest.current;
    setSearch({ state });
    try {
      await work();
    } catch {
      if (mine === latest.current) setSearch({ state: failed });
    }
  };
  const here = () => run("locating", async () => {
    const mine = latest.current;
    const found = await locate();
    if (mine === latest.current) choose(found);
  }, "noLocation");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!typed.trim()) return;
    const known = knownPlace(typed);
    if (known) return choose(known);
    void run("searching", async () => {
      const mine = latest.current;
      const hits = await searchPlaces(typed, get);
      if (mine === latest.current) setSearch(hits.length > 0 ? { state: "hits", hits } : { state: "nothing" });
    }, "failed");
  };

  // Whoever allowed the location before does not have to press anything. A place that was typed stays.
  useEffect(() => {
    if (place && place.name !== null) return;
    let current = true;
    void mayLocate().then((may) => {
      if (current && may) void here();
    });
    return () => {
      current = false;
      latest.current++;
    };
  }, []);

  const near = place && challengesNear(place.spot);
  const busy = search.state === "locating" || search.state === "searching";
  return (
    <section className="challenges" aria-label={t.challenges.title}>
      <h2>{t.challenges.title}</h2>
      <p>{t.challenges.howTo}</p>
      <button type="button" className={place ? "quiet" : "primary"} disabled={search.state === "locating"} onClick={() => void here()}>
        {search.state === "locating" ? t.challenges.locating : t.challenges.locate}
      </button>
      <form onSubmit={submit}>
        <label htmlFor="place">{t.challenges.type}</label>
        <div className="row">
          <span className="field"><input id="place" type="search" enterKeyHint="search" placeholder={t.challenges.hint} value={typed} onChange={(event) => setTyped(event.target.value)} autoComplete="off" autoCorrect="off" spellCheck={false} /></span>
          <button type="submit" className="quiet" disabled={!typed.trim() || busy}>{t.challenges.search}</button>
        </div>
      </form>
      <p role="status">
        {search.state === "searching" && t.challenges.searching}
        {search.state === "noLocation" && t.challenges.noLocation}
        {search.state === "failed" && t.challenges.failed}
        {search.state === "nothing" && t.challenges.noPlace}
      </p>
      {search.state === "hits" && (
        <ul className="hits">
          {search.hits.map((hit) => <li key={`${hit.name} ${hit.spot}`}><button type="button" onClick={() => choose(hit)}>{hit.name}</button></li>)}
        </ul>
      )}
      {near && (
        <>
          <h3 className="near">{place.name === null ? t.challenges.nearYou : t.challenges.near(place.name)}</h3>
          {near.length === 0 && <p>{t.challenges.none}</p>}
          {near.map(({ challenge, km }) => (
            <ChallengeCard key={`${challenge.id} ${game.login}`} challenge={challenge} km={place.challenge === challenge.id ? null : km} game={game} onAccounts={onAccounts} {...opens} />
          ))}
        </>
      )}
    </section>
  );
}

type Reading = { state: "reading" | "failed" | "read"; finds: readonly LocalFind[] };
const NOTHING: readonly LocalFind[] = [];
/** What was read last, so that coming back to the page does not start with an empty list. */
const known = new Map<string, readonly LocalFind[]>();

/** The finds of a player that count for a challenge. They are read when the page opens and when the player comes back to the app. */
function useProgress(challenge: Challenge, login: string) {
  const key = `${challenge.id} ${login}`;
  const [{ state, finds }, setReading] = useState<Reading>({ state: "read", finds: known.get(key) ?? NOTHING });
  const latest = useRef(0);
  const read = useCallback(async () => {
    if (!ONLINE || !login) return;
    const mine = ++latest.current;
    setReading(({ finds }) => ({ state: "reading", finds }));
    try {
      const finds = await readLocalFinds(challenge, login, get);
      known.set(key, finds);
      if (mine === latest.current) setReading({ state: "read", finds });
    } catch {
      if (mine === latest.current) setReading(({ finds }) => ({ state: "failed", finds }));
    }
  }, [challenge, login, key]);
  useEffect(() => {
    void read();
    const again = () => document.visibilityState === "visible" && void read();
    document.addEventListener("visibilitychange", again);
    return () => {
      latest.current++;
      document.removeEventListener("visibilitychange", again);
    };
  }, [read]);
  return { state, read, progress: useMemo(() => progressOf(challenge, finds), [challenge, finds]) };
}

/** `km` is the distance to the place, or null if it is not known. */
function ChallengeCard({ challenge, km, game, onAccounts, ...opens }: { challenge: Challenge; km: number | null; game: Game; onAccounts: () => void } & Opens) {
  const { t } = useApp();
  const { state, read, progress } = useProgress(challenge, game.login);
  const { confirmed, waiting } = progress;
  const { needed } = challenge;
  const text = t.challenges.list[challenge.id];
  const all = goalsOf(challenge).length;
  const share = (count: number) => `${(Math.min(count, needed) / needed) * 100}%`;
  return (
    <article className="challenge">
      <h3>{text.title}</h3>
      {km !== null && <small>{km === 0 ? t.challenges.inside : t.challenges.away(Math.max(1, Math.round(km)))}</small>}
      <p>{text.about}</p>
      <p className="score"><b>{confirmed >= needed ? t.challenges.done : confirmed + waiting >= needed ? t.challenges.allFound : t.challenges.enough(needed, all)}</b></p>
      <span className="gauge" aria-hidden="true"><i className="waiting" style={{ width: share(confirmed + waiting) }} /><i style={{ width: share(confirmed) }} /></span>
      <ul className="levels-key">
        <li><LevelSign confirmed={false} /><span><b>{t.challenges.waiting(waiting)}</b> {t.challenges.waitingMeans}</span></li>
        <li><LevelSign confirmed /><span><b>{t.challenges.confirmed(confirmed)}</b> {t.challenges.confirmedMeans}</span></li>
      </ul>
      {game.login ? (
        <div className="ways">
          <button type="button" className="quiet" disabled={state === "reading"} onClick={() => void read()}>{state === "reading" ? t.challenges.reading : t.challenges.look}</button>
          <span role="status">{state === "failed" && t.challenges.readFailed}</span>
        </div>
      ) : (
        <div className="ways">
          <p>{t.challenges.noAccount}</p>
          <button type="button" className="quiet" onClick={onAccounts}>{t.accounts.add}</button>
        </div>
      )}
      {challenge.parts.map(({ id, goals }) => (
        <section key={id}>
          <h4>{t.challenges.parts[id]}</h4>
          <ul>{goals.map((goal) => <GoalRow key={goal.id} {...{ challenge, goal, game, progress }} {...opens} />)}</ul>
        </section>
      ))}
      <h4>{t.challenges.tipsTitle}</h4>
      <ul className="tips">{[...text.tips, ...t.challenges.rules].map((tip) => <li key={tip}>{tip}</li>)}</ul>
    </article>
  );
}

/** The sign of a level in the corner of a picture: three dots for a find that waits, and a tick for a confirmed one. */
function LevelSign({ confirmed }: { confirmed: boolean }) {
  return (
    <svg className={confirmed ? "level-sign" : "level-sign waiting"} viewBox="0 0 20 20" aria-hidden="true">
      <circle cx="10" cy="10" r="10" />
      {confirmed ? <path d="m5 10.500 3.500 3.500 6.500-8" /> : <path d="M5.500 10h.01M10 10h.01M14.500 10h.01" />}
    </svg>
  );
}

const levelText = (t: Texts, { confirmed }: Found) => (confirmed ? t.challenges.isConfirmed : t.challenges.isWaiting);

/** The picture of a species with the level of the player's find. A tap opens it on the whole screen. */
function PhotoButton({ species, find, label, onPhoto }: { species: number; find: Found | undefined; label: string; onPhoto: OpenPhoto }) {
  const { t } = useApp();
  return (
    <button type="button" aria-label={[t.challenges.enlarge(label), ...(find ? [levelText(t, find)] : [])].join(", ")} onClick={({ currentTarget }) => onPhoto(species, currentTarget.querySelector<HTMLElement>(".species-icon")!)}>
      <span className="picture"><SpeciesIcon species={species} />{find && <LevelSign confirmed={find.confirmed} />}</span>
    </button>
  );
}

/** All finds of the player for a goal, by species. The name leads to the card of the species, and each find to its page on iNaturalist. */
function OwnFinds({ finds, onSpecies }: { finds: readonly Found[]; onSpecies: (species: number) => void }) {
  const { country, language, t } = useApp();
  const [whole, setWhole] = useState(false);
  if (finds.length === 0) return null;
  const groups = new Map<number, { species: number | null; name: string; finds: Found[] }>();
  for (const find of whole ? finds : finds.slice(0, FIRST_OWN)) {
    const species = speciesOnMap(country, find);
    const key = species ?? -find.taxon.id;
    if (!groups.has(key)) groups.set(key, { species, name: species === null ? find.taxon.name : commonName(country, species, language), finds: [] });
    groups.get(key)!.finds.push(find);
  }
  return (
    <div className="own-finds">
      <h5>{t.challenges.yourFinds(finds.length)}</h5>
      {[...groups].map(([key, { species, name, finds }]) => (
        <div key={key} className="own-species">
          {species === null ? <p className="to-card">{name}</p> : (
            <button type="button" className="to-card" aria-label={t.challenges.toCard(name)} onClick={() => onSpecies(species)}>
              <b>{name}</b>
              <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m7.500 4 6 6-6 6" /></svg>
            </button>
          )}
          <ul className="tiles">
            {finds.map((find) => {
              const day = find.observed_on ? t.challenges.day(find.observed_on) : t.card.noDate;
              return (
                <li key={find.id}>
                  <a href={`https://www.inaturalist.org/observations/${find.id}`} target="_blank" rel="noreferrer" aria-label={[name, day, levelText(t, find)].join(", ")}>
                    <span className="picture">
                      {find.photo ? <img src={sizedUrl(find.photo, "small")} alt="" loading="lazy" decoding="async" /> : <i><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 8v4M6.500 5v10M10 7v6M13.500 3v14M17 8v4" /></svg></i>}
                      <LevelSign confirmed={find.confirmed} />
                    </span>
                    <small>{day}</small>
                  </a>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
      {finds.length > FIRST_OWN && !whole && <button type="button" className="quiet" onClick={() => setWhole(true)}>{t.challenges.allSpecies(finds.length)}</button>}
    </div>
  );
}

function GoalRow({ challenge, goal, game, progress, onPhoto, onSpecies }: { challenge: Challenge; goal: Goal; game: Game; progress: Progress } & Opens) {
  const { country, language, t } = useApp();
  const [open, setOpen] = useState(false);
  const [whole, setWhole] = useState(false);
  const species = useMemo(() => speciesOf(country, goal, challenge.regions.map(game.viewOf)), [country, goal, challenge, game.viewOf]);
  const find = progress.met.get(goal.id);
  const { name, hint } = t.challenges.goals[goal.id];
  return (
    <li>
      <div className="goal">
        <PhotoButton species={country.positionOf.get(goal.picture)!} find={find} label={name} onPhoto={onPhoto} />
        <div>
          <b>{name}</b>
          <p>{hint}</p>
        </div>
      </div>
      <OwnFinds finds={progress.finds.get(goal.id) ?? []} onSpecies={onSpecies} />
      {species.length > 1 && (
        <button type="button" className="unfold" aria-expanded={open} onClick={() => setOpen(!open)}>
          {t.challenges.species(species.length)}
          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m4 7 6 6 6-6" /></svg>
        </button>
      )}
      {open && (
        <>
          <ul className="tiles">
            {(whole ? species : species.slice(0, FIRST)).map((one) => {
              const name = commonName(country, one, language);
              const find = progress.byTaxon.get(country.file.taxa.id[one]!);
              return (
                <li key={one}>
                  <PhotoButton species={one} find={find} label={name} onPhoto={onPhoto} />
                  {find ? <button type="button" className="known" aria-label={t.challenges.toCard(name)} onClick={() => onSpecies(one)}>{name}</button> : <span>{name}</span>}
                </li>
              );
            })}
          </ul>
          {species.length > FIRST && !whole && <button type="button" className="quiet" onClick={() => setWhole(true)}>{t.challenges.allSpecies(species.length)}</button>}
        </>
      )}
    </li>
  );
}
