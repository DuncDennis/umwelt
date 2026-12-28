import { useMemo, useState } from "react";
import { ROOT, commonName, isSpecies, shortName, tierOf, type AreaView } from "../data/country";
import { FacetPhoto } from "../hex/FacetPhoto";
import { useApp } from "../ui/app";
import { branchesOf, type Branch } from "./finds";
import type { Game } from "./useGame";

/** So many species show under each heading at first, so that all branches of a large group are close at hand. */
const FIRST = 12;
const STEP = 60;

/** The species found in the open group, ordered like the tree of life. A heading opens its group on the map. */
export function FindList({ game, view, focus, onOpen }: { game: Game; view: AreaView; focus: number; onOpen: (taxon: number) => void }) {
  const { country, t } = useApp();
  const { found, species, login } = game;
  const branches = useMemo(() => branchesOf(country, view, focus, found), [country, view, focus, found]);
  const count = focus === ROOT ? species.size : found.get(focus) ?? 0;
  const single = branches.filter(({ taxon }) => isSpecies(country, taxon)).map(({ taxon }) => taxon);
  return (
    <section className="finds" aria-label={t.finds.label}>
      <h2>{count === 0 ? t.finds.nothing : t.finds.count(count)}</h2>
      {!login && count > 0 && <p>{t.finds.onlyPractice}</p>}
      {count === 0 && (login ? <p>{t.finds.empty}</p> : <p>{t.finds.emptyPractice} <a href="#add">{t.finds.toAdd}</a></p>)}
      {single.length > 0 && <Tiles view={view} species={single} first={STEP} onOpen={onOpen} />}
      {branches.filter(({ taxon }) => !isSpecies(country, taxon)).map((branch) => {
        // A handful of species needs no headings of its own. They still stand in the order of the tree.
        const parts = branch.species.length > FIRST ? branch.parts : [];
        return (
          <section key={branch.taxon}>
            <Heading branch={branch} level="h3" onOpen={onOpen} />
            {parts.length === 0 && <Tiles view={view} species={branch.species} first={FIRST} onOpen={onOpen} />}
            {parts.map((part) => (
              <section key={part.taxon}>
                <Heading branch={part} level="h4" onOpen={onOpen} />
                <Tiles view={view} species={part.species} first={FIRST} onOpen={onOpen} />
              </section>
            ))}
          </section>
        );
      })}
    </section>
  );
}

function Heading({ branch: { taxon, species }, level: Level, onOpen }: { branch: Branch; level: "h3" | "h4"; onOpen: (taxon: number) => void }) {
  const { country, language, t } = useApp();
  return (
    <Level>
      <button type="button" onClick={() => onOpen(taxon)}>
        {shortName(commonName(country, taxon, language), language)} <small>{t.number(species.length)}</small>
        <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m7.500 4 6 6-6 6" /></svg>
      </button>
    </Level>
  );
}

/** The frame of a picture shows the rarity in Central Europe. */
function Tiles({ view, species, first, onOpen }: { view: AreaView; species: readonly number[]; first: number; onOpen: (species: number) => void }) {
  const { country, language, t } = useApp();
  const [shown, setShown] = useState(first);
  return (
    <>
      <ul className="tiles">
        {species.slice(0, shown).map((taxon) => {
          const tier = tierOf(view, taxon);
          return (
            <li key={taxon}>
              <button type="button" title={t.tiers[tier]} onClick={() => onOpen(taxon)}>
                <FacetPhoto species={taxon} rings={17} frame={tier} />
                {commonName(country, taxon, language)}
                <span className="hidden">, {t.tiers[tier]}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {species.length > shown && (
        <button type="button" className="quiet" onClick={() => setShown(shown + STEP)}>{t.finds.more(species.length - shown)}</button>
      )}
    </>
  );
}
