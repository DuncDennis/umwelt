/** A species is typical of a state when it makes up at least this much more of the records there. */
export const TYPICAL_FROM = 2;
/** Fewer records than this say too little about a state. */
export const TYPICAL_RECORDS = 20;

/** How many times more often a species is reported in a state than in the whole country, within its kingdom. */
export function affinity(oneInCountry: number, oneInState: number): number {
  if (!(oneInCountry >= 1 && oneInState >= 1)) throw new RangeError("odds must be at least 1");
  return oneInCountry / oneInState;
}

export function isTypical(oneInCountry: number, oneInState: number, stateRecords: number): boolean {
  return stateRecords >= TYPICAL_RECORDS && affinity(oneInCountry, oneInState) >= TYPICAL_FROM;
}
