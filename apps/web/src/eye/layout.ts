import { ROOT, isSpecies, presentChildren, speciesTotal, type AreaView, type Country } from "../data/country";
import { NEIGHBOURS, keyOf, rings, type Cell } from "../hex/grid";

/** One hexagon per species. A species keeps its place, whatever part of the map is shown. */
export interface Layout {
  cells: readonly Cell[];
  /** The species on each cell. */
  speciesAt: Int32Array;
  /** The cell of each species, or -1. */
  cellOf: Int32Array;
  /** Six neighbours per cell in the order of NEIGHBOURS, or -1 at the edge. */
  beside: Int32Array;
  /** The cell at a grid position. */
  at: ReadonlyMap<string, number>;
  /** Distance from the middle to the outer edge. */
  radius: number;
}

/** The cells closest to the middle, which together form a disc. */
function discOf(count: number): Cell[] {
  const reach = Math.ceil(Math.sqrt(count) * 0.62) + 3;
  const off = ({ x, y }: Cell) => x * x + y * y;
  return rings(reach).sort((a, b) => off(a) - off(b) || a.r - b.r || a.q - b.q).slice(0, count);
}

/**
 * Places all species so that every group of the tree, from kingdom to genus, is one connected
 * area with exactly one cell per species. The disc is cut in two again and again. Each
 * cut follows the tree and takes the straight line that leaves the shortest border.
 */
export function layOut(country: Country, view: AreaView): Layout {
  const count = speciesTotal(view, ROOT);
  const cells = discOf(count);
  const at = new Map(cells.map(({ q, r }, i) => [keyOf(q, r), i]));
  const beside = Int32Array.from(cells.flatMap(({ q, r }) => NEIGHBOURS.map(([dq, dr]) => at.get(keyOf(q + dq, r + dr)) ?? -1)));
  const speciesAt = new Int32Array(count).fill(-1);
  const cellOf = new Int32Array(country.size).fill(-1);
  const split = cutter(cells, beside);

  const place = (taxa: readonly number[], area: Int32Array) => {
    if (taxa.length > 1) {
      const sizes = taxa.map((taxon) => view.species[taxon]!);
      let first = 1;
      let size = sizes[0]!;
      while (first < taxa.length - 1 && size + sizes[first]! / 2 < area.length / 2) size += sizes[first++]!;
      const [one, other] = split(area, size);
      place(taxa.slice(0, first), one);
      place(taxa.slice(first), other);
    } else if (isSpecies(country, taxa[0]!)) {
      speciesAt[area[0]!] = taxa[0]!;
      cellOf[taxa[0]!] = area[0]!;
    } else {
      place(presentChildren(country, view, taxa[0]!), area);
    }
  };
  if (count > 0) place(presentChildren(country, view, ROOT), Int32Array.from(cells, (_, i) => i));
  const last = cells[count - 1];
  return { cells, speciesAt, cellOf, beside, at, radius: last ? Math.hypot(last.x, last.y) + 1 : 1 };
}

/** Worse than any border, for a cut that leaves loose cells. */
const BROKEN = 1e6;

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

/** Cuts an area into a part of the wanted size and the rest, both connected wherever that is possible. */
function cutter(cells: readonly Cell[], beside: Int32Array) {
  /** Which part a cell belongs to during one cut: 1, 2, or 0 for outside. */
  const part = new Uint8Array(cells.length);
  const seen = new Uint32Array(cells.length);
  let round = 0;
  const stack = new Int32Array(cells.length);
  const xs = Float64Array.from(cells, ({ x }) => x);
  const ys = Float64Array.from(cells, ({ y }) => y);

  /** The size of the connected piece around a cell. Its cells stay marked with the current round. */
  const flood = (start: number): number => {
    let [top, size] = [0, 0];
    stack[top++] = start;
    seen[start] = round;
    while (top > 0) {
      const cell = stack[--top]!;
      size++;
      for (let side = 0; side < 6; side++) {
        const next = beside[cell * 6 + side]!;
        if (next < 0 || seen[next] === round || part[next] !== part[cell]) continue;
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
        const next = beside[cell * 6 + side]!;
        if (next >= 0 && part[next] !== 0 && part[next] !== part[cell]) length++;
      }
    }
    return length;
  };

  return (area: Int32Array, size: number): [Int32Array, Int32Array] => {
    const angles = area.length > 3000 ? 5 : 12;
    const along = new Float64Array(area.length);
    let best: { score: number; first: Uint8Array } | null = null;
    for (let i = 0; i < angles; i++) {
      const angle = (Math.PI * (i + 0.27)) / angles;
      const [ax, ay] = [Math.cos(angle), Math.sin(angle)];
      // The tiny last term decides between cells on the same line.
      for (let j = 0; j < area.length; j++) along[j] = xs[area[j]!]! * ax + ys[area[j]!]! * ay + area[j]! * 1e-9;
      const limit = smallest(along.slice(), size);
      for (let j = 0; j < area.length; j++) part[area[j]!] = along[j]! < limit ? 1 : 2;
      const length = border(area);
      if (best && length >= best.score) continue;
      const score = length + (whole(area) ? 0 : BROKEN);
      if (!best || score < best.score) best = { score, first: Uint8Array.from(area, (cell) => part[cell]!) };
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
        const touches = NEIGHBOURS.some((_, side) => {
          const next = beside[cell * 6 + side]!;
          return next >= 0 && part[next] === own && !cut.includes(next);
        });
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
