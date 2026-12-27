import { commonName, isSpecies, speciesTotal } from "../data/country";
import { DarkHex } from "../hex/DarkHex";
import { HexLock } from "../hex/HexShape";
import { inArea } from "../text";
import { useAtlas } from "../ui/atlas";
import { isNamed } from "../world/light";
import { Sheet } from "./Sheet";
import type { Game } from "./useGame";

/** What the player learns about a locked region: its rank and size, but not what it is. Only a kingdom has its name and icon. */
export function LockedCard({ taxon, game, onClose }: { taxon: number; game: Game; onClose: () => void }) {
  const { country, language, t } = useAtlas();
  const place = inArea(country.areas.find(({ id }) => id === game.area)!, language);
  const here = speciesTotal(game.viewOf(game.area), taxon);
  const species = isSpecies(country, taxon);
  const named = isNamed(country, game.unlocked, taxon);
  const title = named ? commonName(country, taxon, language) : species ? t.world.unknownSpecies : t.world.lockedRegion;
  return (
    <Sheet label={title} onClose={onClose}>
      <div className="portrait">{named ? <DarkHex taxon={taxon} /> : <span className="dark-hex"><HexLock /></span>}</div>
      <h2>{title}</h2>
      <p>{species ? t.locked.species : t.locked.group(country.file.taxa.rank[taxon]!)}</p>
      {!species && <p>{here > 0 ? t.locked.recorded(here, place) : t.locked.nobody(place)}</p>}
    </Sheet>
  );
}
