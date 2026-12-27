import { commonName, speciesTotal } from "../data/country";
import { FacetPhoto } from "../hex/FacetPhoto";
import { HexIcon } from "../hex/HexShape";
import { useAtlas } from "../ui/atlas";
import { Sheet } from "./Sheet";
import type { Game } from "./useGame";

/** What the player learns about a branch that is still dark: a name and a blurred glimpse. */
export function LockedCard({ taxon, game, onClose }: { taxon: number; game: Game; onClose: () => void }) {
  const { country, language } = useAtlas();
  const local = game.viewOf(game.save.area);
  const { name: state } = country.areas.find(({ id }) => id === game.save.area)!;
  const here = speciesTotal(local, taxon);
  const best = (here > 0 ? local : game.viewOf(country.file.country.id)).best[taxon]!;
  const name = commonName(country, taxon, language);
  return (
    <Sheet label={name} onClose={onClose}>
      <div className="portrait dim"><FacetPhoto species={best} rings={3} /></div>
      <h2 className="with-icon"><HexIcon taxon={taxon} />{name}</h2>
      <p>This {country.file.ranks[country.file.taxa.rank[taxon]!]} is still dark. A single find from it lights it up.</p>
      <p>
        {here > 0
          ? `${here.toLocaleString("en")} of its species ${here === 1 ? "has" : "have"} been recorded in ${state}. The blur above is the one people report most.`
          : `Nobody has a confirmed record of it in ${state} yet.`}
      </p>
    </Sheet>
  );
}
