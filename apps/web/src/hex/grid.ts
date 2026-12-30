/** A cell is a hexagon with a point at the top. Its corners are 1 away from its middle. */
const WIDTH = Math.sqrt(3);

export const NEIGHBOURS = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]] as const;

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

/**
 * Adds a hexagon to a path that gets filled or clips. Those need no closePath, and with it a path of thousands of hexagons
 * would take seconds, because browsers measure the whole path each time.
 */
export function traceHex(context: CanvasRenderingContext2D | Path2D, x: number, y: number, size: number) {
  CORNERS.forEach(([dx, dy], i) => {
    if (i === 0) context.moveTo(x + dx * size, y + dy * size);
    else context.lineTo(x + dx * size, y + dy * size);
  });
}
