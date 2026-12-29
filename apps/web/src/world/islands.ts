import { ROOT, isSpecies, presentChildren, type AreaView, type Country } from "../data/country";
import { cutter } from "./cut";
import { ROW, SHEET, STEPS, X, Y } from "./grid";
import { hills } from "./noise";
import { emerge, grow, planWorld, winding, type Relatives, type Tree } from "./plan";

/**
 * Other ways to grow the islands, to compare with planWorld. They keep its rules: one hexagon per species, every order,
 * family and genus is one connected area, and a species has one place at every zoom level.
 *
 * - `coast`: the islands of planWorld, but every kingdom is a continent of its own. planWorld gives animals and fungi one together.
 * - `round`: every class is a round island with wide water around it, and countries have even shapes.
 * - `orders`: every large order is an island, and the small ones of a class share one. The islands of a class lie close together.
 * - `whole`: every kingdom is one piece of land with a natural coast, and narrow rivers run between its classes.
 */
export const STYLES = ["coast", "round", "orders", "whole"] as const;
export type Style = (typeof STYLES)[number];
/** Where the kingdoms lie. The logo has the animals above, the plants below on the left and the fungi on the right. */
export const SPOTS = ["logo", "mirror"] as const;
export type Spots = (typeof SPOTS)[number];

const MIDDLE = (SHEET - 1) / 2;
/** Areas up to this many cells are cut again in another way when a group in them falls apart. */
const SMALL = 60;
/** Water between two kingdoms, in cells. */
const STRAIT = 12;
/** Orders from this size on have an island of their own. */
const LARGE = 25;

/** The sheet with small waves in it. */
const WX = X.map((x, cell) => x + 4.5 * hills(x / 13, Y[cell]! / 13, 61) + 1.2 * hills(x / 4, Y[cell]! / 4, 63));
const WY = Y.map((y, cell) => y + 4.5 * hills(X[cell]! / 13, y / 13, 71) + 1.2 * hills(X[cell]! / 4, y / 4, 73));

const radius = (cells: number) => Math.sqrt((cells * 2.6) / Math.PI);
/** A piece of land around the middle of the sheet. The rougher it is, the further its coast strays from a circle. */
function blob(size: number, rough: number, seed: number): Int32Array {
  const wide = Math.max(radius(size), 2);
  const score = (cell: number) => {
    const [x, y] = [X[cell]!, Y[cell]!];
    return wide * rough * hills(x / (wide * 0.8) + 7, y / (wide * 0.8) + 3, seed) + Math.min(3, wide * rough) * hills(x / 8, y / 8, seed + 5) - Math.hypot(x, y);
  };
  return grow(MIDDLE, size, score, (cell) => cell >= 0 && cell < SHEET);
}

/** The cell of each species in one kingdom, around the middle of the sheet. */
type Land = Map<number, number>;

