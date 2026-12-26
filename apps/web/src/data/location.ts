/** Where the player is, kept in the address so that links and the back button work. */
export interface Place {
  area: string;
  /** iNaturalist taxon ids. 0 stands for all life. */
  taxon: number;
  species: number | null;
}

const PATTERN = /^#?([A-Z]{2}(?:-[A-Z]{2})?)-(\d+)(?:-(\d+))?$/;

export function parsePlace(hash: string): Place | null {
  const match = PATTERN.exec(hash);
  if (!match) return null;
  return { area: match[1]!, taxon: Number(match[2]), species: match[3] ? Number(match[3]) : null };
}

export function formatPlace({ area, taxon, species }: Place): string {
  return `#${area}-${taxon}${species === null ? "" : `-${species}`}`;
}
