/** A six-sided cell with a point at the top, centred at x, y. Its corners are 1 away from the centre. */
export interface Cell {
  q: number;
  r: number;
  x: number;
  y: number;
}

const WIDTH = Math.sqrt(3);

export function cellAt(q: number, r: number): Cell {
  return { q, r, x: WIDTH * (q + r / 2), y: 1.5 * r };
}

function disc(reach: number, inside: (cell: Cell) => boolean): Cell[] {
  const cells: Cell[] = [];
  for (let r = -reach; r <= reach; r++) {
    for (let q = -reach; q <= reach; q++) {
      const cell = cellAt(q, r);
      if (Math.abs(q + r) <= reach && inside(cell)) cells.push(cell);
    }
  }
  return cells;
}

/** The middle cell and this many rings around it. */
export function rings(count: number): Cell[] {
  return disc(count, () => true);
}

/** All cells whose centre is within a circle. */
export function round(radius: number): Cell[] {
  return disc(Math.ceil(radius), ({ x, y }) => Math.hypot(x, y) <= radius);
}

export const NEIGHBOURS = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]] as const;

export const keyOf = (q: number, r: number) => `${q},${r}`;

/** The cell that contains a point. */
export function cellOf(x: number, y: number): { q: number; r: number } {
  const r = y / 1.5;
  const q = x / WIDTH - r / 2;
  let [nearQ, nearR] = [Math.round(q), Math.round(r)];
  const nearS = Math.round(-q - r);
  const [offQ, offR, offS] = [Math.abs(nearQ - q), Math.abs(nearR - r), Math.abs(nearS + q + r)];
  if (offQ > offR && offQ > offS) nearQ = -nearR - nearS;
  else if (offR > offS) nearR = -nearQ - nearS;
  return { q: nearQ, r: nearR };
}

/** Corner i of a cell. Corners i and i + 1 enclose the side towards NEIGHBOURS[i]. */
export const CORNERS = Array.from({ length: 6 }, (_, i) => {
  const angle = (Math.PI / 3) * i - Math.PI / 6;
  return [Math.cos(angle), Math.sin(angle)] as const;
});

export function traceHex(context: CanvasRenderingContext2D | Path2D, x: number, y: number, size: number) {
  CORNERS.forEach(([dx, dy], i) => {
    if (i === 0) context.moveTo(x + dx * size, y + dy * size);
    else context.lineTo(x + dx * size, y + dy * size);
  });
  context.closePath();
}

/** The outline of many cells as the path of an SVG. */
export function hexPath(cells: readonly Cell[], size = 1): string {
  return cells
    .map(({ x, y }) => `M${CORNERS.map(([dx, dy]) => `${(x + dx * size).toFixed(2)} ${(y + dy * size).toFixed(2)}`).join("L")}Z`)
    .join("");
}
