export const TIERS = ["common", "uncommon", "rare", "epic", "legendary"] as const;
export type Tier = (typeof TIERS)[number];

/** The width of a tier in bits. With 2 bits, each tier is 4 times rarer than the one before. */
export const BITS_PER_TIER = 2;

/** Rounding must not lift a species over a border, for example where all species have equally many records. */
const TOLERANCE = 1e-9;

/** How surprising a record is, in bits, when it is of something that holds this share of all records. */
const surprise = (share: number) => -Math.log2(share);

/**
 * How surprising a record of a group is on average, in bits: the entropy of its records.
 * It rests on all records, so a single common species or many very rare ones hardly move it.
 */
export function averageSurprise(counts: Iterable<number>): number {
  const all = [...counts];
  const total = all.reduce((sum, count) => sum + count, 0);
  return all.reduce((sum, count) => sum + (count / total) * surprise(count / total), 0);
}

/**
 * Sorts the species of one group, such as all animals of an area, into tiers by their number of records.
 * A species is common when a record of it is no more surprising than the average record of the group.
 * Above that, a new tier begins every BITS_PER_TIER bits. A small group may not reach the highest tiers.
 */
export function assignTiers(recordsBySpecies: ReadonlyMap<number, number>): Map<number, Tier> {
  const counts = [...recordsBySpecies.values()];
  if (!counts.every((records) => records > 0)) throw new RangeError("records must be above 0");
  const total = counts.reduce((sum, records) => sum + records, 0);
  const average = averageSurprise(counts);
  return new Map([...recordsBySpecies].map(([taxonId, records]) => {
    const above = surprise(records / total) - average;
    const tier = Math.max(0, Math.ceil((above - TOLERANCE) / BITS_PER_TIER));
    return [taxonId, TIERS[Math.min(tier, TIERS.length - 1)]!];
  }));
}
