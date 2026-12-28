export const TIERS = ["common", "uncommon", "rare", "epic", "legendary"] as const;
export type Tier = (typeof TIERS)[number];

/**
 * The share of an area's records below which a tier begins, counted from the least recorded species.
 * One record in 1,000 is of a legendary species, one in 100 of an epic or legendary one, and so on.
 */
export const RARER_THAN = { legendary: 0.001, epic: 0.01, rare: 0.05, uncommon: 0.2 } as const;

/**
 * Sorts the species of an area into tiers by their number of records. All species are compared
 * together, whether bird, beetle or moss. A tier is a share of the records and not a number of
 * species: a few common species make up most records. Species with equally many records share a tier.
 */
export function assignTiers(recordsBySpecies: ReadonlyMap<number, number>): Map<number, Tier> {
  const speciesWith = new Map<number, number>();
  let total = 0;
  for (const records of recordsBySpecies.values()) {
    if (!(records > 0)) throw new RangeError("records must be above 0");
    speciesWith.set(records, (speciesWith.get(records) ?? 0) + 1);
    total += records;
  }
  const tierWith = new Map<number, Tier>();
  let rarer = 0;
  for (const [records, species] of [...speciesWith].sort(([a], [b]) => a - b)) {
    const own = records * species;
    // The middle of its own share decides. Where hundreds of species have a single record, these are
    // a large part of all records, and a single record is nothing special.
    tierWith.set(records, tierFor((rarer + own / 2) / total));
    rarer += own;
  }
  return new Map([...recordsBySpecies].map(([taxonId, records]) => [taxonId, tierWith.get(records)!]));
}

function tierFor(rarerShare: number): Tier {
  if (rarerShare < RARER_THAN.legendary) return "legendary";
  if (rarerShare < RARER_THAN.epic) return "epic";
  if (rarerShare < RARER_THAN.rare) return "rare";
  if (rarerShare < RARER_THAN.uncommon) return "uncommon";
  return "common";
}
