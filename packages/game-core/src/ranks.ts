export const RANKS = ["kingdom", "phylum", "class", "order", "family", "genus", "species"] as const;
export type Rank = (typeof RANKS)[number];

/**
 * The taxon ids from kingdom to species, one slot per rank. A slot is null when the
 * taxonomy skips that rank, or when the find was only identified to a higher rank.
 */
export type Path = readonly (number | null)[];

export function at(path: Path, rank: Rank): number | null {
  return path[RANKS.indexOf(rank)] ?? null;
}
