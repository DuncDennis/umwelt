export const TIERS = ["common", "uncommon", "rare", "epic", "legendary"] as const;
export type Tier = (typeof TIERS)[number];

/** Share of a group's species that falls at or below each tier. */
const TIER_LIMITS: readonly number[] = [0.4, 0.7, 0.88, 0.97, 1];

export interface LocalCount {
  /** Records of the species in this area and month. */
  species: number;
  /** Records of its whole group, such as birds, in the same area and month. */
  group: number;
  /** The species' share of its group in the wider region, above 0 and at most 1. */
  regionalShare: number;
}

/**
 * How surprising a record is, in bits: -log2 of the species' share of its group.
 * Areas with few records lean on the wider region. `smoothing` is the number of
 * records at which the area and the region count equally.
 */
export function rarityBits(count: LocalCount, smoothing = 50): number {
  const { species, group, regionalShare } = count;
  if (species < 0 || group < species) {
    throw new RangeError("species must be between 0 and group");
  }
  if (!(regionalShare > 0 && regionalShare <= 1)) {
    throw new RangeError("regionalShare must be above 0 and at most 1");
  }
  if (!(smoothing > 0)) throw new RangeError("smoothing must be above 0");
  return -Math.log2((species + smoothing * regionalShare) / (group + smoothing));
}

/**
 * Sorts the species of one group into tiers by rank, so that every group has
 * common and legendary species. Species with equal rarity share a tier.
 */
export function assignTiers(bitsBySpecies: ReadonlyMap<number, number>): Map<number, Tier> {
  const sorted = [...bitsBySpecies.values()].sort((a, b) => a - b);
  const tiers = new Map<number, Tier>();
  for (const [taxonId, bits] of bitsBySpecies) {
    const rank = (sorted.indexOf(bits) + 1) / sorted.length;
    const index = TIER_LIMITS.findIndex((limit) => rank <= limit);
    tiers.set(taxonId, TIERS[index]!);
  }
  return tiers;
}
