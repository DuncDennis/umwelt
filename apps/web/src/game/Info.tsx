import { BITS_PER_TIER, TIERS } from "@umwelt/game-core";
import { KINGDOMS, isSpecies, lineage, speciesPerTier, speciesTotal, tierOf, typicalOneIn, type AreaView } from "../data/country";
import { Emblem } from "../hex/Emblem";
import { Frame, SpeciesIcon } from "../hex/SpeciesIcon";
import { formatOdds } from "../text";
import { useApp } from "../ui/app";
import { Legend } from "../world/Branches";
import { legalTitle } from "./Legal";
import { BETA, VERSION } from "../version";
import { Sheet } from "./Sheet";
import { installBrowser } from "./install";

/** Where the data come from. What each one gives is in the texts. */
const SOURCES = [
  ["records", "iNaturalist", "https://github.com/inaturalist/inaturalist-open-data"],
  ["relatives", "Open Tree of Life", "https://tree.opentreeoflife.org/"],
  ["texts", "Wikipedia", "https://www.wikipedia.org/"],
  ["plants", "EuroVegChecklist", "https://doi.org/10.1111/avsc.12257"],
  ["fungi", "FungalTraits", "https://doi.org/10.1007/s13225-020-00466-2"],
  ["birds", "AVONET", "https://doi.org/10.1111/ele.13898"],
  ["land", "ESA WorldCover", "https://esa-worldcover.org/"],
  ["borders", "Natural Earth", "https://www.naturalearthdata.com/"],
] as const;

/** The red fox. Every level above it is on the map, and its order has an icon of its own. */
const EXAMPLE = 42069;

/** What the game is about, how to read the map and the rarity, and where the data come from. The credits have to stay. */
export function Info({ whole, onInstall, onLegal, onClose }: {
  whole: AreaView;
  onInstall: () => void;
  onLegal: () => void;
  onClose: () => void;
}) {
  const { country, t } = useApp();
  const counts = speciesPerTier(country, whole);
  const kingdoms = KINGDOMS.map((id) => country.positionOf.get(id)!);
  const [animals, plants, fungi] = kingdoms.map((kingdom) => formatOdds(typicalOneIn(country, whole, kingdom), t));
  const [animalSpecies, plantSpecies, fungusSpecies] = kingdoms.map((kingdom) => speciesTotal(whole, kingdom));
  /** The border below a tier, as how many times rarer than the average. */
  const from = (tier: number) => 2 ** (BITS_PER_TIER * (tier - 1));
  return (
    <Sheet label={t.info.title} className="info" onClose={onClose}>
      <h2>{t.info.title}</h2>
      <p>{t.info.about}</p>
      <p>{t.info.region}</p>
      <p>{t.info.name}</p>
      {installBrowser() && <p><button type="button" className="quiet" onClick={onInstall}>{t.install.title}</button></p>}
      <h3>{t.info.login}</h3>
      <p>{t.info.noLogin}</p>
      <h3>{t.info.faq}</h3>
      <div className="faq">
        {t.info.questions.map(({ question, answer }) => (
          <details key={question}>
            <summary>
              {question}
              <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m4 7 6 6 6-6" /></svg>
            </summary>
            {answer.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
          </details>
        ))}
      </div>
      <h3>{t.info.map}</h3>
      <p>{t.info.hierarchy}</p>
      <p>{t.info.unlocking}</p>
      <p>{t.info.legend}</p>
      <Legend />
      <p>{t.info.counts}</p>
      <p>{t.info.generated}</p>
      <h3>{t.info.levels}</h3>
      <p>{t.info.icon}</p>
      <ol className="borders">
        {lineage(country, country.positionOf.get(EXAMPLE)!).map((taxon, rank) => (
          <li key={taxon}>
            {isSpecies(country, taxon) ? <SpeciesIcon species={taxon} frame={tierOf(whole, taxon)} /> : <Emblem taxon={taxon} />}
            <b>{t.ranks[rank]}</b>
            <span>{t.info.borders[rank]}</span>
          </li>
        ))}
      </ol>
      <p>{t.info.shared}</p>
      <h3>{t.info.data}</h3>
      <p>{t.info.selection}</p>
      <p>{t.info.minimum(whole.totals.species, animalSpecies!, plantSpecies!, fungusSpecies!)}</p>
      <p>{t.info.leftOut}</p>
      <h3>{t.info.rarity}</h3>
      <p><span aria-hidden="true">⚠️</span> {t.info.notNature}</p>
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
      <h3>{t.tags.how}</h3>
      <p>{t.tags.sources}</p>
      <h3>{t.info.sources}</h3>
      <ul className="sources">
        {SOURCES.map(([what, name, address]) => (
          <li key={what}>{t.info.from[what]}: <a href={address} target="_blank" rel="noreferrer">{name}</a></li>
        ))}
      </ul>
      <p>{t.info.icons}</p>
      <p>{t.info.notAffiliated}</p>
      <h3>{t.info.project}</h3>
      <p>{t.legal.privacy[0]!.text}</p>
      <p><button type="button" className="quiet" onClick={onLegal}>{legalTitle(t)}</button></p>
      <p>{t.info.open}</p>
      <p><a className="quiet" href="https://github.com/DuncDennis/umwelt" target="_blank" rel="noreferrer">{t.info.code}</a></p>
      <p><small>{t.info.version(VERSION, BETA)}</small></p>
    </Sheet>
  );
}
