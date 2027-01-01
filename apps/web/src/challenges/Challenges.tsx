import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { commonName } from "../data/country";
import { sizedUrl } from "../data/photos";
import { turn } from "../data/pace";
import type { Game } from "../game/useGame";
import { SpeciesIcon } from "../hex/SpeciesIcon";
import { ONLINE } from "../host";
import { TEXTS, type Texts } from "../text";
import { useApp } from "../ui/app";
import { CHALLENGES, goalsOf, progressOf, readLocalFinds, speciesOf, speciesOnMap, type Challenge, type Found, type Goal, type LocalFind, type Progress } from "./challenges";
import { Badge, type Standing } from "./Badge";
import { ChallengeMap } from "./ChallengeMap";
import { ALL, areaAt, areasOf, kmTo, pathTo, titleOf, type Area, type Mapped } from "./land";
import { keepPlace, keptPlace, knownPlace, locate, mayLocate, searchPlaces, type Place } from "./places";
import { standingFor, useStandings } from "./standings";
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

type Search = { state: "idle" | "locating" | "searching" | "noLocation" | "failed" | "nothing" | "outside" } | { state: "hits"; hits: Place[] };

const MAPPED: readonly Mapped[] = CHALLENGES.map(({ id, icon, border }) => ({
  id, icon, border, title: { en: TEXTS.en.challenges.list[id].title, de: TEXTS.de.challenges.list[id].title },
}));
/** So many challenges of an area show in the list at first. */
const FIRST_LISTED = 20;
/** The progress of so many challenges is read ahead for their badges. Each takes a request. */
const READ_AHEAD = 6;