/** Grows the kingdoms in one of the styles. `stand` puts them on the map. */
export function growKingdoms(country: Country, view: AreaView, relatives: Relatives, style: Style): Land[] {
  const { id, rank, parent } = country.file.taxa;
  const classRank = country.file.ranks.indexOf("class");
  const kingdoms = [...presentChildren(country, view, ROOT)].sort((a, b) => view.species[b]! - view.species[a]!);
  const kingdomOf = (taxon: number): number => (rank[taxon] === 0 ? taxon : kingdomOf(parent[taxon]!));
  if (style === "coast") {
    const plan = planWorld(country, view, { ...relatives, [ROOT]: kingdoms.map((kingdom) => id[kingdom]!) });
    const lands = new Map(kingdoms.map((kingdom) => [kingdom, new Map() as Land]));
    plan.forEach((cell, i) => cell >= 0 && lands.get(kingdomOf(country.firstSpecies + i))!.set(country.firstSpecies + i, cell));
    return [...lands.values()].map((land) => {
      const by = MIDDLE - centre([...land.values()]);
      return new Map([...land].map(([taxon, cell]) => [taxon, cell + by]));
    });
  }

  const cellOf = new Map<number, number>();
  const count = (taxon: number) => (isSpecies(country, taxon) ? 1 : view.species[taxon]!);
  /** Cells for a class with the water around it. */
  const rooms = new Map<number, number>();
  const roomOf = (tree: Tree): number => {
    if (typeof tree !== "number") return tree.reduce<number>((sum, branch) => sum + roomOf(branch), 0);
    if (rank[tree]! < classRank) return presentChildren(country, view, tree).reduce((sum, child) => sum + roomOf(child), 0);
    return rooms.get(tree) ?? count(tree);
  };

  const branchesOf = (taxon: number): readonly Tree[] => {
    const children = presentChildren(country, view, taxon);
    const known = relatives[taxon === ROOT ? ROOT : id[taxon]!];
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
    const tree = prune(known)[0]!;
    return typeof tree === "object" ? tree : children;
  };
  const leavesOf = (tree: Tree): number[] => (typeof tree === "number" ? [tree] : tree.flatMap(leavesOf));

  const split = cutter(winding);

  /** Halves the area again and again along the tree, until `leaf` takes it. Returns whether all leaves did so. */
  const place = (taxa: readonly Tree[], area: Int32Array, leaf: (taxon: number, area: Int32Array) => boolean): boolean => {
    if (taxa.length === 1) {
      const taxon = taxa[0]!;
      return typeof taxon === "object" ? place(taxon, area, leaf) : leaf(taxon, area);
    }
    const sizes = taxa.map(roomOf);
    let first = 1;
    let size = sizes[0]!;
    while (first < taxa.length - 1 && size + sizes[first]! / 2 < area.length / 2) size += sizes[first++]!;
    const cut = (choice: number): boolean | null => {
      const parts = split(area, size, choice);
      if (!parts) return null;
      const one = place(taxa.slice(0, first), parts[0], leaf);
      return place(taxa.slice(first), parts[1], leaf) && one;
    };
    if (cut(0)) return true;
    if (area.length <= SMALL) {
      for (let choice = 1; ; choice++) {
        const whole = cut(choice);
        if (whole) return true;
        if (whole === null) break;
      }
      cut(0);
    }
    return false;
  };

  const connected = (area: Int32Array) => {
    const open = new Set(area);
    return grow(area[0]!, area.length, () => 0, (cell) => open.has(cell)).length === area.length;
  };

  /** Gives every species in a group its cell. */
  const settle = (taxon: number, area: Int32Array): boolean => {
    if (isSpecies(country, taxon)) {
      cellOf.set(taxon, area[0]!);
      return true;
    }
    const inner = connected(area);
    const round = style !== "whole" && area.length > SMALL && rank[taxon]! <= classRank + 2;
    if (!round) return place(branchesOf(taxon), area, settle) && inner;
    const parts: [number, Int32Array][] = [];
    place(branchesOf(taxon), area, (child, own) => parts.push([child, own]) > 0);
    const rounded = relax(area, parts.map(([, own]) => own));
    if (parts.map(([child], i) => settle(child, rounded[i]!)).every(Boolean)) return inner;
    // Round shapes sometimes leave a corner that small groups cannot share. Straight cuts can be taken back.
    return place(branchesOf(taxon), area, settle) && inner;
  };

  /** The classes of a kingdom and the phylum of each. */
  const classesOf = (kingdom: number): number[] =>
    presentChildren(country, view, kingdom).flatMap((phylum) => presentChildren(country, view, phylum));

  /**
   * Divides land among the classes of a kingdom, with one hexagon of water between two classes and two between two phyla.
   * The water depends on where the coasts lie, so the shares are corrected until every class has its size.
   */
  const divide = (kingdom: number, seed: number): Map<number, Int32Array> => {
    const classes = classesOf(kingdom);
    for (const one of classes) rooms.set(one, Math.ceil(count(one) + 1.8 * Math.sqrt(count(one)) + 1));
    let best: { lands: Map<number, Int32Array>; short: number; spare: number } | null = null;
    for (let round = 0; round < 24; round++) {
      const area = blob(roomOf(kingdom), 0.42, seed);
      const parts: [number, Int32Array][] = [];
      const leaf = (taxon: number, own: Int32Array): boolean =>
        rank[taxon]! < classRank ? place(branchesOf(taxon), own, leaf) : parts.push([taxon, own]) > 0;
      place([kingdom], area, leaf);
      const owner = new Map(parts.flatMap(([taxon, own]) => Array.from(own, (cell) => [cell, taxon] as const)));
      const gives = (taxon: number, other: number) =>
        parent[taxon] !== parent[other] || count(taxon) > count(other) || (count(taxon) === count(other) && taxon > other);
      const lands = new Map<number, Int32Array>();
      let [short, spare] = [0, 0];
      for (const [taxon, own] of parts) {
        const dry = new Set(Array.from(own).filter((cell) => !STEPS.some((step) => {
          const other = owner.get(cell + step);
          return other !== undefined && other !== taxon && gives(taxon, other);
        })));
        const middle = dry.size > 0 ? centre([...dry]) : 0;
        const land = dry.size > 0 ? grow(middle, count(taxon), (cell) => -distance(cell, middle), (cell) => dry.has(cell)) : new Int32Array();
        lands.set(taxon, land);
        const missing = count(taxon) - land.length;
        short += missing;
        spare += dry.size - land.length;
        const step = missing > 0 ? missing + 1 : -(dry.size - count(taxon)) * 0.6;
        rooms.set(taxon, Math.max(count(taxon), Math.round(rooms.get(taxon)! + step)));
      }
      if (!best || short < best.short || (short === best.short && spare < best.spare)) best = { lands, short, spare };
    }
    if (best!.short > 0) best!.short = extend(best!.lands);
    if (best!.short > 0) throw new Error(`${style}: ${best!.short} species of kingdom ${id[kingdom]} have no land`);
    for (const one of classes) rooms.delete(one);
    return best!.lands;
  };
  /** Lets classes that lack some cells grow into free water beside them. Returns how many are still missing. */
  const extend = (lands: Map<number, Int32Array>): number => {
    const owner = new Map([...lands].flatMap(([taxon, own]) => Array.from(own, (cell) => [cell, taxon] as const)));
    let left = 0;
    for (const [taxon, own] of lands) {
      const cells = [...own];
      if (cells.length === 0) {
        // The class has lost all of its land, so it becomes an islet at the closest free place to a relative.
        const near = [...lands].find(([other, land]) => land.length > 0 && parent[other] === parent[taxon])?.[1][0] ?? [...owner.keys()][0]!;
        const free = [...swell(new Set(owner.keys()), 3)].filter((cell) => !owner.has(cell) && STEPS.every((step) => !owner.has(cell + step)));
        cells.push(free.sort((a, b) => distance(a, near) - distance(b, near))[0]!);
        owner.set(cells[0]!, taxon);
      }
      while (cells.length < count(taxon)) {
        const free = cells.flatMap((cell) => STEPS.map((step) => cell + step))
          .filter((cell) => !owner.has(cell) && STEPS.every((step) => (owner.get(cell + step) ?? taxon) === taxon));
        if (free.length === 0) break;
        const middle = centre(cells);
        const next = free.reduce((best, cell) => (distance(cell, middle) < distance(best, middle) ? cell : best));
        cells.push(next);
        owner.set(next, taxon);
      }
      left += count(taxon) - cells.length;
      lands.set(taxon, Int32Array.from(cells));
    }
    return left;
  };
  const distance = (a: number, b: number) => Math.hypot(X[a]! - X[b]!, Y[a]! - Y[b]!);

  /** Shares the sea between the classes like bubbles in a foam. Then a round island comes up in each bubble. */
  const bubbles = (kingdom: number, seed: number): Map<number, Int32Array> => {
    for (const one of classesOf(kingdom)) rooms.set(one, count(one) + Math.ceil(5.5 * Math.sqrt(count(one)) + 7));
    const area = blob(roomOf(kingdom), 0.25, seed);
    const parts: [number, Int32Array][] = [];
    const leaf = (taxon: number, own: Int32Array): boolean =>
      rank[taxon]! < classRank ? place(branchesOf(taxon), own, leaf) : parts.push([taxon, own]) > 0;
    place([kingdom], area, leaf);
    const rounded = relax(area, parts.map(([, own]) => own));
    rooms.clear();
    return new Map(parts.map(([taxon], i) => [taxon, emerge(rounded[i]!, count(taxon))]));
  };

  /** Every large order becomes an island. Those of a class lie close together, and so do the classes of a phylum. */
  const flock = (kingdom: number): Map<number | readonly number[], Int32Array> => {
    type Isles = Map<number | readonly number[], number[]>;
    /** Puts groups of islands around the largest one, each as a whole and close to its relatives. */
    const gather = (groups: { isles: Isles; size: number; kin: number }[], gap: number): Isles => {
      const taken = new Set<number>();
      const isles: Isles = new Map();
      const middles: [kin: number, middle: number][] = [];
      for (const group of groups.sort((a, b) => b.size - a.size)) {
        const cells = [...group.isles.values()].flat();
        const middle = centre(cells);
        const near = [...middles].sort(([a], [b]) => Math.abs(a - group.kin) - Math.abs(b - group.kin))[0]?.[1] ?? MIDDLE;
        const by = pack(cells, taken, gap, (at) => distance(at + middle - MIDDLE, MIDDLE) + 0.35 * distance(at + middle - MIDDLE, near));
        for (const [isle, own] of group.isles) isles.set(isle, shift(own, by));
        for (const cell of cells) taken.add(cell + by);
        middles.push([group.kin, middle + by]);
      }
      return isles;
    };
    const kinOf = (taxon: number) => leavesOf(branchesOf(taxon) as Tree);
    const group = (isles: Isles, kin: number) => ({ isles, kin, size: [...isles.values()].reduce((sum, own) => sum + own.length, 0) });
    const land = (isle: number | readonly number[], size: number, seed: number): Isles => new Map([[isle, [...blob(size, 0.34, 100 + 7 * seed)]]]);
    const phyla = presentChildren(country, view, kingdom).map((phylum) => {
      const classes = presentChildren(country, view, phylum).map((taxon) => {
        const kin = kinOf(taxon);
        const orders = rank[taxon]! > classRank ? [] : presentChildren(country, view, taxon);
        const large = orders.filter((order) => count(order) >= LARGE);
        const small = orders.filter((order) => count(order) < LARGE);
        const isle = group(new Map(), kinOf(phylum).indexOf(taxon));
        const parts = large.map((order) => group(land(order, count(order), order), kin.indexOf(order)));
        if (large.length === 0) parts.push(group(land(taxon, count(taxon), taxon), 0));
        else if (small.length > 0) {
          const size = small.reduce((sum, order) => sum + count(order), 0);
          parts.push(group(land(small, size, taxon), kin.indexOf(small[0]!)));
        }
        return group(gather(parts, 2), isle.kin);
      });
      return group(gather(classes, 3), kinOf(kingdom).indexOf(phylum));
    });
    return new Map([...gather(phyla, 5)].map(([isle, own]) => [isle, Int32Array.from(own)]));
  };

  return kingdoms.map((kingdom, i) => {
    cellOf.clear();
    const lands: Map<number | readonly number[], Int32Array> =
      style === "round" ? bubbles(kingdom, 31 + i) : style === "whole" ? divide(kingdom, 45 + i) : flock(kingdom);
    for (const [isle, land] of lands) {
      if (typeof isle === "number" ? settle(isle, land) : place([...isle].sort((a, b) => count(b) - count(a)), land, settle)) continue;
      console.warn(`${style}: groups in pieces inside ${country.file.taxa.name[typeof isle === "number" ? isle : isle[0]!]}`);
    }
    return new Map(cellOf);
  });
}

