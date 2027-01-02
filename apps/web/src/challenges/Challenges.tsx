import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { turn } from "../data/pace";
import { closeSheet } from "../game/Sheet";
import { today, type Game } from "../game/useGame";
import { useApp } from "../ui/app";
import { useKept } from "../ui/kept";
import { jumpToTop } from "../ui/scroll";
import { Badge, NOT_STARTED, isSolved } from "./Badge";
import { Builder, EMPTY, draftOf, iconOfDraft, placeOf, type Draft } from "./Builder";
import { ChallengeMap, type Wish } from "./ChallengeMap";
import { ChallengeCard, Deed, Lock, Share, useLink, type Opens } from "./Detail";
import { isLocal, progressOf, say, type Challenge, type Progress, type Spot } from "./challenges";
import { idOf, readLink, type ChallengeFile } from "./format";
import { isCovered, isIn, kmTo, sitesOf, type Box, type Mapped } from "./land";
import { keepPlace, keptPlace, knownPlace, locate, mayLocate, searchPlaces, type Place } from "./places";
import { useRemoving, type Removing } from "./removing";
import { openCodes, secretOf, signed, useShelf } from "./shelf";
import { useFinds } from "./useFinds";
import { isOwn, needsText, placeText } from "./words";
import "./challenges.css";

const get = async (url: string) => {
  await turn();
  return fetch(url, { cache: "no-store" });
};

type Search = { state: "idle" | "locating" | "searching" | "noLocation" | "failed" | "nothing" | "outside" } | { state: "hits"; hits: Place[] };
const VIEWS = ["everywhere", "local", "secret"] as const;
type View = (typeof VIEWS)[number];
/** So many challenges show at first, and so many badges beside the score. */
const FIRST = 24;
const SHOWN_BADGES = 12;

/** What the player is making stays until the page closes, also during a look at another page. */
let unfinished: Draft | null = null;

/** The address of the page keeps a link until the player has dealt with it, so that loading the page again brings it back. */
const forgetLink = () => void (readLink(location.hash) && history.replaceState(null, "", "#challenges"));

