import { ROOT, isSpecies, presentChildren, type AreaView, type Country } from "../data/country";
import { cutter } from "./cut";
import { ROW, SHEET, STEPS, X, Y } from "./grid";
import { around } from "./layout";
import { hills } from "./noise";

/** How taxa are related: a taxon, or the branches of a split. A split with more than two branches is unresolved. */
export type Tree = number | readonly Tree[];
/** The tree of the groups directly in a group, by taxon id. Written by pipeline/tree.py. */
export type Relatives = Readonly<Record<string, Tree>>;

/** Where each continent grows: direction from the first one in degrees, clockwise from the east. */
const DIRECTION = [0, 114, 64];
/** Sea between two continents while they grow, in cells. */
const STRAIT = 9;
/** Sea between two continents in the end, when they lie like the kingdoms in the logo. */
const OCEAN = 12;
/** The side of the second largest continent: -1 for the left, as in the logo, and 1 for the right. The third one takes the other side. */
const SIDE = -1;

/** What decides the look of the land. The noise is made from fixed seeds, so the same numbers always give the same map. */
export interface Shape {
  /** Another number gives another map by the same rules. */
  seed: number;
  /** How far the coast of a kingdom strays from a circle. 0 is a circle. */
  coast: number;
  /** How far the coast of an island strays from the shape of its area. */
  shores: number;
  /** How far borders stray from straight lines. */
  bend: number;
  /** The width of the water between islands. */
  water: number;
  /** Whether every order is an island too. */
  orders: boolean;
}
export const SHAPE: Shape = { seed: 0, coast: 1, shores: 1, bend: 1, water: 1, orders: false };

/** Areas up to this many cells are cut again in another way when a group in them falls apart. */
const SMALL = 60;

/** Water around an island, so that neighbours stay apart. */
const shore = (land: number, water: number) => Math.ceil(water * (5.5 * Math.sqrt(land) + 6));
/** Orders of one class have a narrow channel between them. */
const channel = (land: number) => Math.ceil(4.6 * Math.sqrt(land) + 3);

/**
 * Every kingdom is a continent, every phylum and class an island of it, and every smaller group
 * a country, a province or a district. Every group below the phyla is one connected area with exactly one hexagon
 * per species. Down to the families, land is divided where evolution divided, so the closest relatives share a border.
 * Returns the cell of each species, first species first, or -1 for those that are not in play.
 */
