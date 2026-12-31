import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { turn } from "../data/pace";
import type { Game } from "../game/useGame";
import { SpeciesIcon } from "../hex/SpeciesIcon";
import { ONLINE } from "../host";
import { useApp } from "../ui/app";
import { challengesNear, goalsOf, metBy, readLocalFinds, type Challenge, type GoalId, type LocalFind } from "./challenges";
import { keepPlace, keptPlace, knownPlace, locate, mayLocate, searchPlaces, type Place } from "./places";
import "./challenges.css";

const get = async (url: string) => {
  await turn();
  return fetch(url, { cache: "no-store" });
};

type Search = { state: "idle" | "locating" | "searching" | "noLocation" | "failed" | "nothing" } | { state: "hits"; hits: Place[] };

/** The page that finds out where the player is and shows the challenges there. */
export function ChallengesPage({ game, onAccounts }: { game: Game; onAccounts: () => void }) {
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
            <ChallengeCard key={`${challenge.id} ${game.login}`} challenge={challenge} km={place.challenge === challenge.id ? null : km} login={game.login} onAccounts={onAccounts} />
          ))}
        </>
      )}
    </section>
  );
}

type Progress = { state: "reading" | "failed" | "read"; met: ReadonlyMap<GoalId, LocalFind> };
const NOTHING: ReadonlyMap<GoalId, LocalFind> = new Map();
/** What was read last, so that coming back to the page does not start with an empty list. */
const known = new Map<string, ReadonlyMap<GoalId, LocalFind>>();

/** The finds of a player that count for a challenge. They are read when the page opens and when the player comes back to the app. */
function useProgress(challenge: Challenge, login: string) {
  const key = `${challenge.id} ${login}`;
  const [progress, setProgress] = useState<Progress>({ state: "read", met: known.get(key) ?? NOTHING });
  const latest = useRef(0);
  const read = useCallback(async () => {
    if (!ONLINE || !login) return;
    const mine = ++latest.current;
    setProgress(({ met }) => ({ state: "reading", met }));
    try {
      const met = metBy(challenge, await readLocalFinds(challenge, login, get));
      known.set(key, met);
      if (mine === latest.current) setProgress({ state: "read", met });
    } catch {
      if (mine === latest.current) setProgress(({ met }) => ({ state: "failed", met }));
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
  return { ...progress, read };
}

/** `km` is the distance to the place, or null if it is not known. */
function ChallengeCard({ challenge, km, login, onAccounts }: { challenge: Challenge; km: number | null; login: string; onAccounts: () => void }) {
  const { country, t } = useApp();
  const { state, met, read } = useProgress(challenge, login);
  const text = t.challenges.list[challenge.id];
  const all = goalsOf(challenge).length;
  const done = met.size >= challenge.needed;
  return (
    <article className="challenge">
      <h3>{text.title}</h3>
      {km !== null && <small>{km === 0 ? t.challenges.inside : t.challenges.away(Math.max(1, Math.round(km)))}</small>}
      <p>{text.about}</p>
      <p className="score"><b>{t.challenges.score(met.size, all, challenge.needed)}</b>{done && <> · {t.challenges.done}</>}</p>
      <span className="gauge" aria-hidden="true"><i style={{ width: `${Math.min(1, met.size / challenge.needed) * 100}%` }} /></span>
      {login ? (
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
          <ul>
            {goals.map((goal) => {
              const find = met.get(goal.id);
              const { name, hint } = t.challenges.goals[goal.id];
              return (
                <li key={goal.id} className={find ? "met" : undefined}>
                  <span className="picture">
                    <SpeciesIcon species={country.positionOf.get(goal.picture)!} />
                    {find && <svg className="tick" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="10" /><path d="m5 10.500 3.500 3.500 6.500-8" /></svg>}
                  </span>
                  <div>
                    <b>{name}</b>
                    {find
                      ? <a href={`https://www.inaturalist.org/observations/${find.id}`} target="_blank" rel="noreferrer">{t.challenges.yourFind}</a>
                      : <p>{hint}</p>}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      <h4>{t.challenges.tipsTitle}</h4>
      <ul className="tips">{[...text.tips, t.challenges.counts(challenge.needed, all)].map((tip) => <li key={tip}>{tip}</li>)}</ul>
    </article>
  );
}
