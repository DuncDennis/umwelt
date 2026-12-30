import { commonName, isSpecies, speciesTotal } from "../data/country";
import { Emblem } from "../hex/Emblem";
import { Clues } from "../tags/Tags";
import type { Tag } from "../tags/tags";
import { inArea } from "../text";
import { useApp } from "../ui/app";
import { isNamed } from "../world/light";
import { Rarity } from "./Rarity";
import { Sheet } from "./Sheet";
import type { Game } from "./useGame";

/** What the player learns about a locked region: its rank and size, but not what it is. Only a kingdom and a species in an unlocked genus have their name, and that species also its rarity. The tags of a species are clues for finding it. */
export function LockedCard({ taxon, game, onTag, onClose }: { taxon: number; game: Game; onTag: (tag: Tag) => void; onClose: () => void }) {
  const { country, language, t } = useApp();
  const { country: whole } = country.file;
  const species = isSpecies(country, taxon);
  const named = isNamed(country, game.unlocked, taxon);
  const scientific = country.file.taxa.name[taxon]!;
  const title = named ? commonName(country, taxon, language) : species ? t.world.unknownSpecies : t.world.lockedRegion;
  return (
    <Sheet label={title} onClose={onClose}>
      <div className="portrait"><Emblem taxon={taxon} large locked /></div>
      <h2>{title}</h2>
      {species && named && scientific !== title && <p className="names"><i>{scientific}</i></p>}
      <p>{species ? (named ? t.locked.namedSpecies : t.locked.species) : t.locked.group(country.file.taxa.rank[taxon]!)}</p>
      {species && <Clues species={taxon} onTag={onTag} />}
      {species && named && <Rarity species={taxon} finds={[]} viewOf={game.viewOf} />}
      {!species && <p>{t.locked.recorded(speciesTotal(game.viewOf(whole.id), taxon), inArea(whole, language))}</p>}
    </Sheet>
  );
}