export function planWorld(country: Country, view: AreaView, relatives: Relatives, shape: Shape = SHAPE): number[] {
  const { id, rank, parent } = country.file.taxa;
  const classRank = country.file.ranks.indexOf("class");
  const cellOf = new Int32Array(country.size).fill(-1);
  const split = cutter((cell, size) => shape.bend * winding(cell, size, shape.seed * 1000));

  /** Kingdoms, phyla and classes have a coast. So does a smaller group that hangs directly on a phylum. */
  const isIsland = (taxon: number) => rank[taxon]! <= classRank || rank[parent[taxon]!]! < classRank;
  const isOrder = (taxon: number) => shape.orders && rank[taxon] === classRank + 1 && !isIsland(taxon);
  /** Cells for a group without the water around it. */
  const inner = (taxon: number): number =>
    rank[taxon]! < classRank || (shape.orders && rank[taxon] === classRank)
      ? presentChildren(country, view, taxon).reduce((sum, child) => sum + room(child), 0)
      : view.species[taxon]!;
  const rooms = new Map<number, number>();
  /** Cells for a group and the water around it. */
  function room(taxon: number): number {
    if (isOrder(taxon)) return view.species[taxon]! + channel(view.species[taxon]!);
    if (!isIsland(taxon)) return view.species[taxon]!;
    if (!rooms.has(taxon)) {
      const land = inner(taxon);
      rooms.set(taxon, land + shore(land, shape.water));
    }
    return rooms.get(taxon)!;
  }

  const roomOf = (tree: Tree): number => (typeof tree === "number" ? room(tree) : tree.reduce<number>((sum, branch) => sum + roomOf(branch), 0));

  /** The branches of a group. Species and genera have no known tree, so they are all beside each other. */
  const branchesOf = (taxon: number): readonly Tree[] => {
    const children = presentChildren(country, view, taxon);
    const known = relatives[id[taxon]!];
    if (known === undefined) return children;
    const present = new Set(children);
    const prune = (tree: Tree): Tree[] => {
      if (typeof tree === "number") {
        const position = country.positionOf.get(tree);
        return position !== undefined && present.delete(position) ? [position] : [];
      }
      const branches = tree.flatMap(prune);
      return branches.length > 1 ? [branches.sort((a, b) => roomOf(b) - roomOf(a))] : branches;
    };
    const tree = prune(known)[0];
    if (present.size > 0) throw new Error("The tree lacks groups that are on the map. Run pipeline/tree.py.");
    return typeof tree === "object" ? tree : children;
  };

  /**
   * The area is cut in two again and again. Each cut follows the tree and leaves a short border.
   * Returns whether every group got a connected area.
   */
  const place = (taxa: readonly Tree[], area: Int32Array): boolean => {
    if (taxa.length > 1) {
      const sizes = taxa.map(roomOf);
      let first = 1;
      let size = sizes[0]!;
      while (first < taxa.length - 1 && size + sizes[first]! / 2 < area.length / 2) size += sizes[first++]!;
      const cut = (choice: number): boolean | null => {
        const parts = split(area, size, choice);
        if (!parts) return null;
        const one = place(taxa.slice(0, first), parts[0]);
        return place(taxa.slice(first), parts[1]) && one;
      };
      if (cut(0)) return true;
      // A star of four cells, for example, cannot be cut into two pairs, so the cut before it has to change.
      if (area.length <= SMALL) {
        for (let choice = 1; ; choice++) {
          const whole = cut(choice);
          if (whole) return true;
          if (whole === null) break;
        }
        cut(0);
      }
      return false;
    }
    const taxon = taxa[0]!;
    if (typeof taxon === "object") return place(taxon, area);
    if (isSpecies(country, taxon)) {
      cellOf[taxon] = area[0]!;
      return true;
    }
    const own = isIsland(taxon) || isOrder(taxon) ? emerge(area, inner(taxon), shape) : area;
    return place(branchesOf(taxon), own) && connected(own);
  };

  const taken = new Uint8Array(SHEET);
  const radius = (cells: number) => Math.sqrt((cells * 2.6) / Math.PI);
  const kingdoms = [...presentChildren(country, view, ROOT)].sort((a, b) => room(b) - room(a));
  const first = kingdoms.length > 0 ? radius(room(kingdoms[0]!)) : 0;
  kingdoms.forEach((kingdom, i) => {
    const size = room(kingdom);
    const angle = ((DIRECTION[i] ?? 200 + 40 * i) * Math.PI) / 180;
    const away = i === 0 ? 0 : first + radius(size) * 0.95 + STRAIT;
    const area = continent(away * Math.cos(angle), away * Math.sin(angle) - first * 0.6, size, taken, i, shape);
    for (const [cell] of around(area, STRAIT)) taken[cell] = 1;
    for (const cell of area) taken[cell] = 1;
    place([kingdom], area);
  });

  /** The kingdom of each species. */
  const kingdomOf = new Int32Array(country.size);
  for (let taxon = 0; taxon < country.size; taxon++) kingdomOf[taxon] = parent[taxon] === ROOT ? taxon : kingdomOf[parent[taxon]!]!;
  const moves = arrange(kingdoms.map((kingdom) => cellOf.filter((cell, taxon) => cell >= 0 && kingdomOf[taxon] === kingdom)));
  return Array.from(cellOf.subarray(country.firstSpecies), (cell, i) =>
    cell < 0 ? cell : cell + moves[kingdoms.indexOf(kingdomOf[country.firstSpecies + i]!)]!);
}

