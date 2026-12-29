import { ROOT, isSpecies, presentChildren, type AreaView, type Country } from "../data/country";
import { cutter, type Ways } from "./cut";
import { ROW, SHEET, STEPS, X, Y } from "./grid";
import { grow, type Relatives, type Tree } from "./plan";

/**
 * Other ways to arrange the species on the map, to compare with planWorld. They keep its rules: one hexagon per species,
 * every group below the classes is one connected area, and a species has one place at every zoom level.
 */
export const ARRANGEMENTS = ["blocks", "honeycomb", "wheel", "cells", "path"] as const;
export type Arrangement = (typeof ARRANGEMENTS)[number];

const MIDDLE = (SHEET - 1) / 2;
const SMALL = 60;
/** The shape of the map on a phone: its height for a width of 1. The continents are packed to fill it. */
const TALL = 1.2;

const qOf = (cell: number) => (cell % ROW) - (ROW - 1) / 2;
const rOf = (cell: number) => Math.floor(cell / ROW) - (ROW - 1) / 2;
/** Steps between two cells. */
function stepsTo(a: number, b: number): number {
  const [q, r] = [qOf(a) - qOf(b), rOf(a) - rOf(b)];
  return Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r));
}

const BY_STEPS = Int32Array.from({ length: SHEET }, (_, cell) => cell)
  .sort((a, b) => stepsTo(a, MIDDLE) - stepsTo(b, MIDDLE) || Math.atan2(Y[a]!, X[a]!) - Math.atan2(Y[b]!, X[b]!));
const BY_DISTANCE = Int32Array.from({ length: SHEET }, (_, cell) => cell)
  .sort((a, b) => Math.hypot(X[a]!, Y[a]!) - Math.hypot(X[b]!, Y[b]!) || a - b);
/** The closest to a six-sided or a round piece of land with so many cells. */
const hexagon = (size: number) => BY_STEPS.slice(0, size);
const disc = (size: number) => BY_DISTANCE.slice(0, size);

/** Straight lines along the rows of hexagons, and for small parts a six-sided corner. */
const straight: Ways = (area, size) => {
  const ways: ((cell: number) => number)[] = [];
  const small = Math.min(size, area.length - size) < area.length * 0.3;
  const side = size < area.length / 2 ? 1 : -1;
  for (const axis of [qOf, rOf, (cell: number) => -qOf(cell) - rOf(cell)]) {
    for (const sign of [1, -1]) {
      ways.push((cell) => sign * axis(cell));
      if (!small) continue;
      for (const other of [qOf, rOf, (cell: number) => -qOf(cell) - rOf(cell)]) {
        if (other === axis) continue;
        for (const second of [1, -1]) {
          const corner = area.reduce((best, cell) => (sign * axis(cell) + second * 0.6 * other(cell) < sign * axis(best) + second * 0.6 * other(best) ? cell : best), area[0]!);
          ways.push((cell) => side * stepsTo(cell, corner));
        }
      }
    }
  }
  return ways;
};

/** Spokes and rings around the middle of the sheet. */
function polar(from: (area: Int32Array) => number): Ways {
  return (area, size) => {
    const start = from(area);
    const turn = (cell: number) => (Math.atan2(Y[cell]!, X[cell]!) - start + 6 * Math.PI) % (2 * Math.PI);
    const away = (cell: number) => Math.hypot(X[cell]!, Y[cell]!);
    const part = Math.min(size, area.length - size);
    const small = part < area.length * 0.3;
    const reaches = Array.from(area, away);
    const turns = Array.from(area, turn);
    const [inner, outer] = [Math.min(...reaches), Math.max(...reaches)];
    const deep = outer - inner + 1.6;
    const long = (Math.max(...turns) - Math.min(...turns)) * ((inner + outer) / 2) + 1.6;
    // A small part would become a thin strip along the ring or the spoke, so it is cut off around a corner.
    const fits = (length: number) => !small || (part * 2.6) / length > 0.3 * length;
    const ways: ((cell: number) => number)[] = [];
    if (fits(deep)) ways.push(turn, (cell) => -turn(cell));
    if (fits(long)) ways.push(away, (cell) => -away(cell));
    if (ways.length === 0 || (small && area.length < 500)) {
      const side = size < area.length / 2 ? 1 : -1;
      for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
        const scale = away(area[0]!);
        const corner = area.reduce((best, cell) => (a * turn(cell) * scale + b * away(cell) < a * turn(best) * scale + b * away(best) ? cell : best), area[0]!);
        ways.push((cell) => side * Math.hypot(X[cell]! - X[corner]!, Y[cell]! - Y[corner]!));
      }
    }
    return ways;
  };
}

