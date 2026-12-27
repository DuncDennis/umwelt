import { lineage } from "../data/country";
import { useAtlas } from "../ui/atlas";
import { shapeOf } from "../ui/GroupIcon";
import { HexIcon } from "./HexShape";

/** Stands for a taxon that the player has not found: a dark hexagon with the icon of its closest group. */
export function DarkHex({ taxon }: { taxon: number }) {
  const { country } = useAtlas();
  const group = lineage(country, taxon).findLast((above) => shapeOf(country.file.taxa.name[above]!));
  return <span className="dark-hex">{group !== undefined && <HexIcon taxon={group} />}</span>;
}
