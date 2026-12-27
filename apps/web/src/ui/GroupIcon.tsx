import { useAtlas } from "./atlas";
import library from "./icons.json";

const taxa: Record<string, string> = library.taxa;
const shapes: Record<string, string> = library.shapes;

export function hasIcon(scientificName: string): boolean {
  return scientificName in taxa;
}

/** The icon of a kingdom, phylum, class or order. Built by icons/build.mjs from our own files. */
export function GroupIcon({ taxon }: { taxon: number }) {
  const { country } = useAtlas();
  const shape = shapes[taxa[country.file.taxa.name[taxon]!]!];
  if (!shape) return null;
  return (
    <svg className="group-icon" viewBox="0 0 512 512" aria-hidden="true" dangerouslySetInnerHTML={{ __html: shape }} />
  );
}