/** Moves land by whole hexagons. */
const shift = (cells: Iterable<number>, by: number) => Array.from(cells, (cell) => cell + by);

export function arrange(country: Country, view: AreaView, relatives: Relatives, kind: Arrangement): number[] {
  const { id, rank, parent } = country.file.taxa;
  const classRank = country.file.ranks.indexOf("class");
  const cellOf = new Int32Array(country.size).fill(-1);
  const count = (taxon: number) => (isSpecies(country, taxon) ? 1 : view.species[taxon]!);
  /** Cells for a class with the water on its side of the coast. */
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

  const start = { at: 0 };
  const split = cutter(() => 0, kind === "wheel" ? polar(() => start.at) : kind === "cells" ? undefined : straight);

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
      cellOf[taxon] = area[0]!;
      return true;
    }
    const inner = connected(area);
    const round = kind === "cells" && area.length > SMALL && rank[taxon]! <= classRank + 2;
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
  const divide = (kingdom: number, shape: (size: number) => Int32Array): Map<number, Int32Array> => {
    const classes = classesOf(kingdom);
    for (const one of classes) rooms.set(one, Math.ceil(count(one) + 1.8 * Math.sqrt(count(one)) + 1));
    let best: { lands: Map<number, Int32Array>; short: number; spare: number } | null = null;
    for (let round = 0; round < 24; round++) {
      const area = shape(roomOf(kingdom));
      start.at = kind === "wheel" ? edgeOf(area) : 0;
      let parts: [number, Int32Array][] = [];
      const leaf = (taxon: number, own: Int32Array): boolean =>
        rank[taxon]! < classRank ? place(branchesOf(taxon), own, leaf) : parts.push([taxon, own]) > 0;
      place([kingdom], area, leaf);
      if (kind === "cells") {
        const rounded = relax(area, parts.map(([, own]) => own));
        parts = parts.map(([taxon], i) => [taxon, rounded[i]!]);
      }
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
    if (best!.short > 0) throw new Error(`${kind}: ${best!.short} species of kingdom ${id[kingdom]} have no land`);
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
  const distance = kind === "blocks" || kind === "honeycomb"
    ? (a: number, b: number) => stepsTo(a, b) + 0.01 * Math.hypot(X[a]! - X[b]!, Y[a]! - Y[b]!)
    : (a: number, b: number) => Math.hypot(X[a]! - X[b]!, Y[a]! - Y[b]!);

  const kingdoms = leavesOf(branchesOf(ROOT)).sort((a, b) => count(b) - count(a));
  const broken: number[] = [];
  /** Places the species of a kingdom whose classes have their land, moved by some hexagons. */
  const populate = (lands: Map<number, Int32Array>, by = 0) => {
    for (const [taxon, land] of lands) if (!settle(taxon, Int32Array.from(shift(land, by)))) broken.push(taxon);
  };

  if (kind === "wheel") {
    // The sectors depend on the water inside them, and the water on the sectors. A few rounds are enough.
    const sizes = new Map(kingdoms.map((kingdom) => [kingdom, count(kingdom) * 1.2]));
    const order = [kingdoms[0]!, kingdoms[2]!, kingdoms[1]!];
    let lands: Map<number, Int32Array>[] = [];
    for (let round = 0; round < 3; round++) {
      const sectors = wheel(order.map((kingdom) => sizes.get(kingdom)!));
      lands = order.map((kingdom, i) => divide(kingdom, (size) => {
        sizes.set(kingdom, size);
        return sectors[i]!(size);
      }));
    }
    for (const land of lands) populate(land);
  } else {
    const taken = new Set<number>();
    const continents = kingdoms.map((kingdom) => {
      if (kind === "honeycomb") return comb(kingdom);
      if (kind === "path") return null;
      return divide(kingdom, kind === "blocks" ? hexagon : disc);
    });
    kingdoms.forEach((kingdom, i) => {
      if (kind === "path") {
        const species = walk(kingdom);
        const land = windings(species.length);
        const by = dock(land, taken, 4);
        species.forEach((taxon, j) => (cellOf[taxon] = land[j]! + by));
        for (const cell of land) taken.add(cell + by);
        return;
      }
      const lands = continents[i]!;
      const all = [...lands.values()].flatMap((land) => [...land]);
      const by = dock(all, taken, kind === "honeycomb" ? 7 : 5);
      populate(lands, by);
      for (const cell of all) taken.add(cell + by);
    });
  }
  if (broken.length > 0) console.warn(`${kind}: groups in pieces inside ${broken.map((taxon) => country.file.taxa.name[taxon]).join(", ")}`);
  // The middle of the map becomes the middle of the sheet.
  return [...cellOf.subarray(country.firstSpecies)];

  /** All species of a group, relatives next to each other. */
  function walk(taxon: number): number[] {
    return isSpecies(country, taxon) ? [taxon] : branchesOf(taxon).flatMap(leavesOf).flatMap(walk);
  }

  /** Every order is a hexagon of its own. Those of a class lie close together around the largest one, and so do the classes of a phylum and the phyla. */
  function comb(kingdom: number): Map<number, Int32Array> {
    const classes = classesOf(kingdom).map((taxon) => {
      const around = new Set<number>();
      const orders = new Map<number, number[]>();
      const kin = leavesOf(branchesOf(taxon) as Tree);
      const middles = new Map<number, number>();
      // A few orders hang directly on their phylum.
      const whole = rank[taxon]! > classRank ? [taxon] : presentChildren(country, view, taxon);
      for (const order of whole.sort((a, b) => count(b) - count(a))) {
        const land = hexagon(count(order));
        // Its closest relative among those that are there already
        const near = [...middles].sort(([a], [b]) => Math.abs(kin.indexOf(a) - kin.indexOf(order)) - Math.abs(kin.indexOf(b) - kin.indexOf(order)))[0]?.[1] ?? MIDDLE;
        const by = pack(land, around, 1, (at) => distance(at, MIDDLE) + 0.35 * distance(at, near));
        const own = shift(land, by);
        orders.set(order, own);
        middles.set(order, MIDDLE + by);
        for (const cell of own) around.add(cell);
      }
      return { taxon, orders, cells: [...around] };
    });
    /** Puts clusters around the largest one, each as a whole. */
    const gather = (clusters: { orders: Map<number, number[]>; cells: number[] }[], gap: number) => {
      const taken = new Set<number>();
      const orders = new Map<number, number[]>();
      for (const cluster of clusters.sort((a, b) => b.cells.length - a.cells.length)) {
        const middle = centre(cluster.cells);
        const by = pack(cluster.cells, taken, gap, (at) => distance(at + middle - MIDDLE, MIDDLE));
        for (const [order, own] of cluster.orders) orders.set(order, shift(own, by));
        for (const cell of cluster.cells) taken.add(cell + by);
      }
      return { orders, cells: [...taken] };
    };
    const phyla = presentChildren(country, view, kingdom).map((phylum) => gather(classes.filter(({ taxon }) => parent[taxon] === phylum), 2));
    return new Map([...gather(phyla, 4).orders].map(([order, own]) => [order, Int32Array.from(own)]));
  }
}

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
  const spots = Array.from({ length: SHEET }, (_, cell) => cell).filter((cell) => Math.abs(qOf(cell)) < 150 && Math.abs(rOf(cell)) < 150)
    .map((cell) => [cell, price(cell)] as const).sort((a, b) => a[1] - b[1]);
  for (const [spot] of spots) {
    const by = spot - MIDDLE;
    // The rim is enough, unless what is there lies inside the land. The middle tells that.
    if (!blocked[spot] && edge.every((cell) => blocked[cell + by] === 0)) return by;
  }
  throw new Error("No room");
}

