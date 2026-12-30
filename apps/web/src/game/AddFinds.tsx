import { useMemo, useRef, useState, type FormEvent } from "react";
import { commonName } from "../data/country";
import { useApp } from "../ui/app";
import { BothNames } from "./BothNames";
import { somewhere } from "./finds";
import { today, type Game } from "./useGame";

const HITS = 6;

/** "Spitz-Ahorn" and "Spitzahorn" are the same tree. */
const plain = (text: string) => text.toLowerCase().replace(/[^\p{L}]/gu, "");

/** Pretend finds for the practice world. Several can be picked first and then arrive together, as after a visit to iNaturalist. */
export function AddFinds({ game, hidden }: { game: Game; hidden: boolean }) {
  const { country, language, t } = useApp();
  const { viewOf, practice, allUnlocked } = game;
  const whole = viewOf(country.file.country.id);
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<readonly number[]>([]);
  const input = useRef<HTMLInputElement>(null);
  const wanted = plain(query);
  const asked = wanted.length >= 2;

  const hits = useMemo(() => {
    if (!asked) return [];
    const { en, de, name } = country.file.taxa;
    const found: number[] = [];
    for (let taxon = country.firstSpecies; taxon < country.size; taxon++) {
      if (whole.records[taxon] && [en[taxon]!, de[taxon]!, name[taxon]!].some((text) => plain(text).includes(wanted))) found.push(taxon);
    }
    return found.sort((a, b) => whole.records[b]! - whole.records[a]!).slice(0, HITS);
  }, [asked, wanted, country, whole]);

  const pick = (taxon: number) => {
    setPicked((picked) => (picked.includes(taxon) ? picked : [...picked, taxon]));
    setQuery("");
    input.current?.focus();
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (hits.length > 0) pick(hits[0]!);
  };
  const add = () => {
    game.practise(picked.map((taxon) => ({ taxon: country.file.taxa.id[taxon]!, on: today(), area: somewhere(country, taxon) })));
    setPicked([]);
    setQuery("");
  };

  return (
    <section className="add-finds" aria-label={t.practice.title} hidden={hidden}>
      <h2>{t.practice.title}</h2>
      <p>{t.practice.howTo}</p>
      <form onSubmit={submit}>
        <label htmlFor="pretend">{t.practice.search}</label>
        <span className="field"><input ref={input} id="pretend" type="search" placeholder={t.practice.hint} value={query} onChange={(event) => setQuery(event.target.value)} autoComplete="off" autoCorrect="off" spellCheck={false} /></span>
      </form>
      <p role="status">{asked && hits.length === 0 && t.practice.noHit}</p>
      <ul className="hits">
        {hits.map((taxon) => <li key={taxon}><button type="button" onClick={() => pick(taxon)}><BothNames species={taxon} /></button></li>)}
      </ul>
      {picked.length > 0 && (
        <>
          <h3>{t.practice.picked}</h3>
          <ul className="picked">
            {picked.map((taxon) => (
              <li key={taxon}>
                <BothNames species={taxon} />
                <button type="button" className="tool" aria-label={t.practice.unpick(commonName(country, taxon, language))} onClick={() => setPicked(picked.filter((one) => one !== taxon))}>
                  <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m5 5 10 10M15 5 5 15" /></svg>
                </button>
              </li>
            ))}
          </ul>
          <button type="button" className="primary" onClick={add}>{t.practice.add(picked.length)}</button>
        </>
      )}
      <h3>{t.practice.all}</h3>
      <p>{allUnlocked ? t.practice.allUnlocked : t.practice.unlockHint}</p>
      <button type="button" className="quiet" onClick={() => game.unlockAll(!allUnlocked)}>{allUnlocked ? t.practice.lockAgain : t.practice.unlockAll(whole.totals.species)}</button>
      {practice.length > 0 && <button type="button" className="quiet" onClick={game.forgetPractice}>{t.practice.startOver}</button>}
    </section>
  );
}
