import { useState } from "react";
import { commonName, isSpecies } from "../data/country";
import { FacetPhoto } from "../hex/FacetPhoto";
import { ONLINE } from "../host";
import { useAtlas } from "../ui/atlas";
import { hasSpecies } from "./finds";
import { ObservationList } from "./ObservationList";
import type { Game } from "./useGame";

const STEP = 60;

/** Everything found so far, newest first. */
export function FindList({ game, onSpecies }: { game: Game; onSpecies: (species: number) => void }) {
  const { country, language, t } = useAtlas();
  const { finds, login, leave } = game;
  const [shown, setShown] = useState(STEP);
  const species = [...new Set(finds.map(({ taxon }) => country.positionOf.get(taxon)!).reverse())]
    .filter((taxon) => isSpecies(country, taxon));
  /** Neither of these adds to the number of species, so the player has to see where they are. */
  const unlisted = finds.filter(({ unlisted }) => unlisted !== undefined).reverse();
  const groupsOnly = finds.filter((find) => find.unlisted === undefined && !hasSpecies(country, find)).reverse();
  const waiting = finds.filter(({ confirmed }) => !confirmed).length;
  return (
    <section className="finds" aria-label={t.finds.label}>
      <h2>{species.length === 0 ? t.finds.nothing : t.finds.count(species.length)}</h2>
      {!login && finds.length > 0 && <p>{t.finds.onlyPractice}</p>}
      {species.length === 0 && <p>{t.finds.empty}</p>}
      {waiting > 0 && <p>{t.finds.waiting(waiting)}</p>}
      <ul className="tiles">
        {species.slice(0, shown).map((taxon) => (
          <li key={taxon}>
            <button type="button" onClick={() => onSpecies(taxon)}>
              <FacetPhoto species={taxon} rings={17} />
              {commonName(country, taxon, language)}
            </button>
          </li>
        ))}
      </ul>
      {species.length > shown && <button type="button" className="quiet" onClick={() => setShown(shown + STEP)}>{t.finds.more}</button>}
      {unlisted.length > 0 && (
        <div className="without-hexagon">
          <ObservationList own={unlisted} title={t.finds.unlisted(unlisted.length)} named />
          <p className="aside">{t.finds.unlistedWhy(game.viewOf(country.file.country.id).totals.species)}</p>
        </div>
      )}
      {groupsOnly.length > 0 && (
        <div className="without-hexagon">
          <ObservationList own={groupsOnly} title={t.finds.groupsOnly(groupsOnly.length)} named />
          <p className="aside">{t.finds.groupsOnlyWhy}</p>
        </div>
      )}
      <div className="housekeeping">
        {(login || finds.length > 0) && (
          <button type="button" className="quiet" onClick={leave}>{login ? t.add.leave : t.finds.startOver}</button>
        )}
        {ONLINE && <a className="quiet" href={`#${country.file.country.id}-0`}>{t.finds.atlas}</a>}
      </div>
      <p className="aside">
        {t.finds.about} {t.finds.icons}{" "}
        <a href="https://game-icons.net" target="_blank" rel="noreferrer">game-icons.net</a>,{" "}
        <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noreferrer">CC BY 3.0</a>,{" "}
        {t.finds.redrawn} {t.finds.notAffiliated}
      </p>
    </section>
  );
}
