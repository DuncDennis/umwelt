import { commonName } from "../data/country";
import { useApp } from "../ui/app";

/** The common and the scientific name of a species, or just the scientific one if it has no other. */
export function BothNames({ species }: { species: number }) {
  const { country, language } = useApp();
  const [common, scientific] = [commonName(country, species, language), country.file.taxa.name[species]!];
  return <span>{common !== scientific && common} <i>{scientific}</i></span>;
}
