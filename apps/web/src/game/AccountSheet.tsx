import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { ONLINE } from "../host";
import { useApp } from "../ui/app";
import { daysSince, lastSync, sameLogin, type Account } from "./accounts";
import { Avatar } from "./Avatar";
import { Sheet, closeSheet } from "./Sheet";
import type { Game } from "./useGame";

/** An account that opens its world as soon as it is added needs no panel in front of it. One that is only saved changes nothing. */
export function useNewAccount({ accounts, login }: Game, onClose: () => void) {
  const before = useRef(accounts.length);
  useEffect(() => {
    if (accounts.length > before.current && accounts.at(-1)!.login === login) onClose();
    before.current = accounts.length;
  }, [accounts, login, onClose]);
}

/** The accounts on the device: the active player with the practice world, and the other saved ones, which take up room only when they are asked for. */
export function AccountSheet({ game, onClose }: { game: Game; onClose: () => void }) {
  const { t } = useApp();
  const { login, accounts, player } = game;
  const [open, setOpen] = useState(false);
  const saved = accounts.filter((account) => account !== player).sort((a, b) => a.login.localeCompare(b.login));
  const choose = (wanted: string, button: Element) => {
    if (wanted !== login) game.open(wanted);
    void closeSheet(button);
  };
  const row = (account: Account) => <Row key={account.login} account={account} game={game} onChoose={(button) => choose(account.login, button)} />;
  useNewAccount(game, onClose);
  return (
    <Sheet label={t.accounts.title} className="accounts" onClose={onClose}>
      <h2>{t.accounts.title}</h2>
      {accounts.length === 0 && <p>{t.accounts.howTo}</p>}
      <ul>
        {player && row(player)}
        <li>
          <button type="button" className="account" aria-current={login === "" || undefined} onClick={(event) => choose("", event.currentTarget)}>
            <Avatar account={null} />
            <span><b>{t.accounts.practice}</b>{login === "" && <i>{t.accounts.active}</i>}<small>{t.accounts.pretendFinds}</small></span>
          </button>
        </li>
      </ul>
      {!player && <UsernameForm game={game} label={t.accounts.username} action={t.accounts.open} />}
      <SyncStatus game={game} />
      {accounts.length > 0 && (
        <button type="button" className="saved" aria-expanded={open} onClick={() => setOpen(!open)}>
          <b>{t.accounts.saved}</b>
          <span>{saved.length}</span>
          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m4 7 6 6 6-6" /></svg>
        </button>
      )}
      {/* It is there all the time, so that it can unfold and fold again. */}
      {accounts.length > 0 && (
        <div className={open ? "fold open" : "fold"} inert={!open}>
          <div>
            <p>{saved.length > 0 ? t.accounts.savedHint : t.accounts.noneSaved}</p>
            {saved.length > 0 && <ul>{saved.map(row)}</ul>}
            <SaveForm game={game} />
          </div>
        </div>
      )}
    </Sheet>
  );
}

function Row({ account, game, onChoose }: { account: Account; game: Game; onChoose: (button: Element) => void }) {
  const { country, t } = useApp();
  const [removing, setRemoving] = useState(false);
  const species = useMemo(
    () => account.records && new Set(account.records.finds.map(({ taxon }) => taxon)).size,
    [account.records],
  );
  const { login, unseen } = account;
  if (removing) {
    return (
      <li className="removing">
        <p>{t.accounts.reallyRemove(login)}</p>
        <button type="button" className="primary" onClick={() => game.remove(login)}>{t.accounts.remove}</button>
        <button type="button" className="quiet" onClick={() => setRemoving(false)}>{t.accounts.keep}</button>
      </li>
    );
  }
  return (
    <li>
      <button
        type="button"
        className="account"
        aria-current={game.login === login || undefined}
        onClick={(event) => onChoose(event.currentTarget)}
      >
        <Avatar account={account} />
        <span>
          <b>{login}</b>
          {game.login === login && <i>{t.accounts.active}</i>}
          <small>{species === null ? t.accounts.notRead : t.speciesOutOf(species, game.viewOf(country.file.country.id).totals.species)}</small>
          {unseen && unseen.length > 0 && <small className="unseen">{t.accounts.unseen(unseen.length)}</small>}
        </span>
      </button>
      <SyncButton account={account} game={game} />
      <a className="tool" href={`https://www.inaturalist.org/people/${encodeURIComponent(login)}`} target="_blank" rel="noreferrer" aria-label={t.accounts.profile(login)} title={t.accounts.profile(login)}>
        <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M8 4H4v12h12v-4M11 4h5v5M16 4l-7 7" /></svg>
      </a>
      <button type="button" className="tool" aria-label={t.accounts.removeOne(login)} title={t.accounts.removeOne(login)} onClick={() => setRemoving(true)}>
        <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 5.500h14M8 5V3h4v2M5 5.500 6 17h8l1-11.500M8.500 8.500v5.500M11.500 8.500v5.500" /></svg>
      </button>
    </li>
  );
}

