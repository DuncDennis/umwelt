import { commonName, isSpecies, speciesTotal } from "../data/country";
import { FacetPhoto } from "../hex/FacetPhoto";
import { HexIcon } from "../hex/HexShape";
import { inArea } from "../text";
import { useAtlas } from "../ui/atlas";
import { Rarity } from "./Rarity";
import { Sheet } from "./Sheet";
import type { Game } from "./useGame";

/** What the player learns about a branch that is still dark: a name and a blurred glimpse. */
export function LockedCard({ taxon, game, onClose }: { taxon: number; game: Game; onClose: () => void }) {
  const { country, language, t } = useAtlas();
  const local = game.viewOf(game.save.area);
  const place = inArea(country.areas.find(({ id }) => id === game.save.area)!, language);
  const here = speciesTotal(local, taxon);
  const best = (here > 0 ? local : game.viewOf(country.file.country.id)).best[taxon]!;
  const name = commonName(country, taxon, language);
  return (
    <Sheet label={name} onClose={onClose}>
      <div className="portrait dim"><FacetPhoto species={best} rings={3} /></div>
      <h2 className="with-icon"><HexIcon taxon={taxon} />{name}</h2>
      {isSpecies(country, taxon) ? (
        <>
          <p>{t.locked.species}</p>
          <Rarity species={taxon} area={game.save.area} viewOf={game.viewOf} />
        </>
      ) : (
        <>
          <p>{t.locked.group(country.file.taxa.rank[taxon]!)}</p>
          <p>{here > 0 ? t.locked.recorded(here, place) : t.locked.nobody(place)}</p>
        </>
      )}
    </Sheet>
  );
}
