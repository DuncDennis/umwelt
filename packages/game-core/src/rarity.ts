export const TIERS = ["common", "uncommon", "rare", "epic", "legendary"] as const;
export type Tier = (typeof TIERS)[number];

/**
 * The rarest tiers' share of a group's records: one bird record in 1,000 is of a
 * legendary species, one in 100 is of an epic or legendary one, and so on.
 */
export const RARER_THAN = { legendary: 0.001, epic: 0.01, rare: 0.05, uncommon: 0.2 } as const;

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
 * Sorts the species of one group into tiers by how many of the group's records
 * go to rarer species. A tier is therefore a chance of encounter and
 * not a fixed number of species: a few common birds make up most bird records.
 * Species with equal rarity share a tier.
 */
export function assignTiers(bitsBySpecies: ReadonlyMap<number, number>): Map<number, Tier> {
  const countAt = new Map<number, number>();
  let total = 0;
  for (const bits of bitsBySpecies.values()) {
    countAt.set(bits, (countAt.get(bits) ?? 0) + 1);
    total += 2 ** -bits;
  }
  const tierAt = new Map<number, Tier>();
  let rarer = 0;
  for (const [bits, count] of [...countAt].sort(([a], [b]) => b - a)) {
    const share = 2 ** -bits / total;
    // Half of its own share, so that the only species of a group is common.
    tierAt.set(bits, tierFor(rarer + share / 2));
    rarer += share * count;
  }
  return new Map([...bitsBySpecies].map(([taxonId, bits]) => [taxonId, tierAt.get(bits)!]));
}

function tierFor(rarerShare: number): Tier {
  if (rarerShare < RARER_THAN.legendary) return "legendary";
  if (rarerShare < RARER_THAN.epic) return "epic";
  if (rarerShare < RARER_THAN.rare) return "rare";
  if (rarerShare < RARER_THAN.uncommon) return "uncommon";
  return "common";
}
