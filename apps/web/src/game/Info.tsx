import { TIERS } from "@umwelt/game-core";
import { recordsPerTier, type AreaView } from "../data/country";
import { Frame } from "../hex/FacetPhoto";
import { useApp } from "../ui/app";
import { Sheet } from "./Sheet";

/** How to read the map and the rarity. The credits below have to stay. */
export function Info({ whole, onClose }: { whole: AreaView; onClose: () => void }) {
  const { country, t } = useApp();
  const counts = recordsPerTier(country, whole);
  return (
    <Sheet label={t.info.title} onClose={onClose}>
      <h2>{t.info.title}</h2>
      <p>{t.info.hexagons}</p>
      <h3>{t.info.rarity}</h3>
      <p><b>{t.info.notNature}</b> {t.info.whyNot}</p>
      <p>{t.info.rule}</p>
      <ul className="tiers">
        {TIERS.map((tier, i) => {
          const { species, from, to } = counts[i]!;
          return (
            <li key={tier}>
              <Frame tier={tier} />
              <span><b>{t.tiers[tier]}</b> {t.info.shares[tier]}</span>
              <span>{t.info.frames[tier]}</span>
              <small>{t.info.counts(species, from, tier === "common" ? null : to)}</small>
            </li>
          );
        })}
      </ul>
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
    </Sheet>
  );
}
