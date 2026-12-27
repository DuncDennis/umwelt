import { NEIGHBOURS } from "../hex/grid";

/** The world lies on a fixed sheet of hexagons. A cell is known by its position in the sheet. */
const REACH = 190;
export const ROW = 2 * REACH + 1;
export const SHEET = ROW * ROW;

/** From a cell to its neighbours, in the order of NEIGHBOURS. */
export const STEPS = NEIGHBOURS.map(([q, r]) => r * ROW + q);

export const X = new Float32Array(SHEET);
export const Y = new Float32Array(SHEET);
for (let cell = 0; cell < SHEET; cell++) {
  const r = Math.floor(cell / ROW) - REACH;
  const q = (cell % ROW) - REACH;
  X[cell] = Math.sqrt(3) * (q + r / 2);
  Y[cell] = 1.5 * r;
}

/** The cell at a position of the grid, or -1 beyond the edge of the sheet. */
export function cellAtGrid(q: number, r: number): number {
  return Math.abs(q) < REACH && Math.abs(r) < REACH ? (r + REACH) * ROW + q + REACH : -1;
}

/** All cells whose middle lies in a rectangle. */
export function cellsWithin(left: number, right: number, top: number, bottom: number): number[] {
  const cells: number[] = [];
  const last = Math.min(REACH - 1, Math.floor(bottom / 1.5));
  for (let r = Math.max(1 - REACH, Math.ceil(top / 1.5)); r <= last; r++) {
    const from = Math.max(1 - REACH, Math.ceil(left / Math.sqrt(3) - r / 2));
    const to = Math.min(REACH - 1, Math.floor(right / Math.sqrt(3) - r / 2));
    for (let q = from; q <= to; q++) cells.push((r + REACH) * ROW + q + REACH);
  }
  return cells;
}
