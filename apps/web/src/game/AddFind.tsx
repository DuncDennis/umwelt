import { useMemo, useState, type FormEvent } from "react";
import { commonName } from "../data/country";
import { ONLINE } from "../host";
import { inArea } from "../text";
import { useAtlas } from "../ui/atlas";
import { walk } from "./finds";
import { Sheet } from "./Sheet";
import { today, type Game } from "./useGame";

const WALK = 3;
const HITS = 6;

/** "Spitz-Ahorn" and "Spitzahorn" are the same tree. */
const plain = (text: string) => text.toLowerCase().replace(/[^\p{L}]/gu, "");

/** Finds come from the player's iNaturalist account. Without one there is a practice world. */
export function AddFind({ game, onClose }: { game: Game; onClose: () => void }) {
  const { t } = useAtlas();
  return (
    <Sheet label={t.game.addFind} onClose={onClose}>
      {game.login ? <Connected game={game} onClose={onClose} /> : <><Connect game={game} /><Practice game={game} /></>}
    </Sheet>
  );
}

function Connect({ game }: { game: Game }) {
  const { t } = useAtlas();
  const { sync, read } = game;
  const [name, setName] = useState("");
  const busy = sync.state === "reading";
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const login = name.trim().replace(/^@/, "");
    if (login && !busy) void read(login);
  };
  return (
    <>
      <h2>{t.add.yourWorld}</h2>
      {ONLINE ? (
        <form onSubmit={submit}>
          <p>{t.add.howTo}</p>
          <label htmlFor="login">{t.add.username}</label>
          <div className="row">
            <input id="login" value={name} onChange={(event) => setName(event.target.value)} autoCapitalize="none" autoCorrect="off" spellCheck={false} />
            <button type="submit" className="primary" disabled={busy || !name.trim()}>{busy ? t.add.reading : t.add.open}</button>
          </div>
        </form>
      ) : (
        <p>{t.add.offline}</p>
      )}
      <SyncStatus game={game} />
    </>
  );
}

/** Progress or trouble of a visit to iNaturalist. */
function SyncStatus({ game: { sync } }: { game: Game }) {
  const { t } = useAtlas();
  if (sync.state === "idle") return null;
  return (
    <p role="status">
      {sync.state === "reading" && (sync.all > 0 ? t.add.progress(sync.done, sync.all) : t.add.asking)}
      {sync.state === "failed" && t.add.failed}
      {sync.state === "unknown" && t.add.unknown(sync.login)}
    </p>
  );
}

function Connected({ game, onClose }: { game: Game; onClose: () => void }) {
  const { t } = useAtlas();
  const { login, finds, journey, sync, read, leave } = game;
  const waiting = finds.filter(({ confirmed }) => !confirmed).length;
  return (
    <>
      <h2>{t.add.worldOf(login)}</h2>
      <p>{finds.length === 0 ? t.add.none : t.add.result(finds.length, journey.species.size)}</p>
      {waiting > 0 && <p>{t.finds.waiting(waiting)}</p>}
      <p>{t.add.next}</p>
      <SyncStatus game={game} />
      <div className="choices">
        <button type="button" className="primary" onClick={onClose}>{t.reveal.back}</button>
        <button type="button" className="quiet" disabled={sync.state === "reading"} onClick={() => void read(login)}>{t.add.look}</button>
        <button type="button" className="quiet" onClick={leave}>{t.add.leave}</button>
      </div>
    </>
  );
}

function Practice({ game }: { game: Game }) {
  const { country, language, t } = useAtlas();
  const { area, viewOf } = game;
  const place = inArea(country.areas.find(({ id }) => id === area)!, language);
  const [query, setQuery] = useState("");

  const practise = (species: number[]) =>
    game.practise(species.map((taxon) => ({ taxon: country.file.taxa.id[taxon]!, on: today(), area, confirmed: true })));

  const hits = useMemo(() => {
    const wanted = plain(query);
    if (wanted.length < 2) return [];
    const { en, de, name } = country.file.taxa;
    const national = viewOf(country.file.country.id);
    const found: number[] = [];
    for (let taxon = country.firstSpecies; taxon < country.size; taxon++) {
      if (national.records[taxon] && [en[taxon]!, de[taxon]!, name[taxon]!].some((text) => plain(text).includes(wanted))) found.push(taxon);
    }
    return found.sort((a, b) => national.records[b]! - national.records[a]!).slice(0, HITS);
  }, [query, country, viewOf]);

  return (
    <>
      <h2>{t.add.practice}</h2>
      <p>{t.add.walkText(WALK, place)}</p>
      <button type="button" className="primary" onClick={() => practise(walk(country, viewOf(area), WALK))}>{t.add.walk}</button>
      <label htmlFor="pretend">{t.add.pretend}</label>
      <input id="pretend" type="search" placeholder={t.add.pretendHint} value={query} onChange={(event) => setQuery(event.target.value)} />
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