/** Looks for new finds of one account. The corner shows the days since that last worked, or a star on the first day. */
function SyncButton({ account, game: { sync, read } }: { account: Account; game: Game }) {
  const { t } = useApp();
  const { login } = account;
  const last = lastSync(account);
  const days = last === null ? null : daysSince(last, Date.now());
  const label = t.accounts.look(login, last);
  const busy = sync.state === "reading";
  return (
    <button type="button" className="tool sync" aria-label={label} title={label} aria-busy={busy && sameLogin(sync.login, login)} disabled={busy} onClick={() => void read(login)}>
      <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M16.500 10A6.500 6.500 0 1 1 14.300 5.100M14.800 1.500v4h-4" /></svg>
      {days !== null && (
        <span aria-hidden="true">
          {days > 0 ? t.accounts.days(days) : <svg viewBox="0 0 20 20"><path d="m10 1 2.700 6 6.500.700-4.900 4.300 1.400 6.400L10 15.100l-5.700 3.300 1.400-6.400L.800 7.700l6.500-.700Z" /></svg>}
        </span>
      )}
    </button>
  );
}

/** A field for a username, with a button. */
function NameForm({ id, label, action, busy, onName }: { id: string; label: string; action: string; busy: boolean; onName: (login: string, form: HTMLFormElement) => void }) {
  const { t } = useApp();
  const [name, setName] = useState("");
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const login = name.trim().replace(/^@/, "");
    if (login && !busy) onName(login, event.currentTarget);
  };
  if (!ONLINE) return <p>{t.accounts.offline}</p>;
  return (
    <form onSubmit={submit}>
      <label htmlFor={id}>{label}</label>
      <div className="row">
        <span className="field"><input id={id} value={name} onChange={(event) => setName(event.target.value)} autoCapitalize="none" autoComplete="off" autoCorrect="off" spellCheck={false} /></span>
        <button type="submit" className="primary" disabled={busy || !name.trim()}>{action}</button>
      </div>
    </form>
  );
}

/** Asks for the player's own username and reads its finds. One that is on the device already only opens. */
export function UsernameForm({ game: { sync, accounts, read, open }, label, action }: { game: Game; label: string; action: string }) {
  const start = (login: string, form: HTMLFormElement) => {
    const known = accounts.find((account) => sameLogin(account.login, login));
    if (!known) return void read(login);
    open(known.login);
    void closeSheet(form);
  };
  return <NameForm id="login" label={label} action={action} busy={sync.state === "reading"} onName={start} />;
}

/** Saves another player and tells how that goes. */
export function useSaveUser(game: Game) {
  const { t } = useApp();
  const [asked, setAsked] = useState<{ state: "idle" | "asking" | "saved" | "unknown" | "failed"; login: string }>({ state: "idle", login: "" });
  const saveUser = async (login: string) => {
    setAsked({ state: "asking", login });
    setAsked({ state: await game.saveUser(login), login });
  };
  const { state, login } = asked;
  const text = state === "asking" || state === "unknown" || state === "failed" ? t.accounts[state](login) : null;
  return { asked: { state, login, text }, saveUser };
}

/** After each new name the field is empty again. */
function SaveForm({ game }: { game: Game }) {
  const { t } = useApp();
  const { asked, saveUser } = useSaveUser(game);
  const { state, login, text } = asked;
  return (
    <>
      <NameForm key={state === "saved" ? login : ""} id="other-login" label={t.accounts.addSaved} action={t.accounts.addOne} busy={state === "asking"} onName={(login) => void saveUser(login)} />
      <p role="status">{state === "saved" ? t.accounts.added(login) : text}</p>
    </>
  );
}

/** Progress or trouble of a visit to iNaturalist. */
export function SyncStatus({ game: { sync } }: { game: Game }) {
  const { t } = useApp();
  return (
    <p role="status">
      {sync.state === "reading" && (sync.all > 0 ? t.accounts.progress(sync.login, sync.done, sync.all) : t.accounts.asking(sync.login))}
      {sync.state === "failed" && t.accounts.failed(sync.login)}
      {sync.state === "unknown" && t.accounts.unknown(sync.login)}
    </p>
  );
}
