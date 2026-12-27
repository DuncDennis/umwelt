import { useMemo, useState, type FormEvent } from "react";
import { commonName } from "../data/country";
import { ONLINE } from "../host";
import { useAtlas } from "../ui/atlas";
import { walk, type SavedFind } from "./finds";
import { merge, readObservations } from "./inaturalist";
import { Sheet } from "./Sheet";
import { today, type Game } from "./useGame";

const WALK = 3;
const HITS = 6;

/** "Spitz-Ahorn" and "Spitzahorn" are the same tree. */
const plain = (text: string) => text.toLowerCase().replace(/[^\p{L}]/gu, "");

/** Finds come from the player's iNaturalist account. Practice finds are for trying the game. */
export function AddFind({ game, onAdded, onClose }: {
  game: Game;
  /** `reveal` is how many of the last finds to celebrate. */
  onAdded: (finds: SavedFind[], reveal: number) => void;
  onClose: () => void;
}) {
  const { country, language } = useAtlas();
  const { save, update, viewOf } = game;
  const local = viewOf(save.area);
  const { name: state } = country.areas.find(({ id }) => id === save.area)!;
  const [login, setLogin] = useState(save.login);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState("");

  const practise = (species: number[]) => {
    const finds = species.map((taxon): SavedFind => ({
      taxon: country.file.taxa.id[taxon]!, on: today(), from: "practice", area: save.area, status: "counts",
    }));
    onAdded([...save.finds, ...finds], finds.length);
  };

  const sync = async (event: FormEvent) => {
    event.preventDefault();
    const name = login.trim().replace(/^@/, "");
    if (!name || busy) return;
    setBusy(true);
    setStatus("Reading your observations. This takes a few seconds.");
    try {
      // Another player's records do not mix with the ones that are already here.
      const old = name === save.login ? save.finds : save.finds.filter(({ from }) => from === "practice");
      const synced = await readObservations(country, name, save.area, save.started);
      const { finds, counting } = merge(old, synced);
      update({ login: name });
      if (counting > 0) return onAdded(finds, counting);
      update({ finds });
      const all = finds.filter(({ from }) => from === "inaturalist").length;
      const earlier = finds.filter((find) => find.status === "before").length;
      const waiting = finds.filter((find) => find.status === "waiting").length;
      setStatus(
        all === 0
          ? `${name} has no identified wild observations in Germany yet.`
          : `Read ${all.toLocaleString("en")} observations. ${earlier.toLocaleString("en")} are from before your journey and light the tree without XP, ` +
            `${waiting} wait for confirmation.${synced.complete ? "" : " Older ones beyond the latest 1,000 are left out for now."}`,
      );
    } catch {
      // For an unknown name, the browser hides the answer from us. It looks like a failed connection.
      setStatus(`iNaturalist did not answer for ${name}. Check the spelling of the name and your connection.`);
    } finally {
      setBusy(false);
    }
  };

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
    <Sheet label="Add a find" onClose={onClose}>
      <h2>From iNaturalist</h2>
      {ONLINE ? (
        <form onSubmit={sync}>
          <p>Photograph something alive with the iNaturalist app. Then read your public observations here.</p>
          <label htmlFor="login">Your iNaturalist username</label>
          <div className="row">
            <input id="login" value={login} onChange={(event) => setLogin(event.target.value)} autoCapitalize="none" autoCorrect="off" spellCheck={false} />
            <button type="submit" className="primary" disabled={busy || !login.trim()}>{busy ? "Reading" : "Read"}</button>
          </div>
        </form>
      ) : (
        <p>This preview cannot reach iNaturalist. In the app, your username is enough to read your public observations.</p>
      )}
      {status && <p role="status">{status}</p>}

      <h2>Practice</h2>
      <p>Try the game from your sofa. A walk draws {WALK} species, each as likely as people report it in {state}.</p>
      <button type="button" className="primary" onClick={() => practise(walk(country, local, WALK))}>Take a practice walk</button>
      <label htmlFor="pretend">Or pretend that you found</label>
      <input id="pretend" type="search" placeholder="Name in English, German or Latin" value={query} onChange={(event) => setQuery(event.target.value)} />
      <ul className="hits">
        {hits.map((taxon) => (
          <li key={taxon}>
            <button type="button" onClick={() => practise([taxon])}>
              {commonName(country, taxon, language)} <i>{country.file.taxa.name[taxon]}</i>
            </button>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}
