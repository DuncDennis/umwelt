import { lineage } from "../data/country";
import { useApp } from "../ui/app";
import { shapeOf } from "./icons";
import { HexIcon } from "./HexShape";
import { woodcutOf } from "./woodcuts";

/** Stands for a taxon that the player has not found: a dark hexagon with the icon of its closest group. */
export function DarkHex({ taxon }: { taxon: number }) {
  const { country } = useApp();
  const group = lineage(country, taxon).findLast((above) => {
    const name = country.file.taxa.name[above]!;
    return shapeOf(name) ?? woodcutOf(name);
  });
  return <span className="dark-hex">{group !== undefined && <HexIcon taxon={group} fine />}</span>;
}
