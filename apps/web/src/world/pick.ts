import type { Camera } from "./camera";
import { STEPS, X, Y } from "./grid";
import type { Layout } from "./layout";
import { FOUND } from "./light";

/** The finds in view that show a picture. None covers another one, and those without room stay dots. */
export function pickPictures({ cellOf }: Layout, glow: Uint8Array, camera: Camera, aspect: number, size: number): Set<number> {
  const picked = new Set<number>();
  // Hexagons with a point at the top touch at this distance, measured across the closest pair of sides.
  const apart = Math.sqrt(3) * size * 0.99;
  const gap = (dx: number, dy: number) => Math.max(Math.abs(dx), Math.abs(dx) / 2 + (Math.abs(dy) * Math.sqrt(3)) / 2);
  const middles: [x: number, y: number][] = [];
  cellOf.forEach((cell, species) => {
    if (cell < 0 || glow[species] !== FOUND) return;
    const [x, y] = [X[cell]!, Y[cell]!];
    if (Math.abs(x - camera.x) > camera.reach + size || Math.abs(y - camera.y) > camera.reach * aspect + size) return;
    if (size > 1 && middles.some(([mx, my]) => gap(mx - x, my - y) < apart)) return;
    middles.push([x, y]);
    picked.add(species);
  });
  return picked;
}

/** The branch on a cell, or for a cell at sea the closest one within reach. `branch` holds the one of each cell, or -1. */
export function branchNear({ speciesAt }: Layout, branch: Int32Array, start: number, reach: number): number | null {
  if (speciesAt[start]! >= 0 && branch[start]! < 0) return null;
  const seen = new Set([start]);
  let edge = [start];
  for (let steps = 0; steps <= reach; steps++) {
    const near = edge.find((cell) => branch[cell]! >= 0);
    if (near !== undefined) return branch[near]!;
    const next: number[] = [];
    for (const cell of edge) {
      for (const step of STEPS) {
        const beside = cell + step;
        if (seen.has(beside)) continue;
        seen.add(beside);
        next.push(beside);
      }
    }
    edge = next;
  }
  return null;
}

/**
 * The branch that fingers around a point zoom into. One that can be entered goes first when it is within reach, because
 * fingers cover small ones. Otherwise it is the branch under them, and beside all branches the closest one to enter.
 */
export function branchToward(
  regions: readonly { taxon: number; cells: readonly number[] }[], x: number, y: number, reach: number, enters: (branch: number) => boolean,
): number | null {
  const gaps = regions.map(({ taxon, cells }) => {
    let gap = Infinity;
    for (const cell of cells) gap = Math.min(gap, (X[cell]! - x) ** 2 + (Y[cell]! - y) ** 2);
    return { taxon, gap: Math.sqrt(gap), enters: enters(taxon) };
  }).sort((a, b) => a.gap - b.gap);
  const [closest, open] = [gaps[0], gaps.find(({ enters }) => enters)];
  // The middle of a hexagon is at most 1 away from any point on it.
  if (open && (open.gap <= reach || !closest || closest.gap > 1)) return open.taxon;
  return closest && closest.gap <= Math.max(1, reach) ? closest.taxon : null;
}