/** How far to move a continent so that all of them together fill the map on a phone best. */
function dock(land: Iterable<number>, taken: ReadonlySet<number>, gap: number): number {
  if (taken.size === 0) return 0;
  const box = (cells: Iterable<number>) => {
    let [left, right, top, bottom] = [Infinity, -Infinity, Infinity, -Infinity];
    for (const cell of cells) [left, right, top, bottom] = [Math.min(left, X[cell]!), Math.max(right, X[cell]!), Math.min(top, Y[cell]!), Math.max(bottom, Y[cell]!)];
    return { left, right, top, bottom };
  };
  const [there, own] = [box(taken), box(land)];
  const first = [...taken][0]!;
  return pack(land, taken, gap, (at) => {
    const [x, y] = [X[at]!, Y[at]!];
    const wide = Math.max(there.right, own.right + x) - Math.min(there.left, own.left + x);
    const tall = Math.max(there.bottom, own.bottom + y) - Math.min(there.top, own.top + y);
    // Below the animals, because a thumb reaches that best, and the names stay clear of each other.
    return Math.max(wide, tall / TALL) + 0.02 * Math.hypot(x - X[first]!, y - Y[first]!) - 0.03 * y;
  });
}

/** The angle at which a sector begins. */
function edgeOf(area: Int32Array): number {
  const turns = Array.from(area, (cell) => Math.atan2(Y[cell]!, X[cell]!)).sort((a, b) => a - b);
  let [at, widest] = [turns[0]!, turns[0]! + 2 * Math.PI - turns.at(-1)!];
  for (let i = 1; i < turns.length; i++) if (turns[i]! - turns[i - 1]! > widest) [at, widest] = [turns[i]!, turns[i]! - turns[i - 1]!];
  return at - 1e-6;
}

