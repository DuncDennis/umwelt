import { HexIcon } from "./HexShape";

/** Stands for a species without a picture: a dark hexagon with the icon of its closest group. */
export function DarkHex({ taxon }: { taxon: number }) {
  return <span className="dark-hex"><HexIcon taxon={taxon} fine closest /></span>;
}