/** Puts the kingdoms on the map: the largest one above, the next one below on one side, and the third where it is close to both. */
export function stand(country: Country, lands: readonly Land[], spots: Spots): number[] {
  const plan = new Array<number>(country.size - country.firstSpecies).fill(-1);
  const taken = new Set<number>();
  const side = spots === "logo" ? -1 : 1;
  const middles: number[] = [];
  lands.forEach((land, i) => {
    const middle = centre([...land.values()]);
    const by = pack(land.values(), taken, STRAIT, (spot) => {
      const at = spot + middle - MIDDLE;
      const [x, y] = [X[at]! - X[middles[0]!]!, Y[at]! - Y[middles[0]!]!];
      // The logo has its lower hexagons 60 degrees below the horizon.
      if (i === 1) return Math.hypot(x, y) + 3 * Math.abs(x - side * y * 0.5) + (y < 0 ? 1000 : 0);
      return Math.hypot(x, y) + Math.hypot(X[at]! - X[middles[1]!]!, Y[at]! - Y[middles[1]!]!) + (side * x > 0 || y < 0 ? 1000 : 0);
    });
    middles.push(middle + by);
    for (const [taxon, cell] of land) {
      plan[taxon - country.firstSpecies] = cell + by;
      taken.add(cell + by);
    }
  });
  // The middle of the map becomes the middle of the sheet.
  const across = [...taken].map((cell) => X[cell]!);
  const down = [...taken].map((cell) => Y[cell]!);
  const half = (list: number[]) => (list.reduce((a, b) => Math.min(a, b)) + list.reduce((a, b) => Math.max(a, b))) / 2;
  const rows = Math.round(half(down) / 1.5);
  const by = rows * ROW + Math.round(half(across) / Math.sqrt(3) - rows / 2);
  return plan.map((cell) => (cell < 0 ? cell : cell - by));
}

