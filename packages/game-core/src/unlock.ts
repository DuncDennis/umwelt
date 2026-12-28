import { at, type Path } from "./ranks";

export interface World {
  /** All taxa that are unlocked, from kingdoms to species. */
  unlocked: ReadonlySet<number>;
  /** The species among them. */
  species: ReadonlySet<number>;
  /** For each find the taxa that it unlocked, from the kingdom down. */
  opened: number[][];
}

/**
 * Works out the whole state of a game from its finds. A species unlocks itself and every group above it.
 * A path that does not reach a species changes nothing.
 */
export function unlock(finds: readonly Path[]): World {
  const unlocked = new Set<number>();
  const species = new Set<number>();
  const opened = finds.map((path) => {
    const own = at(path, "species");
    if (own === null) return [];
    species.add(own);
    const fresh = path.filter((taxon) => taxon !== null && !unlocked.has(taxon)) as number[];
    for (const taxon of fresh) unlocked.add(taxon);
    return fresh;
  });
  return { unlocked, species, opened };
}