/** The page of local challenges: a map with their numbers, and the challenges of the area that is open on it. `chart` is the element for the map. */
export function ChallengesPage({ game, chart, onAccounts, ...opens }: { game: Game; chart: HTMLElement | null; onAccounts: () => void } & Opens) {
  const { country, language, t } = useApp();
  const [place, setPlace] = useState(keptPlace);
  const [search, setSearch] = useState<Search>({ state: "idle" });
  const [typed, setTyped] = useState("");
  const areas = useMemo(() => areasOf(MAPPED), []);
  const [open, setOpen] = useState(ALL);
  /** The challenge whose card shows, if that is not the only one in the open area. */
  const [chosen, setChosen] = useState<number | null>(null);
  const [whole, setWhole] = useState(false);
  const { standingOf, report } = useStandings(game.login);
  /** Goes up with every search, so that a late answer to an earlier one does not count. */
  const latest = useRef(0);

  const go = useCallback((area: number) => {
    setOpen(area);
    setChosen(null);
    setWhole(false);
  }, []);
  /** Opens a challenge, and the smallest area that it holds in, if possible within the open one. */
  const show = useCallback((challenge: number) => {
    const holding = areas.filter(({ own }) => own.includes(challenge));
    const within = holding.find(({ index }) => pathTo(areas, index).includes(open)) ?? holding.find(({ index }) => pathTo(areas, open).includes(index)) ?? holding[0];
    if (within) setOpen(within.index);
    setChosen(challenge);
    scrollTo(0, 0);
  }, [areas, open]);

  const choose = (place: Place, move = true) => {
    latest.current++;
    keepPlace(place);
    setPlace(place);
    setTyped("");
    const area = areaAt(areas, place.spot);
    setSearch({ state: area === null ? "outside" : "idle" });
    if (!move || area === null) return;
    const known = MAPPED.findIndex(({ id }) => id === place.challenge);
    if (known >= 0) show(known);
    else go(area);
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
  const here = (move: boolean) => run("locating", async () => {
    const mine = latest.current;
    const found = await locate();
    if (mine === latest.current) choose(found, move);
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

  // Whoever allowed the location before does not have to press anything to see it on the map. A place that was typed stays.
  useEffect(() => {
    if (place && place.name !== null) return;
    let current = true;
    void mayLocate().then((may) => {
      if (current && may) void here(false);
    });
    return () => {
      current = false;
      latest.current++;
    };
  }, []);

  const nameOf = useCallback((target: number): string => {
    if (target < 0) return titleOf(MAPPED[~target]!, language);
    const { kind, id, own } = areas[target]!;
    if (kind === "place") return own.length === 1 ? titleOf(MAPPED[own[0]!]!, language) : t.challenges.count(own.length);
    const area = kind === "all" ? country.file.country : country.areas.find((area) => area.id === id)!;
    return language === "de" ? area.local : area.name;
  }, [areas, country, language, t]);
  const spot = place?.spot ?? null;
  const km = useMemo(() => MAPPED.map((_, challenge) => (spot ? kmTo(areas, challenge, spot) : null)), [areas, spot]);
  const area = areas[open]!;
  const around = pathTo(areas, open).slice(0, -1).flatMap((outer) => areas[outer]!.own);
  const sorted = (challenges: Iterable<number>) => [...challenges].sort((a, b) => (km[a] ?? 0) - (km[b] ?? 0));
  const listed = sorted(area.all);
  const card = chosen ?? (area.kind === "place" && area.own.length === 1 ? area.own[0]! : null);

  const ahead = listed.slice(0, READ_AHEAD).join();
  useEffect(() => {
    if (!ONLINE || !game.login || !ahead) return;
    let current = true;
    void (async () => {
      for (const challenge of ahead.split(",").map((number) => CHALLENGES[Number(number)]!)) {
        const key = `${challenge.id} ${game.login}`;
        if (known.has(key)) continue;
        const finds = await readLocalFinds(challenge, game.login, get).catch(() => null);
        if (!current) return;
        if (!finds) continue;
        known.set(key, finds);
        report(challenge, progressOf(challenge, finds));
      }
    })();
    return () => {
      current = false;
    };
  }, [ahead, game.login, report]);

  /** From one of several challenges back to their list, and from there out of the area. */
  const back = chosen !== null && area.all.size > 1 ? () => setChosen(null) : area.outer !== null ? () => go(area.outer!) : null;
  const busy = search.state === "locating" || search.state === "searching";
  const row = (challenge: number) => (
    <ChallengeRow key={MAPPED[challenge]!.id} challenge={MAPPED[challenge]!} standing={standingOf(MAPPED[challenge]!.id)} where={whereOf(areas, challenge, open).map(nameOf).join(", ")} km={km[challenge]!} onOpen={() => show(challenge)} />
  );
  return (
    <>
      {chart && createPortal(
        <>
          <div className="here">
            {back && (
              <button type="button" className="back" aria-label={t.game.backOut} onClick={back}>
                <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m12.500 4-6 6 6 6" fill="none" stroke="currentColor" strokeWidth="2.800" /></svg>
              </button>
            )}
            <h2>{open === ALL ? t.challenges.title : nameOf(open)}</h2>
            {area.kind !== "place" && <p>{t.challenges.count(area.all.size)}</p>}
          </div>
          <ChallengeMap areas={areas} challenges={MAPPED} nameOf={nameOf} standingOf={(challenge) => standingOf(MAPPED[challenge]!.id)} open={open} onGo={go} onChallenge={show} spot={spot}>
            <button type="button" className="locate" aria-label={t.challenges.locate} aria-busy={search.state === "locating"} disabled={search.state === "locating"} onClick={() => void here(true)}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="6.500" /><circle className="dot" cx="12" cy="12" r="2.200" /><path d="M12 1.500v4M12 18.500v4M1.500 12h4M18.500 12h4" /></svg>
            </button>
          </ChallengeMap>
        </>, chart,
      )}
      <section className="challenges" aria-label={t.challenges.title}>
        {card === null && (
          <form onSubmit={submit}>
            <div className="row">
              <span className="field"><input id="place" type="search" aria-label={t.challenges.type} enterKeyHint="search" placeholder={t.challenges.hint} value={typed} onChange={(event) => setTyped(event.target.value)} autoComplete="off" autoCorrect="off" spellCheck={false} /></span>
              <button type="submit" className="quiet" disabled={!typed.trim() || busy}>{t.challenges.search}</button>
            </div>
          </form>
        )}
        <p role="status">
          {search.state === "locating" && t.challenges.locating}
          {search.state === "searching" && t.challenges.searching}
          {search.state === "noLocation" && t.challenges.noLocation}
          {search.state === "failed" && t.challenges.failed}
          {search.state === "nothing" && t.challenges.noPlace}
          {search.state === "outside" && t.challenges.outside}
        </p>
        {search.state === "hits" && (
          <ul className="hits">
            {search.hits.map((hit) => <li key={`${hit.name} ${hit.spot}`}><button type="button" onClick={() => choose(hit)}>{hit.name}</button></li>)}
          </ul>
        )}
        {card !== null ? (
          <ChallengeCard key={`${MAPPED[card]!.id} ${game.login}`} challenge={CHALLENGES[card]!} km={place?.challenge === CHALLENGES[card]!.id ? null : km[card]!} game={game} onAccounts={onAccounts} onProgress={report} {...opens} />
        ) : (
          <>
            {listed.length > 0 && <ul className="challenge-list">{(whole ? listed : listed.slice(0, FIRST_LISTED)).map(row)}</ul>}
            {listed.length > FIRST_LISTED && !whole && <button type="button" className="quiet" onClick={() => setWhole(true)}>{t.challenges.allSpecies(listed.length)}</button>}
            {listed.length === 0 && <p>{t.challenges.none}</p>}
            {around.length > 0 && <><h3>{t.challenges.around}</h3><ul className="challenge-list">{sorted(around).map(row)}</ul></>}
          </>
        )}
      </section>
    </>
  );
}

/** The areas whose names tell where a challenge holds: the states of a place, as far as they lie in the open area, or the areas that it was made for. */
function whereOf(areas: readonly Area[], challenge: number, open: number): number[] {
  const holding = areas.filter(({ own }) => own.includes(challenge)).map(({ kind, index, outer }) => (kind === "place" ? outer! : index));
  const inside = holding.filter((index) => pathTo(areas, index).includes(open));
  return inside.length > 0 ? inside : holding;
}

/** A challenge in the list, with its badge. */
function ChallengeRow({ challenge, standing, where, km, onOpen }: { challenge: Mapped; standing: Standing; where: string; km: number | null; onOpen: () => void }) {
  const { language, t } = useApp();
  return (
    <li>
      <button type="button" onClick={onOpen}>
        <Badge icon={challenge.icon} standing={standing} />
        <span>
          <b>{titleOf(challenge, language)}</b>
          <small>{where}{km !== null && ` · ${km === 0 ? t.challenges.here : t.challenges.away(Math.max(1, Math.round(km)))}`}</small>
          <small>{t.challenges.standing(standing)}</small>
        </span>
        <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m7.500 4 6 6-6 6" /></svg>
      </button>
    </li>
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
function ChallengeCard({ challenge, km, game, onAccounts, onProgress, ...opens }: {
  challenge: Challenge;
  km: number | null;
  game: Game;
  onAccounts: () => void;
  onProgress: (challenge: Challenge, progress: Progress) => void;
} & Opens) {
  const { t } = useApp();
  const { state, read, progress } = useProgress(challenge, game.login);
  // Before the first answer there is nothing to tell.
  useEffect(() => {
    if (state === "read" && known.has(`${challenge.id} ${game.login}`)) onProgress(challenge, progress);
  }, [state, challenge, game.login, progress, onProgress]);
  const { confirmed, waiting } = progress;
  const { needed } = challenge;
  const text = t.challenges.list[challenge.id];
  const all = goalsOf(challenge).length;
  const share = (count: number) => `${(Math.min(count, needed) / needed) * 100}%`;
  return (
    <article className="challenge">
      <div className="title">
        <Badge icon={challenge.icon} standing={standingFor(challenge, progress)} />
        <h3>{text.title}</h3>
      </div>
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
