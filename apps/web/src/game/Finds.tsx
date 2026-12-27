import { useState } from "react";
import { LEVELS } from "@umwelt/game-core";
import { commonName, isSpecies } from "../data/country";
import { FacetPhoto } from "../hex/FacetPhoto";
import { ONLINE } from "../host";
import { useAtlas } from "../ui/atlas";
import { today, type Game } from "./useGame";

const STEP = 60;

/** Everything found so far, newest first. */
export function Finds({ game, onSpecies }: { game: Game; onSpecies: (species: number) => void }) {
  const { country, language, t } = useAtlas();
  const { save, update, journey } = game;
  const [shown, setShown] = useState(STEP);
  const [sure, setSure] = useState(false);
  const { rings } = LEVELS[journey.level]!;
  const species = [...new Set(save.finds.map(({ taxon }) => country.positionOf.get(taxon)!).reverse())]
    .filter((taxon) => isSpecies(country, taxon));
  const practice = save.finds.filter(({ from }) => from === "practice").length;
  const waiting = save.finds.filter(({ status }) => status === "waiting").length;
  return (
    <section className="finds" aria-label={t.finds.label}>
      <h2>{species.length === 0 ? t.finds.nothing : t.finds.count(species.length)}</h2>
      {species.length === 0 && <p>{t.finds.empty}</p>}
      {waiting > 0 && <p>{t.finds.waiting(waiting)}</p>}
      <ul className="tiles">
        {species.slice(0, shown).map((taxon) => (
          <li key={taxon}>
            <button type="button" onClick={() => onSpecies(taxon)}>
              <FacetPhoto species={taxon} rings={Math.min(rings, 17)} />
              {commonName(country, taxon, language)}
            </button>
          </li>
        ))}
      </ul>
      {species.length > shown && <button type="button" className="quiet" onClick={() => setShown(shown + STEP)}>{t.finds.more}</button>}
      <div className="housekeeping">
        {practice > 0 && (
          <button type="button" className="quiet" onClick={() => update({ finds: save.finds.filter(({ from }) => from !== "practice") })}>
            {t.finds.removePractice(practice)}
          </button>
        )}
        {save.finds.length > 0 && (sure
          ? <button type="button" className="quiet" onClick={() => { update({ finds: [], login: "", started: today() }); setSure(false); }}>{t.finds.sure}</button>
          : <button type="button" className="quiet" onClick={() => setSure(true)}>{t.finds.startOver}</button>)}
        {ONLINE && <a className="quiet" href="#DE-0">{t.finds.atlas}</a>}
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
