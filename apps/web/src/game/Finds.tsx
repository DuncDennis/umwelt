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
  const { country, language } = useAtlas();
  const { save, update, journey } = game;
  const [shown, setShown] = useState(STEP);
  const [sure, setSure] = useState(false);
  const { rings } = LEVELS[journey.level]!;
  const species = [...new Set(save.finds.map(({ taxon }) => country.positionOf.get(taxon)!).reverse())]
    .filter((taxon) => isSpecies(country, taxon));
  const practice = save.finds.filter(({ from }) => from === "practice").length;
  const waiting = save.finds.filter(({ status }) => status === "waiting").length;
  return (
    <section className="finds" aria-label="Finds">
      <h2>{species.length === 0 ? "Nothing found yet" : `${species.length.toLocaleString("en")} species found`}</h2>
      {species.length === 0 && <p>Every living thing you identify shows up here, as sharp as your eye can see it.</p>}
      {waiting > 0 && <p>{waiting} {waiting === 1 ? "record waits" : "records wait"} for confirmation on iNaturalist.</p>}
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
      {species.length > shown && <button type="button" className="quiet" onClick={() => setShown(shown + STEP)}>Show more</button>}
      <div className="housekeeping">
        {practice > 0 && (
          <button type="button" className="quiet" onClick={() => update({ finds: save.finds.filter(({ from }) => from !== "practice") })}>
            Remove {practice} practice {practice === 1 ? "find" : "finds"}
          </button>
        )}
        {save.finds.length > 0 && (sure
          ? <button type="button" className="quiet" onClick={() => { update({ finds: [], login: "", started: today() }); setSure(false); }}>Yes, delete all progress on this device</button>
          : <button type="button" className="quiet" onClick={() => setSure(true)}>Start over</button>)}
        {ONLINE && <a className="quiet" href="#DE-0">Open the full atlas, without locks</a>}
      </div>
      <p className="aside">
        Rarity says how often people report a species on iNaturalist compared with its own group, not how many exist.
        Records and photos come from the iNaturalist open dataset, November 2026. Most icons are based on{" "}
        <a href="https://game-icons.net" target="_blank" rel="noreferrer">game-icons.net</a>,{" "}
        <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noreferrer">CC BY 3.0</a>, redrawn
        as hexagons. Umwelt is not affiliated with iNaturalist.
      </p>
    </section>
  );
}
