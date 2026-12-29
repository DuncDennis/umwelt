import { ROOT, isSpecies, presentChildren, type AreaView, type Country } from "../data/country";
import { cutter } from "./cut";
import { SHEET, STEPS, X, Y } from "./grid";
import { hills } from "./noise";
import { arrange, grow, winding, type Relatives, type Tree } from "./plan";

/**
 * A map from a few rules:
 *
 * 1. Every species is one hexagon, so the land of a group is as large as its number of species.
 * 2. Every kingdom starts as a round continent.
 * 3. The land is cut in two at every split of the tree of evolution. Of all cuts that give both sides their size,
 *    the one with the shortest border is taken.
 * 4. Two groups that split more than `from` million years ago have water between them. It is one hexagon wide, and one
 *    more for every `per` million years beyond that.
 *
 * Only the noise on coasts and borders is decoration, and it can be zero.
 */
export interface Rifts {
  /** Million years since a split for the first hexagon of water, and for each further one. */
  from: number;
  per: number;
  /** The noise on coasts and borders. 0 is none. */
  rough: number;
  seed: number;
}

/** Age, number of studies, and the same for the branches, for each split of a tree. */
export type Ages = readonly [age: number, studies: number, branches: readonly (Ages | null)[]];

/** Land without water in it, or two parts with a rift between them. */
type Block = { land: number; taxa: readonly Tree[]; parts?: undefined } | { land: number; parts: readonly [Block, Block]; gap: number };

const MIDDLE = (SHEET - 1) / 2;
const ROUNDS = 30;

