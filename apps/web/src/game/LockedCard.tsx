import { commonName, isSpecies, speciesTotal } from "../data/country";
import { DarkHex } from "../hex/DarkHex";
import { inArea } from "../text";
import { useAtlas } from "../ui/atlas";
import { Rarity } from "./Rarity";
import { Sheet } from "./Sheet";
import { SpeciesLink } from "./SpeciesCard";
import type { Game } from "./useGame";

/** What the player learns about a branch that is still dark: a name, but no picture. */
export function LockedCard({ taxon, game, onClose }: { taxon: number; game: Game; onClose: () => void }) {
  const { country, language, t } = useAtlas();
  const local = game.viewOf(game.area);
  const place = inArea(country.areas.find(({ id }) => id === game.area)!, language);
  const here = speciesTotal(local, taxon);
  const best = local.best[taxon]!;
  const name = commonName(country, taxon, language);
  return (
    <Sheet label={name} onClose={onClose}>
      <div className="portrait"><DarkHex taxon={taxon} /></div>
      <h2>{name}</h2>
      {isSpecies(country, taxon) ? (
        <>
          <p>{t.locked.species}</p>
          <p><SpeciesLink id={country.file.taxa.id[taxon]!} /></p>
          <Rarity species={taxon} area={game.area} viewOf={game.viewOf} />
        </>
      ) : (
        <>
          <p>{t.locked.group(country.file.taxa.rank[taxon]!)}</p>
          <p>{here > 0 ? t.locked.recorded(here, place, commonName(country, best, language)) : t.locked.nobody(place)}</p>
        </>
      )}
    </Sheet>
  );
}