/** Moves land by whole hexagons. */
const shift = (cells: Iterable<number>, by: number) => Array.from(cells, (cell) => cell + by);

/** The cell of an area closest to its centre of mass. */
function centre(cells: readonly number[]): number {
  let [x, y] = [0, 0];
  for (const cell of cells) [x, y] = [x + X[cell]! / cells.length, y + Y[cell]! / cells.length];
  const off = (cell: number) => Math.hypot(X[cell]! - x, Y[cell]! - y);
  return cells.reduce((best, cell) => (off(cell) < off(best) ? cell : best), cells[0]!);
}

/** Cells of an area that touch others. */
function rim(cells: Iterable<number>): number[] {
  const own = new Set(cells);
  return [...own].filter((cell) => STEPS.some((step) => !own.has(cell + step)));
}

/** All cells up to so many steps from land. */
function swell(cells: ReadonlySet<number>, steps: number): Set<number> {
  const all = new Set(cells);
  let edge = [...all];
  for (let i = 0; i < steps; i++) {
    const next: number[] = [];
    for (const cell of edge) for (const step of STEPS) if (!all.has(cell + step)) next.push(cell + step), all.add(cell + step);
    edge = next;
  }
  return all;
}

/** How far to move land so that it keeps `gap` from what is there and has the lowest price. The price is that of the middle of the sheet once moved. */
function pack(land: Iterable<number>, taken: ReadonlySet<number>, gap: number, price: (at: number) => number): number {
  if (taken.size === 0) return 0;
  const blocked = new Uint8Array(SHEET);
  for (const cell of swell(taken, gap)) blocked[cell] = 1;
  const edge = rim(land);
  const spots = Array.from({ length: SHEET }, (_, cell) => cell).filter((cell) => Math.abs(X[cell]!) < 230 && Math.abs(Y[cell]!) < 230 && Math.abs((cell % ROW) - 190) < 170)
    .map((cell) => [cell, price(cell)] as const).sort((a, b) => a[1] - b[1]);
  for (const [spot] of spots) {
    const by = spot - MIDDLE;
    // The rim is enough, unless what is there lies inside the land. The middle tells that.
    if (!blocked[spot] && edge.every((cell) => blocked[cell + by] === 0)) return by;
  }
  throw new Error("No room");
}