export function planRifts(country: Country, view: AreaView, relatives: Relatives, ages: Readonly<Record<string, Ages>>, { from, per, rough, seed }: Rifts): number[] {
  const { id, rank, parent } = country.file.taxa;
  const { positionOf } = country;
  const cellOf = new Int32Array(country.size).fill(-1);
  const count = (tree: Tree): number => (typeof tree !== "number" ? tree.reduce<number>((sum, one) => sum + count(one), 0) : isSpecies(country, tree) ? 1 : view.species[tree]!);
  const waterFor = (age: number) => (age < from ? 0 : 1 + Math.floor((age - from) / per));
  const split = cutter((cell, size) => rough * winding(cell, size, seed * 1000));
  const family = country.file.ranks.indexOf("family");

  /** The split of the groups in a taxon, with positions in place of ids. */
  const treeOf = (taxon: number): { tree: Tree; ages: Ages | null } => {
    const children = presentChildren(country, view, taxon);
    const known = relatives[id[taxon]!];
    const convert = (tree: Tree): Tree => (typeof tree === "number" ? positionOf.get(tree)! : tree.map(convert));
    return known === undefined ? { tree: children.length === 1 ? children[0]! : children, ages: null } : { tree: convert(known), ages: ages[id[taxon]!]! };
  };

  const blockOf = (tree: Tree, dated: Ages | null): Block => {
    if (typeof tree === "number") {
      if (rank[tree]! >= family) return { land: count(tree), taxa: [tree] };
      const inner = treeOf(tree);
      const block = blockOf(inner.tree, inner.ages);
      // Land without a rift is settled as the group itself.
      return block.parts ? block : { land: block.land, taxa: [tree] };
    }
    const branches = tree.map((branch, i) => ({ branch, block: blockOf(branch, dated?.[2][i] ?? null) })).sort((a, b) => b.block.land - a.block.land);
    const gap = dated ? waterFor(dated[0]) : 0;
    if (gap === 0) return { land: count(tree), taxa: branches.map(({ branch }) => branch) };
    const halve = (blocks: Block[]): Block => {
      if (blocks.length === 1) return blocks[0]!;
      const land = blocks.reduce((sum, block) => sum + block.land, 0);
      let [first, size] = [1, blocks[0]!.land];
      while (first < blocks.length - 1 && size + blocks[first]!.land / 2 < land / 2) size += blocks[first++]!.land;
      return { land, gap, parts: [halve(blocks.slice(0, first)), halve(blocks.slice(first))] };
    };
    return halve(branches.map(({ block }) => block));
  };

  const connected = (area: Int32Array) => {
    const open = new Set(area);
    return grow(area[0]!, area.length, () => 0, (cell) => open.has(cell)).length === area.length;
  };
  /** Areas up to this many cells are cut again in another way when a group in them falls apart. */
  let small = 60;
  /** Cuts land without water along the tree, as planWorld does. */
  const place = (taxa: readonly Tree[], area: Int32Array): boolean => {
    if (taxa.length > 1) {
      const sorted = [...taxa].sort((a, b) => count(b) - count(a));
      const sizes = sorted.map(count);
      let [first, size] = [1, sizes[0]!];
      while (first < sorted.length - 1 && size + sizes[first]! / 2 < area.length / 2) size += sizes[first++]!;
      const cut = (choice: number): boolean | null => {
        const parts = split(area, size, choice);
        if (!parts) return null;
        const one = place(sorted.slice(0, first), parts[0]);
        return place(sorted.slice(first), parts[1]) && one;
      };
      if (cut(0)) return true;
      if (area.length <= small) {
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
    const { tree } = treeOf(taxon);
    return place(typeof tree === "number" ? [tree] : tree, area) && connected(area);
  };

  const radius = (cells: number) => Math.sqrt((cells * 2.6) / Math.PI);
  const kingdoms = [...presentChildren(country, view, ROOT)].sort((a, b) => count(b) - count(a));
  const broken: string[] = [];
  kingdoms.forEach((kingdom, k) => {
    const whole = blockOf(kingdom, null);
    /** Water on each side of a rift and spare land of a leaf, as measured in the last round. */
    const water = new Map<Block, [number, number]>();
    const spare = new Map<Block, number>();
    const rooms = new Map<Block, number>();
    /** Cells for a block with all water in it. */
    const survey = (block: Block): number => {
      let room = block.land + (spare.get(block) ?? 0);
      if (block.parts) {
        const [one, two] = block.parts.map(survey) as [number, number];
        if (!water.has(block)) {
          // Before the first round, a guess from the size of the smaller side
          const long = 1.9 * Math.sqrt(Math.min(one, two)) + block.gap;
          water.set(block, [long * Math.floor(block.gap / 2), long * Math.ceil(block.gap / 2)]);
        }
        const [a, b] = water.get(block)!;
        room = one + two + a + b;
      }
      rooms.set(block, room);
      return room;
    };
    const owner = new Uint8Array(SHEET);
    /** The cells of one side that stay dry when the water reaches so many steps into it. */
    const retreat = (own: Int32Array, other: Int32Array, steps: number): Int32Array => {
      for (const cell of own) owner[cell] = 1;
      let edge = [...other];
      for (let i = 0; i < steps; i++) {
        const next: number[] = [];
        for (const cell of edge) for (const step of STEPS) if (owner[cell + step] === 1) next.push(cell + step), (owner[cell + step] = 2);
        // Water also reaches around a corner of the sea.
        edge = next;
      }
      const dry = own.filter((cell) => owner[cell] === 1);
      for (const cell of own) owner[cell] = 0;
      return dry;
    };

    let best: { lands: Map<Block, Int32Array>; short: number; size: number } | null = null;
    for (let round = 0; round < ROUNDS; round++) {
      const lands = new Map<Block, Int32Array>();
      const measured = new Map<Block, [number, number]>();
      let short = 0;
      const drift = (block: Block, area: Int32Array) => {
        if (!block.parts) {
          lands.set(block, area);
          const missing = block.land - area.length;
          short += Math.max(0, missing);
          spare.set(block, Math.max(0, (spare.get(block) ?? 0) + (missing > 0 ? missing * 0.8 + 0.5 : missing * 0.25)));
          return;
        }
        const [one, two] = block.parts;
        const [a, b] = water.get(block)!;
        const [first, second] = [rooms.get(one)! + a, rooms.get(two)! + b];
        const size = Math.min(area.length - 1, Math.max(1, Math.round((area.length * first) / (first + second))));
        if (area.length < 2) {
          drift(one, area);
          drift(two, new Int32Array());
          return;
        }
        const [left, right] = split(area, size)!;
        const [dryLeft, dryRight] = [retreat(left, right, Math.floor(block.gap / 2)), retreat(right, left, Math.ceil(block.gap / 2))];
        const mix = (now: number, before: number) => 0.5 * now + 0.5 * before;
        measured.set(block, [mix(left.length - dryLeft.length, a), mix(right.length - dryRight.length, b)]);
        drift(one, dryLeft);
        drift(two, dryRight);
      };
      const size = Math.round(survey(whole));
      const wide = radius(size);
      const area = grow(MIDDLE, size, (cell) => {
        const [x, y] = [X[cell]!, Y[cell]!];
        const noise = rough === 0 ? 0 : rough * (0.5 * wide * hills(x / (wide * 0.75), y / (wide * 0.75), seed * 1000 + 31 + k) + 4 * hills(x / 9, y / 9, seed * 1000 + 41));
        return noise - Math.hypot(x, y);
      }, (cell) => cell >= 0 && cell < SHEET);
      drift(whole, area);
      for (const [block, now] of measured) water.set(block, now);
      if (!best || short < best.short || (short === best.short && size < best.size)) best = { lands, short, size };
    }

    // Some lands lack a few cells. They grow into the free water beside them, as long as one cell of it is left to the next land.
    const { lands } = best!;
    const at = new Map<number, Block>();
    const trimmed = new Map<Block, number[]>();
    for (const [block, area] of lands) {
      const own = trim(area, block.land);
      trimmed.set(block, own);
      for (const cell of own) at.set(cell, block);
    }
    let moved = 0;
    const free = (cell: number, block: Block) => !at.has(cell) && STEPS.every((step) => (at.get(cell + step) ?? block) === block);
    for (const [block, own] of trimmed) {
      while (own.length < block.land) {
        const middle = centreOf(own);
        const options = own.flatMap((cell) => STEPS.map((step) => cell + step)).filter((cell) => free(cell, block));
        if (options.length === 0) {
          own.length = 0;
          break;
        }
        const next = options.reduce((a, b) => (gap(b, middle) < gap(a, middle) ? b : a));
        own.push(next);
        at.set(next, block);
      }
      if (own.length > 0) continue;
      // The rifts left too little room. It comes up whole at the closest free place to its closest relative.
      for (const [cell, other] of at) if (other === block) at.delete(cell);
      const near = nearest(whole, block, trimmed);
      const spots = Array.from(X, (_, cell) => cell).filter((cell) => free(cell, block)).sort((a, b) => gap(a, near) - gap(b, near));
      let land = new Int32Array();
      for (const spot of spots) {
        land = Int32Array.from(grow(spot, block.land, (cell) => -gap(cell, spot), (cell) => free(cell, block)));
        if (land.length === block.land) break;
      }
      own.push(...land);
      for (const cell of land) at.set(cell, block);
      moved += block.land;
    }
    console.log(`  ${country.file.taxa.name[kingdom]}: ${lands.size} islands, ${moved} species moved, ${best!.size} cells with water`);
    for (const [block, own] of trimmed) {
      const { taxa } = block as Extract<Block, { taxa: readonly Tree[] }>;
      const whole = [60, 120, 250, 500].some((limit) => {
        small = limit;
        return place(taxa, Int32Array.from(own));
      });
      if (!whole) broken.push(country.file.taxa.name[kingdom]!);
    }
  });
  if (broken.length > 0) console.warn(`  groups in pieces: ${broken.join(", ")}`);

  const kingdomOf = new Int32Array(country.size);
  for (let taxon = 0; taxon < country.size; taxon++) kingdomOf[taxon] = parent[taxon] === ROOT ? taxon : kingdomOf[parent[taxon]!]!;
  const ocean = waterFor(ages[String(ROOT)]![0]);
  const moves = arrange(kingdoms.map((kingdom) => cellOf.filter((cell, taxon) => cell >= 0 && kingdomOf[taxon] === kingdom)), ocean);
  return Array.from(cellOf.subarray(country.firstSpecies), (cell, i) => (cell < 0 ? cell : cell + moves[kingdoms.indexOf(kingdomOf[country.firstSpecies + i]!)]!));
}

const gap = (a: number, b: number) => Math.hypot(X[a]! - X[b]!, Y[a]! - Y[b]!);

function centreOf(cells: readonly number[]): number {
  let [x, y] = [0, 0];
  for (const cell of cells) [x, y] = [x + X[cell]! / cells.length, y + Y[cell]! / cells.length];
  const off = (cell: number) => Math.hypot(X[cell]! - x, Y[cell]! - y);
  return cells.reduce((best, cell) => (off(cell) < off(best) ? cell : best), cells[0]!);
}

/** The largest connected piece of an area, without the cells that stick out furthest if it is too large. */
function trim(area: Int32Array, size: number): number[] {
  const left = new Set(area);
  let piece: number[] = [];
  while (left.size > 0) {
    const start = left.values().next().value!;
    left.delete(start);
    const own = [start];
    for (const cell of own) for (const step of STEPS) if (left.delete(cell + step)) own.push(cell + step);
    if (own.length > piece.length) piece = own;
  }
  if (piece.length <= size) return piece;
  const open = new Set(piece);
  const depth = new Map<number, number>();
  let edge = piece.filter((cell) => STEPS.some((step) => !open.has(cell + step)));
  for (let steps = 0; edge.length > 0; steps++) {
    for (const cell of edge) depth.set(cell, steps);
    edge = [...new Set(edge.flatMap((cell) => STEPS.map((step) => cell + step).filter((next) => open.has(next) && !depth.has(next))))];
  }
  const middle = centreOf(piece);
  const start = piece.reduce((best, cell) => (depth.get(cell)! > depth.get(best)! ? cell : best), middle);
  return [...grow(start, size, (cell) => Math.min(2, depth.get(cell)!) * 3 - gap(cell, middle), (cell) => open.has(cell))];
}

/** A cell of the closest relative that has land. */
function nearest(whole: Block, block: Block, lands: ReadonlyMap<Block, readonly number[]>): number {
  const leaves = (one: Block): Block[] => (one.parts ? one.parts.flatMap(leaves) : [one]);
  const search = (one: Block): number | null => {
    if (!one.parts) return null;
    for (const part of one.parts) {
      if (!leaves(part).includes(block)) continue;
      const inner = search(part);
      if (inner !== null) return inner;
    }
    const other = leaves(one).map((leaf) => lands.get(leaf)!).filter((own) => own.length > 0);
    return other.length > 0 ? centreOf(other.flat()) : null;
  };
  return search(whole) ?? MIDDLE;
}
