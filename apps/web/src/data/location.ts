/** Where the player is, kept in the address so that links and the back button work. */
export interface Place {
  area: string;
  /** iNaturalist taxon ids. 0 stands for all life. */
  taxon: number;
  /** Which part of a large taxon is shown. 0 is the first. */
  page: number;
  species: number | null;
}

const PATTERN = /^#?([A-Z]{2}(?:-[A-Z]{2})?)-(\d+)(?:p(\d+))?(?:-(\d+))?$/;

export function parsePlace(hash: string): Place | null {
  const match = PATTERN.exec(hash);
  if (!match) return null;
  return { area: match[1]!, taxon: Number(match[2]), page: Number(match[3] ?? 0), species: match[4] ? Number(match[4]) : null };
}

export function formatPlace({ area, taxon, page, species }: Place): string {
  return `#${area}-${taxon}${page ? `p${page}` : ""}${species === null ? "" : `-${species}`}`;
}
