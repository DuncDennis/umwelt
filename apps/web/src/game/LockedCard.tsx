import { commonName, isSpecies, speciesTotal } from "../data/country";
import { DarkHex } from "../hex/DarkHex";
import { HexLock } from "../hex/HexShape";
import { inArea } from "../text";
import { useApp } from "../ui/app";
import { isNamed } from "../world/light";
import { Rarity } from "./Rarity";
import { Sheet } from "./Sheet";
import type { Game } from "./useGame";

/** What the player learns about a locked region: its rank and size, but not what it is. Only a kingdom and a species in an unlocked genus have their name and icon, and that species also its rarity. */
export function LockedCard({ taxon, game, onClose }: { taxon: number; game: Game; onClose: () => void }) {
  const { country, language, t } = useApp();
  const { country: whole } = country.file;
  const species = isSpecies(country, taxon);
  const named = isNamed(country, game.unlocked, taxon);
  const scientific = country.file.taxa.name[taxon]!;
  const title = named ? commonName(country, taxon, language) : species ? t.world.unknownSpecies : t.world.lockedRegion;
  return (
    <Sheet label={title} onClose={onClose}>
      <div className="portrait">{named ? <DarkHex taxon={taxon} /> : <span className="dark-hex"><HexLock /></span>}</div>
      <h2>{title}</h2>
      {species && named && scientific !== title && <p className="names"><i>{scientific}</i></p>}
      <p>{species ? (named ? t.locked.namedSpecies : t.locked.species) : t.locked.group(country.file.taxa.rank[taxon]!)}</p>
      {species && named && <Rarity species={taxon} finds={[]} viewOf={game.viewOf} />}
      {!species && <p>{t.locked.recorded(speciesTotal(game.viewOf(whole.id), taxon), inArea(whole, language))}</p>}
    </Sheet>
  );
}
