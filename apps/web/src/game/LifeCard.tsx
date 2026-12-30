import { ROOT, commonName, presentChildren, shortName, speciesTotal } from "../data/country";
import { LIFE_ID, useGroupTexts } from "../data/texts";
import { HexIcon } from "../hex/HexShape";
import { useApp } from "../ui/app";
import { Legend } from "../world/Branches";
import { Article } from "./GroupCard";
import { MapButton } from "./MapButton";
import { Sheet } from "./Sheet";
import type { Game } from "./useGame";

/** What life is, and the kingdoms it is sorted into, in the game and beyond. */
export function LifeCard({ game, onMap, onKingdom, onClose }: {
  game: Game;
  /** Leads to the place of a taxon on the map. */
  onMap: (taxon: number) => void;
  onKingdom: (taxon: number) => void;
  onClose: () => void;
}) {
  const { country, language, t } = useApp();
  const name = commonName(country, ROOT, language);
  const texts = useGroupTexts(language);
  const whole = game.viewOf(country.file.country.id);
  return (
    <Sheet label={name} className="group-card" onClose={onClose}>
      <h2>{name}</h2>
      <div className="ways"><MapButton onClick={() => onMap(ROOT)} /></div>
      {texts === "failed" && <p>{t.group.failed}</p>}
      {texts && texts !== "failed" && texts[LIFE_ID] && <Article text={texts[LIFE_ID]} />}
      <Legend />
      <h3>{t.life.kingdoms}</h3>
      <p>{t.life.sorted}</p>
      {texts && texts !== "failed" && texts.kingdoms && <Article text={texts.kingdoms} />}
      <p>{t.life.inPlay}</p>
      <ul className="kingdoms">
        {presentChildren(country, whole, ROOT).map((taxon) => (
          <li key={taxon}>
            <button type="button" onClick={() => onKingdom(taxon)}>
              <HexIcon taxon={taxon} />
              <b>{shortName(commonName(country, taxon, language), language)}</b>
              <small>{t.speciesOutOf(game.found.get(taxon) ?? 0, speciesTotal(whole, taxon))}</small>
            </button>
          </li>
        ))}
      </ul>
      <h3>{t.life.others}</h3>
      <p>{t.life.notInPlay}</p>
      <p>{t.life.unsettled}</p>
      <p>
        <a href={`https://www.inaturalist.org/taxa/${LIFE_ID}`} target="_blank" rel="noreferrer">{t.life.page}</a>
      </p>
    </Sheet>
  );
}