/**
 * How far to move each continent, so that they lie like the kingdoms in the logo: the first one above, the second one
 * below it on one side, and the third one on the other side, close to both. The whole map is in the middle of the sheet.
 */
export function arrange(continents: readonly Int32Array[], ocean = OCEAN): number[] {
  const taken = new Set<number>();
  const middles: number[] = [];
  const moves = continents.map((land, i) => {
    const middle = centre(land);
    if (i === 0) middles.push(MIDDLE);
    if (i > 0) {
      const blocked = new Uint8Array(SHEET);
      for (const cell of taken) blocked[cell] = 1;
      for (const [cell] of around(taken, ocean)) blocked[cell] = 1;
      const from = (cell: number, other: number) => [X[cell]! - X[other]!, Y[cell]! - Y[other]!] as const;
      /** The lower, the better this cell is for the centre of the continent. */
      const price = (cell: number) => {
        const [x, y] = from(cell, middles[0]!);
        // The lower hexagons of the logo lie 60 degrees below the horizon.
        if (i === 1) return Math.hypot(x, y) + 3 * Math.abs(x - SIDE * y * 0.5);
        return Math.hypot(x, y) + Math.hypot(...from(cell, middles[1]!));
      };
      const below = (cell: number) => {
        const [x, y] = from(cell, middles[0]!);
        return y >= 0 && (i === 1 || SIDE * x <= 0);
      };
      const inside = new Set(land);
      // The coast is enough to see whether the land is free.
      const coast = land.filter((cell) => STEPS.some((step) => !inside.has(cell + step)));
      const spots = Array.from(X, (_, cell) => cell).filter((cell) => !blocked[cell] && below(cell)).sort((a, b) => price(a) - price(b));
      const spot = spots.find((cell) => coast.every((edge) => blocked[edge + cell - middle] === 0));
      if (spot === undefined) throw new Error("The sheet is too small for the continents.");
      middles.push(spot);
    }
    const by = middles[i]! - middle;
    for (const cell of land) taken.add(cell + by);
    return by;
  });
  const half = (along: Float32Array) => {
    let [low, high] = [Infinity, -Infinity];
    for (const cell of taken) [low, high] = [Math.min(low, along[cell]!), Math.max(high, along[cell]!)];
    return (low + high) / 2;
  };
  const rows = Math.round(half(Y) / 1.5);
  const back = rows * ROW + Math.round(half(X) / Math.sqrt(3) - rows / 2);
  return moves.map((by) => by - back);
}

const MIDDLE = (SHEET - 1) / 2;

/** The cell of some land that is closest to its centre of mass. */
function centre(land: Int32Array): number {
  let [x, y] = [0, 0];
  for (const cell of land) [x, y] = [x + X[cell]! / land.length, y + Y[cell]! / land.length];
  const off = (cell: number) => Math.hypot(X[cell]! - x, Y[cell]! - y);
  return land.reduce((best, cell) => (off(cell) < off(best) ? cell : best), land[0]!);
}

/** How far a border strays from a straight line. Large areas have wide bends with small ones on them. */
export function winding(cell: number, size: number, seed: number): number {
  const [x, y] = [X[cell]!, Y[cell]!];
  if (size > 1500) return 30 * hills(x / 44, y / 44, seed + 11) + 4 * hills(x / 11, y / 11, seed + 12);
  if (size > 150) return 9 * hills(x / 15, y / 15, seed + 13);
  return size > 20 ? 2.2 * hills(x / 5, y / 5, seed + 14) : 0;
}

function connected(area: Int32Array): boolean {
  const open = new Set(area);
  return grow(area[0]!, area.length, () => 0, (cell) => open.has(cell)).length === area.length;
}

