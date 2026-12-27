/** A repeatable number from 0 to 1 for a point of the lattice. */
function hash(x: number, y: number, seed: number): number {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 2147483629);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const smooth = (t: number) => t * t * (3 - 2 * t);

/** Smooth random hills from -1 to 1, with a size of about 1. The same place always has the same height. */
export function noise(x: number, y: number, seed: number): number {
  const [left, top] = [Math.floor(x), Math.floor(y)];
  const [u, v] = [smooth(x - left), smooth(y - top)];
  const upper = hash(left, top, seed) * (1 - u) + hash(left + 1, top, seed) * u;
  const lower = hash(left, top + 1, seed) * (1 - u) + hash(left + 1, top + 1, seed) * u;
  return (upper * (1 - v) + lower * v) * 2 - 1;
}

/** Hills with smaller hills on them. */
export function hills(x: number, y: number, seed: number): number {
  return (noise(x, y, seed) + noise(x * 2.1, y * 2.1, seed + 1) / 2 + noise(x * 4.3, y * 4.3, seed + 2) / 4) / 1.75;
}
