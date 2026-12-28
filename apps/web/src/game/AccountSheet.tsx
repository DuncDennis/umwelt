import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { ONLINE } from "../host";
import { useApp } from "../ui/app";
import { sameLogin, type Account } from "./accounts";
import { Avatar } from "./Avatar";
import { Sheet } from "./Sheet";
import type { Game } from "./useGame";

/** The accounts on the device: switching, adding and removing. The practice world stands beside them. */
export function AccountSheet({ game, onClose }: { game: Game; onClose: () => void }) {
  const { t } = useApp();
  const { login, accounts, sync } = game;
  const choose = (wanted: string) => {
    if (wanted !== login) game.open(wanted);
    onClose();
  };
  // A new account opens its world, so the panel makes room for it.
  const before = useRef(accounts.length);
  useEffect(() => {
    if (accounts.length > before.current) onClose();
    before.current = accounts.length;
  }, [accounts.length, onClose]);
  return (
    <Sheet label={t.accounts.title} className="accounts" onClose={onClose}>
      <div className="title">
        <h2>{t.accounts.title}</h2>
        {login && (
          <button type="button" className="refresh" aria-label={t.accounts.look} aria-busy={sync.state === "reading"} disabled={sync.state === "reading"} onClick={() => void game.read(login)}>
            <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M16.500 10A6.500 6.500 0 1 1 14.300 5.100M14.800 1.500v4h-4" /></svg>
            <span aria-hidden="true">{t.accounts.look}</span>
          </button>
        )}
      </div>
      {accounts.length === 0 && <p>{t.accounts.howTo}</p>}
      <ul>
        {accounts.map((account) => <Row key={account.login} account={account} game={game} onChoose={() => choose(account.login)} />)}
        <li>
          <button type="button" className="account" aria-current={login === "" || undefined} onClick={() => choose("")}>
            <Avatar account={null} />
            <span><b>{t.accounts.practice}</b><small>{t.accounts.pretendFinds}</small></span>
          </button>
        </li>
      </ul>
      <SyncStatus game={game} />
      <Add key={accounts.length} game={game} onClose={onClose} />
    </Sheet>
  );
}

function Row({ account, game, onChoose }: { account: Account; game: Game; onChoose: () => void }) {
  const { country, t } = useApp();
  const [removing, setRemoving] = useState(false);
  const species = useMemo(
    () => account.records && new Set(account.records.finds.map(({ taxon }) => taxon)).size,
    [account.records],
  );
  const { login } = account;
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
        onClick={onChoose}
      >
        <Avatar account={account} />
        <span>
          <b>{login}</b>
          <small>{species === null ? t.accounts.notRead : t.speciesOutOf(species, game.viewOf(country.file.country.id).totals.species)}</small>
        </span>
      </button>
      <a className="tool" href={`https://www.inaturalist.org/people/${encodeURIComponent(login)}`} target="_blank" rel="noreferrer" aria-label={t.accounts.profile(login)} title={t.accounts.profile(login)}>
        <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M8 4H4v12h12v-4M11 4h5v5M16 4l-7 7" /></svg>
      </a>
      <button type="button" className="tool" aria-label={t.accounts.removeOne(login)} title={t.accounts.removeOne(login)} onClick={() => setRemoving(true)}>
        <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 5.500h14M8 5V3h4v2M5 5.500 6 17h8l1-11.500M8.500 8.500v5.500M11.500 8.500v5.500" /></svg>
      </button>
    </li>
  );
}

function Add({ game, onClose }: { game: Game; onClose: () => void }) {
  const { t } = useApp();
  const { sync, accounts, read, open } = game;
  const [name, setName] = useState("");
  const busy = sync.state === "reading";
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const login = name.trim().replace(/^@/, "");
    if (!login || busy) return;
    const known = accounts.find((account) => sameLogin(account.login, login));
    if (!known) return void read(login);
    open(known.login);
    onClose();
  };
  if (!ONLINE) return <p>{t.accounts.offline}</p>;
  return (
    <form onSubmit={submit}>
      <label htmlFor="login">{accounts.length === 0 ? t.accounts.username : t.accounts.add}</label>
      <div className="row">
        <input id="login" value={name} onChange={(event) => setName(event.target.value)} autoCapitalize="none" autoComplete="off" autoCorrect="off" spellCheck={false} />
        <button type="submit" className="primary" disabled={busy || !name.trim()}>{t.accounts.open}</button>
      </div>
    </form>
  );
}

/** Progress or trouble of a visit to iNaturalist. */
function SyncStatus({ game: { sync } }: { game: Game }) {
  const { t } = useApp();
  return (
    <p role="status">
      {sync.state === "reading" && (sync.all > 0 ? t.accounts.progress(sync.login, sync.done, sync.all) : t.accounts.asking)}
      {sync.state === "failed" && t.accounts.failed}
      {sync.state === "unknown" && t.accounts.unknown(sync.login)}
    </p>
  );
}
