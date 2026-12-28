import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { commonName } from "../data/country";
import { ONLINE } from "../host";
import { inArea } from "../text";
import { useApp } from "../ui/app";
import { sameLogin, type Account } from "./accounts";
import { Avatar } from "./Avatar";
import { somewhere, walk } from "./finds";
import { Sheet } from "./Sheet";
import { today, type Game } from "./useGame";

const WALK = 3;
const HITS = 6;

/** "Spitz-Ahorn" and "Spitzahorn" are the same tree. */
const plain = (text: string) => text.toLowerCase().replace(/[^\p{L}]/gu, "");

/** The accounts on the device: switching, adding and removing. The practice world stands beside them. */
export function AccountSheet({ game, onClose }: { game: Game; onClose: () => void }) {
  const { t } = useApp();
  const { login, accounts, sync } = game;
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
        {accounts.map((account) => <Row key={account.login} account={account} game={game} onClose={onClose} />)}
        <li>
          <button type="button" className="account" aria-current={login === "" || undefined} onClick={() => game.open("")}>
            <Avatar account={null} />
            <span><b>{t.accounts.practice}</b><small>{t.accounts.pretendFinds}</small></span>
          </button>
        </li>
      </ul>
      <SyncStatus game={game} />
      <Add key={accounts.length} game={game} onClose={onClose} />
      {!login && <Practice game={game} />}
    </Sheet>
  );
}

function Row({ account, game, onClose }: { account: Account; game: Game; onClose: () => void }) {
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
        onClick={() => {
          if (game.login !== login) game.open(login);
          onClose();
        }}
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

function Practice({ game }: { game: Game }) {
  const { country, language, t } = useApp();
  const { viewOf, practice } = game;
  const whole = viewOf(country.file.country.id);
  const [query, setQuery] = useState("");

  const practise = (species: number[]) =>
    game.practise(species.map((taxon) => ({ taxon: country.file.taxa.id[taxon]!, on: today(), area: somewhere(country, taxon) })));

  const hits = useMemo(() => {
    const wanted = plain(query);
    if (wanted.length < 2) return [];
    const { en, de, name } = country.file.taxa;
    const found: number[] = [];
    for (let taxon = country.firstSpecies; taxon < country.size; taxon++) {
      if (whole.records[taxon] && [en[taxon]!, de[taxon]!, name[taxon]!].some((text) => plain(text).includes(wanted))) found.push(taxon);
    }
    return found.sort((a, b) => whole.records[b]! - whole.records[a]!).slice(0, HITS);
  }, [query, country, whole]);

  return (
    <>
      <h2>{t.practice.title}</h2>
      <p>{t.practice.walkText(WALK, inArea(country.file.country, language))}</p>
      <div className="choices">
        <button type="button" className="primary" onClick={() => practise(walk(country, whole, WALK))}>{t.practice.walk}</button>
        {practice.length > 0 && <button type="button" className="quiet" onClick={game.forgetPractice}>{t.practice.startOver}</button>}
      </div>
      <label htmlFor="pretend">{t.practice.pretend}</label>
      <input id="pretend" type="search" placeholder={t.practice.hint} value={query} onChange={(event) => setQuery(event.target.value)} />
      <ul className="hits">
        {hits.map((taxon) => (
          <li key={taxon}>
            <button type="button" onClick={() => practise([taxon])}>
              {commonName(country, taxon, language)} <i>{country.file.taxa.name[taxon]}</i>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