/**
 * Rounds the parts of an area off without changing their sizes, like bubbles in a foam: each cell goes to the closest
 * centre, where larger parts reach further (a power diagram with fixed areas).
 * Distances are measured on a warped sheet, so the borders wind. Then single cells move until every size is exact.
 */
function relax(area: Int32Array, parts: Int32Array[]): Int32Array[] {
  if (parts.length < 2) return parts;
  const sizes = parts.map((part) => part.length);
  const owner = new Int32Array(SHEET).fill(-1);
  const x = parts.map((part) => part.reduce((sum, cell) => sum + WX[cell]!, 0) / part.length);
  const y = parts.map((part) => part.reduce((sum, cell) => sum + WY[cell]!, 0) / part.length);
  const weight = sizes.map((size) => (size * 2.6) / Math.PI);
  const cost = (cell: number, i: number) => (WX[cell]! - x[i]!) ** 2 + (WY[cell]! - y[i]!) ** 2 - weight[i]!;
  const counts = new Int32Array(parts.length);
  for (let round = 0; round < 160; round++) {
    counts.fill(0);
    const [sx, sy] = [new Float64Array(parts.length), new Float64Array(parts.length)];
    for (const cell of area) {
      let best = 0;
      let least = Infinity;
      for (let i = 0; i < parts.length; i++) {
        const price = cost(cell, i);
        if (price < least) [best, least] = [i, price];
      }
      owner[cell] = best;
      counts[best]!++;
      sx[best]! += WX[cell]!;
      sy[best]! += WY[cell]!;
    }
    let off = 0;
    for (let i = 0; i < parts.length; i++) {
      off += Math.abs(counts[i]! - sizes[i]!);
      weight[i]! += ((sizes[i]! - counts[i]!) * 2.6 * 0.45) / Math.PI;
      // The centres settle first, and then only the borders move.
      if (round < 90 && counts[i]! > 0) [x[i], y[i]] = [x[i]! + (sx[i]! / counts[i]! - x[i]!) * 0.7, y[i]! + (sy[i]! / counts[i]! - y[i]!) * 0.7];
    }
    if (round > 90 && off <= area.length * 0.004) break;
  }

  // Every part becomes one piece: loose cells go to a neighbour.
  const pieces = () => {
    for (let i = 0; i < parts.length; i++) {
      const own = new Set(Array.from(area).filter((cell) => owner[cell] === i));
      let main: number[] = [];
      const loose: number[][] = [];
      while (own.size > 0) {
        const piece = [own.values().next().value!];
        own.delete(piece[0]!);
        for (const cell of piece) for (const step of STEPS) if (own.delete(cell + step)) piece.push(cell + step);
        if (piece.length > main.length) [main] = [piece, loose.push(main)];
        else loose.push(piece);
      }
      for (const cell of loose.flat()) {
        const beside = STEPS.map((step) => owner[cell + step]!).find((other) => other >= 0 && other !== i);
        if (beside !== undefined) [owner[cell], counts[i], counts[beside]] = [beside, counts[i]! - 1, counts[beside]! + 1];
      }
    }
  };
  pieces();
  /** Whether a part stays in one piece without this cell: its neighbours of that part have to touch around it. */
  const spare = (cell: number, i: number) => {
    let groups = 0;
    for (let side = 0; side < 6; side++) if (owner[cell + STEPS[side]!] === i && owner[cell + STEPS[(side + 5) % 6]!] !== i) groups++;
    return groups === 1;
  };
  // A tiny part can lose all of its cells to larger ones. It gets the one closest to its centre back.
  for (let i = 0; i < parts.length; i++) {
    if (counts[i]! > 0) continue;
    const off = (cell: number) => Math.hypot(WX[cell]! - x[i]!, WY[cell]! - y[i]!);
    const seat = Array.from(area).filter((cell) => counts[owner[cell]!]! > 1 && spare(cell, owner[cell]!)).sort((a, b) => off(a) - off(b))[0]!;
    counts[owner[seat]!]!--;
    [owner[seat], counts[i]] = [i, 1];
  }
  for (let moves = 0; moves < 4 * area.length; moves++) {
    const from = counts.findIndex((many, i) => many > sizes[i]!);
    if (from < 0) break;
    // The closest part that lacks a cell, over parts that touch.
    const beside = parts.map(() => new Set<number>());
    for (const cell of area) for (const step of STEPS) {
      const other = owner[cell + step]!;
      if (other >= 0 && other !== owner[cell]) beside[owner[cell]!]!.add(other);
    }
    const before = new Map([[from, -1]]);
    const queue = [from];
    let to = -1;
    for (const one of queue) {
      if (counts[one]! < sizes[one]!) { to = one; break; }
      for (const next of beside[one]!) if (!before.has(next)) before.set(next, one), queue.push(next);
    }
    if (to < 0) { to = counts.findIndex((many, i) => many < sizes[i]!); if (to < 0) break; return parts; }
    const chain = [to];
    while (chain[0] !== from) chain.unshift(before.get(chain[0]!)!);
    let failed = false;
    for (let i = 0; i + 1 < chain.length; i++) {
      const [give, take] = [chain[i]!, chain[i + 1]!];
      let choice = -1;
      let least = Infinity;
      for (const cell of area) {
        if (owner[cell] !== give || !STEPS.some((step) => owner[cell + step] === take) || !spare(cell, give)) continue;
        const price = cost(cell, take) - cost(cell, give);
        if (price < least) [choice, least] = [cell, price];
      }
      if (choice < 0) { failed = true; break; }
      owner[choice] = take;
      counts[give]!--;
      counts[take]!++;
    }
    if (failed) return parts;
  }
  const result = parts.map((_, i) => area.filter((cell) => owner[cell] === i));
  return result.every((part, i) => part.length === sizes[i]) ? result : parts;
}