/** A ring cut into sectors of these sizes, with water between them. Each result grows its sector outwards to the size that is needed in the end. */
function wheel(sizes: number[]): ((size: number) => Int32Array)[] {
  const HUB = 9;
  const GAP = 3.4;
  const all = sizes.reduce((sum, size) => sum + size, 0);
  const radius = Math.sqrt((all * 2.6) / Math.PI + HUB * HUB);
  // Water takes the same width from each sector, so the small ones need a bit more of the circle.
  const angles = sizes.map((size) => (2 * (size * 2.6 + GAP * (radius - HUB))) / (radius * radius - HUB * HUB));
  const sum = angles.reduce((total, angle) => total + angle, 0);
  let from = Math.PI * 0.98;
  return angles.map((angle) => {
    const [begin, wide] = [from, (angle / sum) * 2 * Math.PI];
    from += wide;
    const inside = Array.from(BY_DISTANCE).filter((cell) => {
      const [x, y] = [X[cell]!, Y[cell]!];
      const away = Math.hypot(x, y);
      if (away < HUB) return false;
      const turn = (Math.atan2(y, x) - begin + 8 * Math.PI) % (2 * Math.PI);
      const clear = (off: number) => off > Math.PI / 2 || away * Math.sin(off) > GAP / 2;
      return turn < wide && clear(turn) && clear(wide - turn);
    });
    return (size: number) => Int32Array.from(inside.slice(0, size));
  });
}

/** Turns of 60 degrees for the Gosper curve, which visits every hexagon of an area and always steps to a neighbour. */
let curve: number[] | null = null;
function gosper(): number[] {
  if (curve) return curve;
  let word = "A";
  for (let i = 0; i < 5; i++) word = word.replace(/[AB]/g, (letter) => (letter === "A" ? "A-B--B+A++AA+B-" : "+A-BB--B-A++A+B"));
  let [cell, side] = [0, 0];
  const cells = [0];
  for (const letter of word) {
    if (letter === "+") side = (side + 1) % 6;
    else if (letter === "-") side = (side + 5) % 6;
    else cells.push((cell += STEPS[side]!));
  }
  return (curve = cells);
}

/** The most compact stretch of the curve with so many cells, around the middle of the sheet. */
function windings(size: number): number[] {
  const all = gosper();
  let best: { from: number; spread: number } | null = null;
  const at = (cell: number) => {
    const r = Math.round(cell / ROW);
    const q = cell - r * ROW;
    return [Math.sqrt(3) * (q + r / 2), 1.5 * r] as const;
  };
  const places = all.map(at);
  for (let from = 0; from + size <= all.length; from += 49) {
    let [x, y, square] = [0, 0, 0];
    for (let i = from; i < from + size; i++) [x, y, square] = [x + places[i]![0], y + places[i]![1], square + places[i]![0] ** 2 + places[i]![1] ** 2];
    const spread = square / size - (x / size) ** 2 - (y / size) ** 2;
    if (!best || spread < best.spread) best = { from, spread };
  }
  const cells = all.slice(best!.from, best!.from + size);
  let [q, r] = [0, 0];
  for (const cell of cells) {
    const row = Math.round(cell / ROW);
    [q, r] = [q + (cell - row * ROW) / size, r + row / size];
  }
  const by = MIDDLE - Math.round(r) * ROW - Math.round(q);
  return cells.map((cell) => cell + by);
}

/**
 * Rounds the parts of an area off without changing their sizes, like bubbles in a foam: each cell goes to the closest
 * centre, where larger parts reach further (a power diagram with fixed areas). Then single cells move until every size is exact.
 */
function relax(area: Int32Array, parts: Int32Array[]): Int32Array[] {
  if (parts.length < 2) return parts;
  const sizes = parts.map((part) => part.length);
  const owner = new Int32Array(SHEET).fill(-1);
  const x = parts.map((part) => part.reduce((sum, cell) => sum + X[cell]!, 0) / part.length);
  const y = parts.map((part) => part.reduce((sum, cell) => sum + Y[cell]!, 0) / part.length);
  const weight = sizes.map((size) => (size * 2.6) / Math.PI);
  const cost = (cell: number, i: number) => (X[cell]! - x[i]!) ** 2 + (Y[cell]! - y[i]!) ** 2 - weight[i]!;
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
      sx[best]! += X[cell]!;
      sy[best]! += Y[cell]!;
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
    const off = (cell: number) => Math.hypot(X[cell]! - x[i]!, Y[cell]! - y[i]!);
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
