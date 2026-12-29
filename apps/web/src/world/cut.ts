import { SHEET, STEPS, X, Y } from "./grid";

/** Worse than any border, for a cut that leaves loose cells. */
const BROKEN = 1e6;
/** Directions to try for each cut. */
const ANGLES = 24;
/** A part below this share of the area may be cut off around a corner. */
const CORNER = 0.35;

/** The value that has `rank` smaller ones. Reorders the list. */
function smallest(list: Float64Array, rank: number): number {
  let [low, high] = [0, list.length - 1];
  while (low < high) {
    const pivot = list[(low + high) >> 1]!;
    let [i, j] = [low, high];
    while (i <= j) {
      while (list[i]! < pivot) i++;
      while (list[j]! > pivot) j--;
      if (i <= j) {
        [list[i], list[j]] = [list[j]!, list[i]!];
        i++;
        j--;
      }
    }
    if (rank <= j) high = j;
    else if (rank >= i) low = i;
    else break;
  }
  return list[rank]!;
}

/** The lines that a cut may follow: each one gives every cell a height, and the lowest cells become the first part. */
export type Ways = (area: Int32Array, size: number) => ((cell: number) => number)[];

/**
 * Cuts an area into a part of the wanted size and the rest, both connected wherever that is possible.
 * `bend` pushes the line about, so that borders wind like those on a map.
 */
export function cutter(bend: (cell: number, size: number) => number, ways?: Ways) {
  /** Which part a cell belongs to during one cut: 1, 2, or 0 for outside. */
  const part = new Uint8Array(SHEET);
  const seen = new Uint32Array(SHEET);
  let round = 0;
  const stack = new Int32Array(SHEET);

  /** The size of the connected piece around a cell. Its cells stay marked with the current round. */
  const flood = (start: number): number => {
    let [top, size] = [0, 0];
    stack[top++] = start;
    seen[start] = round;
    while (top > 0) {
      const cell = stack[--top]!;
      size++;
      for (let side = 0; side < 6; side++) {
        const next = cell + STEPS[side]!;
        if (seen[next] === round || part[next] !== part[cell]) continue;
        seen[next] = round;
        stack[top++] = next;
      }
    }
    return size;
  };

  /** Whether both parts are connected. */
  const whole = (area: Int32Array): boolean => {
    round++;
    let pieces = 0;
    for (const cell of area) {
      if (seen[cell] === round) continue;
      if (++pieces > 2) return false;
      flood(cell);
    }
    return true;
  };

  /** Cells that are cut off from the largest piece of their part. */
  const strays = (area: Int32Array): number[] => {
    if (whole(area)) return [];
    round++;
    const pieces: { start: number; size: number }[] = [];
    for (const cell of area) if (seen[cell] !== round) pieces.push({ start: cell, size: flood(cell) });
    round++;
    for (const one of [1, 2]) {
      const largest = pieces.filter(({ start }) => part[start] === one).sort((a, b) => b.size - a.size)[0];
      if (largest) flood(largest.start);
    }
    return [...area].filter((cell) => seen[cell] !== round);
  };

  const border = (area: Int32Array): number => {
    let length = 0;
    for (const cell of area) {
      for (let side = 0; side < 3; side++) {
        const next = cell + STEPS[side]!;
        if (part[next] !== 0 && part[next] !== part[cell]) length++;
      }
    }
    return length;
  };

  /** The best cut, or with `choice` the next best ones that leave both parts connected, if there are that many. */
  return (area: Int32Array, size: number, choice = 0): [Int32Array, Int32Array] | null => {
    const along = new Float64Array(area.length);
    const bends = Float64Array.from(area, (cell) => bend(cell, area.length));
    let best: { score: number; first: Uint8Array } | null = null;
    /** Different cuts without loose cells, by their first part. Only small areas need more than the best one. */
    const others = new Map<string, { score: number; first: Uint8Array }>();
    /** A small part is cut off in a curve around a corner, because a straight line would leave a thin strip. */
    const small = Math.min(size, area.length - size) < area.length * CORNER;
    const own = ways?.(area, size);
    for (let i = 0; i < (own?.length ?? (small ? 2 : 1) * ANGLES); i++) {
      const angle = (2 * Math.PI * (i + 0.27)) / ANGLES;
      const [ax, ay] = [Math.cos(angle), Math.sin(angle)];
      // The tiny last term decides between cells on the same line.
      for (let j = 0; j < area.length; j++) along[j] = X[area[j]!]! * ax + Y[area[j]!]! * ay + area[j]! * 1e-9;
      if (own) {
        for (let j = 0; j < area.length; j++) along[j] = own[i]!(area[j]!) + area[j]! * 1e-9;
      } else if (i >= ANGLES) {
        const corner = area[along.indexOf(Math.min(...along))]!;
        const side = size < area.length / 2 ? 1 : -1;
        for (let j = 0; j < area.length; j++) along[j] = side * Math.hypot(X[area[j]!]! - X[corner]!, Y[area[j]!]! - Y[corner]!) + area[j]! * 1e-9;
      }
      for (let j = 0; j < area.length; j++) along[j]! += bends[j]!;
      const limit = smallest(along.slice(), size);
      for (let j = 0; j < area.length; j++) part[area[j]!] = along[j]! < limit ? 1 : 2;
      const length = border(area);
      if (choice === 0 && best && length >= best.score) continue;
      const cut = { score: length + (whole(area) ? 0 : BROKEN), first: Uint8Array.from(area, (cell) => part[cell]!) };
      if (!best || cut.score < best.score) best = cut;
      if (choice > 0 && cut.score < BROKEN) others.set(cut.first.join(""), cut);
    }
    if (choice > 0) {
      best = [...others.values()].sort((a, b) => a.score - b.score)[choice] ?? null;
      if (!best) {
        for (const cell of area) part[cell] = 0;
        return null;
      }
    }
    area.forEach((cell, j) => (part[cell] = best!.first[j]!));
    if (best!.score >= BROKEN) mend(area);
    const result: [Int32Array, Int32Array] = [area.filter((cell) => part[cell] === 1), area.filter((cell) => part[cell] === 2)];
    for (const cell of area) part[cell] = 0;
    return result;
  };

  /** Swaps cells that were cut off against cells at the border, one pair at a time. */
  function mend(area: Int32Array) {
    for (let tries = 0; tries < 60; tries++) {
      const cut = strays(area);
      if (cut.length === 0) return;
      const stray = cut[0]!;
      const own = part[stray]!;
      part[stray] = 3 - own;
      let choice = -1;
      let least = Infinity;
      for (const cell of area) {
        if (cell === stray || part[cell] === own) continue;
        const touches = STEPS.some((step) => part[cell + step] === own && !cut.includes(cell + step));
        if (!touches) continue;
        part[cell] = own;
        const left = strays(area).length;
        part[cell] = 3 - own;
        if (left < least) [choice, least] = [cell, left];
        if (left === 0) break;
      }
      if (choice < 0) {
        part[stray] = own;
        return;
      }
      part[choice] = own;
    }
  }
}
