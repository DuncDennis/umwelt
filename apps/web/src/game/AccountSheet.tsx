import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { ONLINE } from "../host";
import { useApp } from "../ui/app";
import { daysSince, lastSync, sameLogin, type Account } from "./accounts";
import { Avatar } from "./Avatar";
import { Sheet, closeSheet } from "./Sheet";
import type { Game } from "./useGame";

/** A new account opens its world, so the panel makes room for it. */
export function useNewAccount({ accounts }: Game, onClose: () => void) {
  const before = useRef(accounts.length);
  useEffect(() => {
    if (accounts.length > before.current) onClose();
    before.current = accounts.length;
  }, [accounts.length, onClose]);
}

/** The accounts on the device: switching, adding and removing. The practice world stands beside them. */
export function AccountSheet({ game, onClose }: { game: Game; onClose: () => void }) {
  const { t } = useApp();
  const { login, accounts } = game;
  const choose = (wanted: string, button: Element) => {
    if (wanted !== login) game.open(wanted);
    void closeSheet(button);
  };
  useNewAccount(game, onClose);
  return (
    <Sheet label={t.accounts.title} className="accounts" onClose={onClose}>
      <h2>{t.accounts.title}</h2>
      {accounts.length === 0 && <p>{t.accounts.howTo}</p>}
      <ul>
        {accounts.map((account) => <Row key={account.login} account={account} game={game} onChoose={(button) => choose(account.login, button)} />)}
        <li>
          <button type="button" className="account" aria-current={login === "" || undefined} onClick={(event) => choose("", event.currentTarget)}>
            <Avatar account={null} />
            <span><b>{t.accounts.practice}</b><small>{t.accounts.pretendFinds}</small></span>
          </button>
        </li>
      </ul>
      <SyncStatus game={game} />
      <UsernameForm key={accounts.length} game={game} label={accounts.length === 0 ? t.accounts.username : t.accounts.add} action={t.accounts.open} />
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

/** Asks for a username and reads its finds. One that is on the device already only opens. */
export function UsernameForm({ game, label, action }: { game: Game; label: string; action: string }) {
  const { t } = useApp();
  const { sync, accounts, read, open } = game;
  const [name, setName] = useState("");
  const busy = sync.state === "reading";
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const login = name.trim().replace(/^@/, "");
    if (!login || busy) return;
    const known = accounts.find((account) => sameLogin(account.login, login));
    if (!known) return void read(login);
    open(known.login);
    void closeSheet(event.currentTarget);
  };
  if (!ONLINE) return <p>{t.accounts.offline}</p>;
  return (
    <form onSubmit={submit}>
      <label htmlFor="login">{label}</label>
      <div className="row">
        <span className="field"><input id="login" value={name} onChange={(event) => setName(event.target.value)} autoCapitalize="none" autoComplete="off" autoCorrect="off" spellCheck={false} /></span>
        <button type="submit" className="primary" disabled={busy || !name.trim()}>{action}</button>
      </div>
    </form>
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