/** The page of challenges: those that hold everywhere, the local ones with their map, and the private ones. `chart` is the element for the map. */
export function ChallengesPage({ game, chart, onCard, onAccounts, ...opens }: {
  game: Game;
  chart: HTMLElement | null;
  /** The card of a challenge has opened or closed. */
  onCard: (open: boolean) => void;
  onAccounts: () => void;
} & Opens) {
  const { country, tags, language, t } = useApp();
  const { shared, secret, keep, drop } = useShelf();
  const { finds, state, refresh } = useFinds(country, game);
  const [view, setView] = useKept<View>("challenges.view", "everywhere");
  /** The id of the challenge whose card is open. It waits below the form for a copy of it. */
  const [chosen, setChosen] = useState<string | null>(null);
  /** The id of the challenge that is lit up on the map. */
  const [lit, setLit] = useKept<string | null>("challenges.lit", null);
  /** A private challenge from a link that is not kept on this device. */
  const [guest, setGuest] = useState<Challenge | null>(null);
  const [draft, setDraft] = useKept<Draft | null>("challenges.draft", null);
  const [notice, setNotice] = useState<string | null>(null);

  const all = useMemo(() => [...shared, ...secret, ...(guest && !secret.some(({ id }) => id === guest.id) ? [guest] : [])], [shared, secret, guest]);
  const progress = useMemo(() => new Map(all.map((challenge) => [challenge.id, progressOf(country, tags, challenge, finds)])), [all, country, tags, finds]);
  const shown = all.find(({ id }) => id === chosen) ?? null;
  const hasCard = shown !== null && draft === null;
  useEffect(() => {
    if (!hasCard) return;
    onCard(true);
    return () => onCard(false);
  }, [hasCard, onCard]);

  const local = useMemo(() => all.filter(isLocal), [all]);
  const place = useMemo(() => draft && placeOf(draft), [draft]);
  const drawn = draft && iconOfDraft(country, draft);
  /** The challenges on the map. The one that the player is making is the last of them. */
  const mapped = useMemo((): readonly Mapped[] => (place && isLocal(place) && drawn ? [...local, { id: "draft", title: draft!.title || t.challenges.builder.title, icon: drawn, ...place }] : local),
    [local, place && JSON.stringify(place), drawn, draft?.title, t]);
  const sites = useMemo(() => sitesOf(mapped), [mapped]);
  const litOnMap = mapped.findIndex(({ id }) => id === (draft ? "draft" : lit));

  /** The part of Central Europe on the map, or null for all of it. */
  const [seen, setSeen] = useKept<Box | null>("challenges.seen", null);
  const [wish, setWish] = useState<Wish | null>(null);
  const [near, setNear] = useState(keptPlace);
  const [search, setSearch] = useState<Search>({ state: "idle" });
  const [typed, setTyped] = useState("");
  /** Goes up with every search, so that a late answer to an earlier one does not count. */
  const latest = useRef(0);

  const top = useRef<HTMLElement>(null);
  const toTop = () => top.current && jumpToTop(top.current);
  const show = useCallback((id: string) => {
    setNotice(null);
    setDraft(null);
    setChosen(id);
  }, []);
  const leave = () => {
    forgetLink();
    setChosen(null);
    setGuest(null);
  };
  /** What follows once the card has slid out of sight. Otherwise that is just the page below it. */
  const next = useRef<(() => void) | null>(null);
  const after = (button: Element, then: () => void) => {
    next.current = then;
    void closeSheet(button);
  };
  const closed = () => {
    const then = next.current ?? leave;
    next.current = null;
    then();
  };
  const turnTo = (view: View) => {
    setView(view);
    setLit(null);
    setNotice(null);
  };
  /** Shows the area of a local challenge on the map. */
  const showOnMap = (id: string) => {
    setView("local");
    setLit(id);
    setWish({ to: "challenge", challenge: local.findIndex((one) => one.id === id) });
    toTop();
  };

  // A link leads to a public challenge by its name, and holds private ones as a whole.
  const follow = async (link: string): Promise<boolean> => {
    const linked = readLink(link);
    if (!linked) return false;
    if ("id" in linked) {
      if (all.some(({ id }) => id === linked.id)) {
        if (local.some(({ id }) => id === linked.id)) showOnMap(linked.id);
        show(linked.id);
      } else setNotice(t.challenges.unknownLink);
      return true;
    }
    try {
      const files = await openCodes(linked.codes);
      const first = secretOf(files[0]!);
      if (files.length === 1) {
        setGuest(first);
        show(first.id);
      } else {
        keep(files);
        forgetLink();
        setChosen(null);
        setView("secret");
        setNotice(t.challenges.added(files.length));
      }
    } catch {
      setNotice(t.challenges.badLink);
    }
    return true;
  };
  const latestFollow = useRef(follow);
  latestFollow.current = follow;
  useEffect(() => {
    const arrive = () => {
      if (readLink(location.hash)) void latestFollow.current(location.hash);
    };
    arrive();
    addEventListener("hashchange", arrive);
    return () => removeEventListener("hashchange", arrive);
  }, []);

  const choose = (place: Place, move = true) => {
    latest.current++;
    keepPlace(place);
    setNear(place);
    setTyped("");
    const covered = isCovered(place.spot);
    setSearch({ state: covered ? "idle" : "outside" });
    if (!move || !covered) return;
    if (!draft && place.challenge) {
      showOnMap(place.challenge);
      return show(place.challenge);
    }
    setLit(null);
    setWish({ to: "spot", spot: place.spot });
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
  const look = () => {
    if (!typed.trim()) return;
    const known = knownPlace(typed, local);
    if (known) return choose(known);
    void run("searching", async () => {
      const mine = latest.current;
      const hits = await searchPlaces(typed, get);
      if (mine === latest.current) setSearch(hits.length > 0 ? { state: "hits", hits } : { state: "nothing" });
    }, "failed");
  };
  // Whoever allowed the location before does not have to press anything to see it on the map. A place that was typed stays.
  useEffect(() => {
    if (near && near.name !== null) return;
    let current = true;
    void mayLocate().then((may) => {
      if (current && may) void here(false);
    });
    return () => {
      current = false;
      latest.current++;
    };
  }, []);

  const change = (next: Draft | null) => {
    unfinished = next;
    // A circle starts where the player is, or where it was.
    if (next?.where === "circle" && draft?.where !== "circle") {
      // The map shows up at the top.
      if (draft) toTop();
      const spot: Spot | null = next.spot ?? near?.spot ?? null;
      if (spot) setWish({ to: "spot", spot });
    }
    setDraft(next);
  };
  const build = (from: Challenge | null) => {
    setNotice(null);
    change(from ? draftOf(from, language) : unfinished ?? EMPTY);
    toTop();
  };
  const save = (made: ChallengeFile) => {
    const file = signed(made, draft!.from, game.login, today());
    // The copy of a private challenge stands beside it, because the link of the first one may be with others.
    keep([file]);
    forgetLink();
    setView("secret");
    change(null);
    show(idOf(file));
  };

  const spot = near?.spot ?? null;
  const km = useMemo(() => new Map(local.map(({ id }, i) => [id, spot ? kmTo(sites[i]!, spot) : null])), [local, sites, spot]);
  const listed = useMemo(() => local.filter((_, i) => !seen || isIn(sites[i]!, seen)).sort((a, b) => (km.get(a.id) ?? 0) - (km.get(b.id) ?? 0)), [local, sites, seen, km]);
  const [whole, setWhole] = useKept("challenges.local", false);
  const everywhere = shared.filter((challenge) => !isLocal(challenge));

  /** From the form back to the challenges, and from a part of the map to all of Central Europe. */
  const overview = !draft;
  const back = draft ? () => {
    setDraft(null);
    setWish({ to: "home" });
  } : view === "local" && seen ? () => {
    setLit(null);
    setWish({ to: "home" });
  } : null;
  const needsMap = draft ? draft.where === "circle" : view === "local";
  const busy = search.state === "locating" || search.state === "searching";

  const switcher = (place: string) => (
    <div className={`switch ${place}`} role="group" aria-label={t.challenges.title}>
      {VIEWS.map((one) => <button key={one} type="button" aria-pressed={view === one} onClick={() => turnTo(one)}>{one === "secret" && <Lock />}{t.challenges.views[one]}</button>)}
    </div>
  );
  // It stands in the form of a new challenge as well, where another form would not be allowed.
  const finder = (
    <div className="finder">
      <div className="row">
        <span className="field">
          <input
            type="search" aria-label={t.challenges.type} enterKeyHint="search" placeholder={t.challenges.hint} value={typed} onChange={(event) => setTyped(event.target.value)} autoComplete="off" autoCorrect="off" spellCheck={false}
            onKeyDown={(event) => {
              if (event.key !== "Enter") return;
              event.preventDefault();
              look();
            }}
          />
        </span>
        <button type="button" className="quiet" disabled={!typed.trim() || busy} onClick={look}>{t.challenges.search}</button>
      </div>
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
    </div>
  );
  const standingOf = (i: number) => progress.get(mapped[i]!.id) ?? NOT_STARTED;
  return (
    <>
      {chart && createPortal(
        <>
          <div className="here">
            {back && (
              <button type="button" className="back" aria-label={overview ? t.challenges.all : t.challenges.back} onClick={back}>
                <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m12.500 4-6 6 6 6" fill="none" stroke="currentColor" strokeWidth="2.800" /></svg>
              </button>
            )}
            <h2>{t.challenges.title}</h2>
            {overview && <p className={view === "local" ? undefined : "wide-only"}>{t.challenges.count(listed.length)}</p>}
          </div>
          {overview && switcher("narrow-only")}
          <div className={needsMap ? "charted" : "charted wide-only"}>
            <ChallengeMap
              challenges={mapped} sites={sites} start={seen} standingOf={standingOf} chosen={litOnMap >= 0 ? litOnMap : null} wish={wish} spot={spot}
              onView={setSeen} onChallenge={(i) => {
                if (draft) return;
                forgetLink();
                show(mapped[i]!.id);
              }} onLeave={() => setLit(null)}
            >
              {draft?.where === "circle" && <svg className="aim" viewBox="0 0 40 40" aria-hidden="true"><path d="M20 2v12M20 26v12M2 20h12M26 20h12" /></svg>}
              <button type="button" className="locate" aria-label={t.challenges.locate} aria-busy={search.state === "locating"} disabled={search.state === "locating"} onClick={() => void here(true)}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="6.500" /><circle className="dot" cx="12" cy="12" r="2.200" /><path d="M12 1.500v4M12 18.500v4M1.500 12h4M18.500 12h4" /></svg>
              </button>
            </ChallengeMap>
          </div>
        </>, chart,
      )}
      <section ref={top} className="challenges" aria-label={t.challenges.title}>
        {overview && switcher("wide-only")}
        {!overview && <button type="button" className="link leave wide-only" onClick={back!}>{t.challenges.back}</button>}
        {notice && <p className="note" role="status">{notice}</p>}
        {draft ? (
          <Builder
            draft={draft} game={game} view={seen} finder={finder} onDraft={change} onSave={save}
            onCancel={() => {
              change(null);
              setWish({ to: "home" });
            }}
          />
        ) : view === "everywhere" ? (
          <>
            <Hero challenges={all} progress={progress} onOpen={show} />
            <p className="lead">{t.challenges.everywhereHint}</p>
            <Tiles name="everywhere" challenges={everywhere} login={game.login} progress={progress} onOpen={show} />
          </>
        ) : view === "local" ? (
          <>
            {finder}
            {listed.length > 0 ? (
              <ul className="challenge-list">
                {(whole ? listed : listed.slice(0, FIRST)).map((challenge) => (
                  <Row key={challenge.id} challenge={challenge} progress={progress.get(challenge.id)!} where={placeText(country, language, sites[local.indexOf(challenge)]!)} km={km.get(challenge.id) ?? null} onOpen={() => show(challenge.id)} />
                ))}
              </ul>
            ) : <p className="nothing">{t.challenges.none}</p>}
            {listed.length > FIRST && !whole && <button type="button" className="quiet" onClick={() => setWhole(true)}>{t.challenges.more(listed.length - FIRST)}</button>}
          </>
        ) : (
          <>
            <p className="lead">{t.challenges.secretIntro}</p>
            <SecretTiles
              challenges={secret} login={game.login} progress={progress} onOpen={show} onCreate={() => build(null)}
              onRemove={(id) => {
                drop(id);
                setGuest(null);
              }}
            />
            <OpenLink onOpen={follow} />
            {secret.length > 0 && <BackUp challenges={secret} />}
          </>
        )}
      </section>
      {shown && hasCard && createPortal(
        <ChallengeCard
          key={shown.id} challenge={shown} site={isLocal(shown) ? sites[local.indexOf(shown)]! : null} km={near?.challenge === shown.id ? null : km.get(shown.id) ?? null}
          progress={progress.get(shown.id)!} game={game} state={state} onRefresh={refresh} onAccounts={onAccounts} onClose={closed} {...opens}
          onMap={() => {
            showOnMap(shown.id);
            // One from a link stays on the map until its card is closed in another way.
            next.current = () => setChosen(null);
          }}
        >
          <Actions
            challenge={shown} isKept={secret.some(({ id }) => id === shown.id)}
            onKeep={() => {
              const { id: _, secret: __, ...file } = shown;
              keep([file]);
              forgetLink();
              setView("secret");
            }}
            onDrop={(button) => after(button, () => {
              drop(shown.id);
              leave();
            })}
            onChange={(button) => after(button, () => build(shown))}
          />
        </ChallengeCard>, document.body,
      )}
    </>
  );
}

/** All badges at a glance, and the challenge that is closest to its next level. */
function Hero({ challenges, progress, onOpen }: { challenges: readonly Challenge[]; progress: ReadonlyMap<string, Progress>; onOpen: (id: string) => void }) {
  const { language, t } = useApp();
  const of = ({ id }: Challenge) => progress.get(id)!;
  const earned = challenges.filter((challenge) => isSolved(of(challenge)));
  const left = challenges.filter((challenge) => of(challenge).level < of(challenge).levels);
  const next = left.filter((challenge) => of(challenge).found > 0).sort((a, b) => of(b).confirmed - of(a).confirmed || of(b).found - of(a).found)[0];
  // The finished ones come first, then those that are under way.
  const order = [...challenges].sort((a, b) => of(b).level - of(a).level || of(b).found - of(a).found);
  return (
    <div className="hero">
      <p><b>{earned.length}</b> {t.challenges.earned(earned.length, challenges.length)}</p>
      <ul>
        {order.slice(0, SHOWN_BADGES).map((challenge) => <li key={challenge.id}><button type="button" aria-label={say(challenge.title, language)} onClick={() => onOpen(challenge.id)}><Badge icon={challenge.icon} standing={of(challenge)} /></button></li>)}
      </ul>
      {left.length === 0 ? <p>{t.challenges.allDone}</p> : next && (
        <button type="button" className="next-up" onClick={() => onOpen(next.id)}>
          <small>{t.challenges.nextUp}</small>
          <b>{say(next.title, language)}</b>
          <small>{needsText(t, next, of(next).level)}</small>
          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m7.500 4 6 6-6 6" /></svg>
        </button>
      )}
    </div>
  );
}

/** The private challenges. While they wiggle, the button for a new one makes room for the one that ends it. */
function SecretTiles({ onCreate, onRemove, ...tiles }: { challenges: readonly Challenge[]; login: string; progress: ReadonlyMap<string, Progress>; onOpen: (id: string) => void; onCreate: () => void; onRemove: (id: string) => void }) {
  const { t } = useApp();
  const { removing, question, stop } = useRemoving(tiles.challenges.length, onRemove);
  return (
    <>
      {removing.on ? <button key="ready" type="button" className="primary ready" onClick={stop}>{t.challenges.stopRemoving}</button>
        : <button key="create" type="button" className="primary" onClick={onCreate}>{t.challenges.create}</button>}
      {tiles.challenges.length > 0 ? <Tiles name="secret" {...tiles} removing={removing} /> : <p className="nothing">{t.challenges.secretNone}</p>}
      {question}
    </>
  );
}

/** Challenges as cards with large badges. */
function Tiles({ name, challenges, login, progress, onOpen, removing }: { name: View; challenges: readonly Challenge[]; login: string; progress: ReadonlyMap<string, Progress>; onOpen: (id: string) => void; removing?: Removing }) {
  const { language, t } = useApp();
  const [whole, setWhole] = useKept(`challenges.${name}`, false);
  return (
    <>
      <ul className={removing?.on ? "cards wiggling" : "cards"}>
        {(whole ? challenges : challenges.slice(0, FIRST)).map((challenge) => {
          const own = progress.get(challenge.id)!;
          return (
            <li key={challenge.id}>
              <button type="button" className={isSolved(own) ? "earned" : undefined} aria-disabled={removing?.on || undefined} onClick={() => removing?.on || onOpen(challenge.id)} {...removing?.hold}>
                <Badge icon={challenge.icon} standing={own} />
                <b>{say(challenge.title, language)}</b>
                {challenge.by && <span className="by">{isOwn(challenge, login) ? t.challenges.yours : t.challenges.by(challenge.by)}</span>}
                {challenge.on && <span>{t.challenges.day(challenge.on)}</span>}
                <span>{needsText(t, challenge, own.level)}</span>
                <small>{challenge.secret && <Lock />}{t.challenges.standing(own)}</small>
              </button>
              {removing?.on && (
                <button type="button" className="take-away" aria-label={t.challenges.removeOne(say(challenge.title, language))} onClick={() => removing.ask(challenge, own)}>
                  <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5.500 10h9" /></svg>
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {challenges.length > FIRST && !whole && <button type="button" className="quiet" onClick={() => setWhole(true)}>{t.challenges.more(challenges.length - FIRST)}</button>}
    </>
  );
}

/** A local challenge in the list, with its badge. */
function Row({ challenge, progress, where, km, onOpen }: { challenge: Challenge; progress: Progress; where: string; km: number | null; onOpen: () => void }) {
  const { language, t } = useApp();
  return (
    <li>
      <button type="button" onClick={onOpen}>
        <Badge icon={challenge.icon} standing={progress} />
        <span>
          <b>{challenge.secret && <Lock />}{say(challenge.title, language)}</b>
          <small>{where}{km !== null && ` · ${km === 0 ? t.challenges.here : t.challenges.away(Math.max(1, Math.round(km)))}`}</small>
          <small>{t.challenges.standing(progress)}</small>
        </span>
        <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m7.500 4 6 6-6 6" /></svg>
      </button>
    </li>
  );
}

/** What can be done with a challenge: pass it on, keep or remove it, or make another one out of it. */
function Actions({ challenge, isKept, onKeep, onDrop, onChange }: { challenge: Challenge; isKept: boolean; onKeep: () => void; onDrop: (button: Element) => void; onChange: (button: Element) => void }) {
  const { language, t } = useApp();
  const [asking, setAsking] = useState(false);
  const link = useLink(useMemo(() => [challenge], [challenge]));
  const title = say(challenge.title, language);
  return (
    <div className="actions">
      {challenge.secret && <p className="note"><Lock />{isKept ? t.challenges.secretHint : t.challenges.fromLink}</p>}
      <div className="deeds">
        {challenge.secret && !isKept && <button type="button" className="main" onClick={onKeep}><Deed icon="keep">{t.challenges.keep}</Deed></button>}
        <Share deed link={link} title={title} label={t.challenges.share} className={challenge.secret && !isKept ? "" : "main"} />
        <button type="button" onClick={({ currentTarget }) => onChange(currentTarget)}><Deed icon="change">{t.challenges.change}</Deed></button>
        {isKept && <button type="button" aria-expanded={asking} onClick={() => setAsking(!asking)}><Deed icon="remove">{t.challenges.remove}</Deed></button>}
      </div>
      {asking && (
        <div className="ways" role="alert">
          <p>{t.challenges.reallyRemove}</p>
          <button type="button" className="primary" onClick={({ currentTarget }) => onDrop(currentTarget)}>{t.challenges.remove}</button>
          <button type="button" className="quiet" onClick={() => setAsking(false)}>{t.challenges.stay}</button>
        </div>
      )}
    </div>
  );
}

/** On an iPhone a link opens in Safari, which shares nothing with the app on the home screen. Here the app takes it. */
function OpenLink({ onOpen }: { onOpen: (link: string) => Promise<boolean> }) {
  const { t } = useApp();
  const [link, setLink] = useState("");
  const [failed, setFailed] = useState(false);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const opened = await onOpen(link);
    setFailed(!opened);
    if (opened) setLink("");
  };
  return (
    <form className="open-link" onSubmit={(event) => void submit(event)}>
      <label htmlFor="challenge-link">{t.challenges.openLink}</label>
      <div className="row">
        <span className="field"><input id="challenge-link" value={link} placeholder={t.challenges.linkHint} onChange={(event) => setLink(event.target.value)} autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} /></span>
        <button type="submit" className="quiet" disabled={!link.trim()}>{t.challenges.open}</button>
      </div>
      <p role="status">{failed && t.challenges.badLink}</p>
    </form>
  );
}

/** One link with all private challenges, for another device. */
function BackUp({ challenges }: { challenges: readonly Challenge[] }) {
  const { t } = useApp();
  const link = useLink(challenges);
  return (
    <div className="back-up">
      <p>{t.challenges.backUpHint}</p>
      <Share link={link} title={t.challenges.title} label={t.challenges.backUp} />
    </div>
  );
}
