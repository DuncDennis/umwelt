import { BITS_PER_TIER, TIERS } from "@umwelt/game-core";
import { KINGDOMS, speciesPerTier, typicalOneIn, type AreaView } from "../data/country";
import { Frame } from "../hex/FacetPhoto";
import { formatOdds } from "../text";
import { useApp } from "../ui/app";
import { legalTitle } from "./Legal";
import { BETA, VERSION } from "../version";
import { Sheet } from "./Sheet";
import { installBrowser } from "./install";

/** How to read the map and the rarity. The credits below have to stay. */
export function Info({ whole, onInstall, onLegal, onClose }: {
  whole: AreaView;
  onInstall: () => void;
  onLegal: () => void;
  onClose: () => void;
}) {
  const { country, t } = useApp();
  const counts = speciesPerTier(country, whole);
  const [animals, plants, fungi] = KINGDOMS.map((id) => formatOdds(typicalOneIn(country, whole, country.positionOf.get(id)!), t));
  /** The border below a tier, as how many times rarer than the average. */
  const from = (tier: number) => 2 ** (BITS_PER_TIER * (tier - 1));
  return (
    <Sheet label={t.info.title} onClose={onClose}>
      <h2>{t.info.title}</h2>
      <p>{t.info.hexagons}</p>
      {installBrowser() && <p><button type="button" className="quiet" onClick={onInstall}>{t.install.title}</button></p>}
      <h3>{t.info.rarity}</h3>
      <p><b>{t.info.notNature}</b></p>
      <p>{t.info.rule(2 ** BITS_PER_TIER)} {t.info.average(animals!, plants!, fungi!)}</p>
      <ul className="tiers">
        {TIERS.map((tier, i) => (
          <li key={tier}>
            <Frame tier={tier} />
            <b>{t.tiers[tier]}</b>
            <span>{t.info.frames[tier]}</span>
            <small>{t.info.rarer(i === 0 ? null : from(i), i === TIERS.length - 1 ? null : from(i + 1))}</small>
            <small>{t.info.species(counts[i]!)}</small>
          </li>
        ))}
      </ul>
      <p><small>{t.info.formula(BITS_PER_TIER)}</small></p>
      <p>{t.info.places}</p>
      <p>{t.info.rarityData}</p>
      <h3>{t.info.sources}</h3>
      <p>{t.info.data}</p>
      <p>
        {t.info.icons}{" "}
        <a href="https://game-icons.net" target="_blank" rel="noreferrer">game-icons.net</a>,{" "}
        <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noreferrer">CC BY 3.0</a>,{" "}
        {t.info.redrawn}
      </p>
      <p>{t.info.notAffiliated}</p>
      <p>{t.info.version(VERSION, BETA)}</p>
      <p><button type="button" className="quiet" onClick={onLegal}>{legalTitle(t)}</button></p>
      <p><a className="quiet" href="https://github.com/DuncDennis/umwelt" target="_blank" rel="noreferrer">{t.info.code}</a></p>
    </Sheet>
  );
}