/** A piece of land with a natural outline around a point. */
function continent(x: number, y: number, size: number, taken: Uint8Array, i: number, { seed, coast }: Shape): Int32Array {
  const radius = Math.sqrt((size * 2.6) / Math.PI);
  const score = (cell: number) => {
    const [cx, cy] = [X[cell]!, Y[cell]!];
    return (
      coast * radius * 0.62 * hills(cx / (radius * 0.75), cy / (radius * 0.75), seed * 1000 + 31 + i) + coast * 5 * hills(cx / 9, cy / 9, seed * 1000 + 41) -
      Math.hypot((cx - x) / 1.1, cy - y)
    );
  };
  let start = 0;
  let least = Infinity;
  for (let cell = 0; cell < SHEET; cell++) {
    const off = (X[cell]! - x) ** 2 + (Y[cell]! - y) ** 2;
    if (off < least && !taken[cell]) [start, least] = [cell, off];
  }
  return grow(start, size, score, (cell) => cell >= 0 && cell < SHEET && !taken[cell]);
}

/** The land of an island inside its area. The rest, mostly along the edge, stays under water. */
function emerge(area: Int32Array, size: number, { seed, shores }: Shape): Int32Array {
  const inside = new Map<number, number>();
  for (const cell of area) inside.set(cell, 0);
  let edge = [...area].filter((cell) => STEPS.some((step) => !inside.has(cell + step)));
  for (let depth = 1; edge.length > 0; depth++) {
    for (const cell of edge) inside.set(cell, depth);
    edge = [...new Set(edge.flatMap((cell) => STEPS.map((step) => cell + step).filter((next) => inside.get(next) === 0)))];
  }
  const start = area.reduce((best, cell) => (inside.get(cell)! > inside.get(best)! ? cell : best), area[0]!);
  const score = (cell: number) => {
    const depth = inside.get(cell)!;
    // The outermost cells touch the next island, so they are the last to come up.
    return (depth === 1 ? -9 : Math.min(depth, 7)) + (shores > 0 ? shores * 2 * hills(X[cell]! / 6, Y[cell]! / 6, seed * 1000 + 51) : -0.05 * Math.hypot(X[cell]! - X[start]!, Y[cell]! - Y[start]!));
  };
  const land = grow(start, size, score, (cell) => inside.has(cell));
  if (land.length === size) return land;
  // An area in two pieces cannot be filled from one start.
  const chosen = new Set(land);
  return Int32Array.from([...land, ...[...area].filter((cell) => !chosen.has(cell)).slice(0, size - land.length)]);
}

/** Grows a connected area from one cell, always taking the best cell at its edge. */
export function grow(start: number, size: number, score: (cell: number) => number, open: (cell: number) => boolean): Int32Array {
  const cells: number[] = [];
  const seen = new Set([start]);
  // A heap with the best cell on top.
  const heap: { cell: number; score: number }[] = [];
  const push = (cell: number) => {
    const entry = { cell, score: score(cell) };
    let at = heap.push(entry) - 1;
    while (at > 0) {
      const above = (at - 1) >> 1;
      if (heap[above]!.score >= entry.score) break;
      heap[at] = heap[above]!;
      at = above;
    }
    heap[at] = entry;
  };
  const pop = (): number => {
    const top = heap[0]!.cell;
    const last = heap.pop()!;
    if (heap.length > 0) {
      let at = 0;
      for (;;) {
        let below = 2 * at + 1;
        if (below >= heap.length) break;
        if (below + 1 < heap.length && heap[below + 1]!.score > heap[below]!.score) below++;
        if (heap[below]!.score <= last.score) break;
        heap[at] = heap[below]!;
        at = below;
      }
      heap[at] = last;
    }
    return top;
  };
  push(start);
  while (cells.length < size && heap.length > 0) {
    const cell = pop();
    cells.push(cell);
    for (const step of STEPS) {
      const next = cell + step;
      if (seen.has(next) || !open(next)) continue;
      seen.add(next);
      push(next);
    }
  }
  return Int32Array.from(cells);
}
