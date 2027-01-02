import { cornerAt, hexagon, type Point } from "../hex/frame";
import type { Pixels } from "../host";

/** The badge and the button that closes the card lie on the collage. These are the same numbers as in the styles, in CSS pixels. */
const badgeAt = (height: number) => ({ x: 90, y: height - 22, radius: 79 });
const buttonAt = (width: number) => ({ x: width - 34, y: 38, radius: 22 });

/** Up to so many species are strips, because hexagons would leave holes between so few. */
export const FEW = 8;
/** So many hexagons are in full sight, if there are enough species. The cut ones at the edges come on top. */
const WHOLE = 15;
/** The most species that a collage can show. */
export const MOST_SHOWN = 40;
/** A hexagon counts as in sight if this much of it is. With less than a sliver, it gets no photo. */
const IN_SIGHT = 0.72;
const SLIVER = 0.05;
/** The radius of the sign of a find. */
const SIGN = 9;
/** Half the width of the lines between the photos. */
const GAP = 1.6;

type Context = CanvasRenderingContext2D;
interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}
/** The place of one photo. */
export interface Piece extends Box {
  trace: (context: Context) => void;
  /** How much of it is in sight, from 0 to 1. */
  seen: number;
  /** Where the sign of a find is, or null if there is no room for it in sight. */
  sign: Point | null;
  /** The colours of the photo go on from here to the left edge, behind the badge. */
  from?: number;
}

interface Cell {
  x: number;
  y: number;
  seen: number;
}
/** Points all over a hexagon with a side at the top and corners 1 away from the middle. */
const SAMPLES = [-3, -2, -1, 0, 1, 2, 3].flatMap((i) => [-3, -2, -1, 0, 1, 2, 3].map((j) => [i / 3.5, (j / 3.5) * 0.87] as const))
  .filter(([x, y]) => Math.abs(x) + Math.abs(y) / Math.sqrt(3) <= 1);

/** Tells whether everything within `room` of a point is in sight. */
const sight = (width: number, height: number, room: number) => {
  const hides = [badgeAt(height), buttonAt(width)];
  return (x: number, y: number) =>
    x >= room && x <= width - room && y >= room && y <= height - room && hides.every((one) => (one.x - x) ** 2 + (one.y - y) ** 2 >= (one.radius + room) ** 2);
};

/** The place for a sign within a shape without dents, whose corners go clockwise: as far to the lower right as it is all in sight. */
function signIn(corners: readonly Point[], width: number, height: number): Point | null {
  const room = SIGN + 2;
  const isSeen = sight(width, height, room);
  const sides = corners.map(([x, y], i) => {
    const [toX, toY] = corners[(i + 1) % corners.length]!;
    const length = Math.hypot(toX - x, toY - y);
    return { x, y, dx: (toX - x) / length, dy: (toY - y) / length };
  });
  const isInside = (x: number, y: number) => sides.every((side) => side.dx * (y - side.y) - side.dy * (x - side.x) >= room);
  const [xs, ys] = [corners.map(([x]) => x), corners.map(([, y]) => y)];
  let best: Point | null = null;
  for (let x = Math.min(...xs); x < Math.max(...xs); x += 3) {
    for (let y = Math.min(...ys); y < Math.max(...ys); y += 3) {
      if ((!best || x + y > best[0] + best[1]) && isInside(x, y) && isSeen(x, y)) best = [x, y];
    }
  }
  return best;
}

/** The hexagons that cover a box, moved by a part of their distance. */
function comb(width: number, height: number, radius: number, moveX: number, moveY: number): Cell[] {
  const [stepX, stepY] = [radius * 1.5, radius * Math.sqrt(3)];
  const isSeen = sight(width, height, 0);
  const cells: Cell[] = [];
  for (let column = -2; (column - 1) * stepX < width; column++) {
    for (let row = -2; (row - 1) * stepY < height; row++) {
      const [x, y] = [(column + moveX) * stepX, (row + (column & 1 ? 0.5 : 0) + moveY) * stepY];
      const seen = SAMPLES.filter(([dx, dy]) => isSeen(x + dx * radius, y + dy * radius)).length / SAMPLES.length;
      if (seen > 0) cells.push({ x, y, seen });
    }
  }
  return cells;
}

/** The largest hexagons of which so many are in sight, and where they have to lie for that. */
function bestComb(width: number, height: number, count: number): { cells: Cell[]; radius: number } {
  // A cell takes about 2.6 times the square of its radius.
  for (let radius = Math.sqrt((width * height) / 2.6 / count); ; radius *= 0.97) {
    let best: Cell[] = [];
    let most = 0;
    for (let moveX = 0; moveX < 2; moveX += 0.2) {
      for (let moveY = 0; moveY < 1; moveY += 0.2) {
        const cells = comb(width, height, radius, moveX, moveY);
        const good = cells.map(({ seen }) => seen).filter((seen) => seen >= IN_SIGHT).sort((a, b) => b - a);
        const score = good.length < count ? 0 : good.slice(0, count).reduce((sum, seen) => sum + seen, 0);
        if (score > most) [best, most] = [cells, score];
      }
    }
    if (most > 0) return { cells: best, radius };
  }
}

/** Hexagons as on the map of life. The first ones are in sight, from the middle outwards, and the last ones are cut. */
function honeycomb(count: number, width: number, height: number): Piece[] {
  const { cells, radius } = bestComb(width, height, Math.min(count, WHOLE));
  const far = ({ x, y }: Cell) => Math.hypot(x - width * 0.58, y - height * 0.45);
  const isWhole = ({ seen }: Cell) => seen >= IN_SIGHT;
  const order = [...cells.filter(isWhole).sort((a, b) => far(a) - far(b)), ...cells.filter((cell) => !isWhole(cell)).sort((a, b) => b.seen - a.seen)];
  return order.map(({ x, y, seen }) => ({
    x: x - radius, y: y - radius, width: 2 * radius, height: 2 * radius, seen,
    trace: (context) => hexagon(context, x, y, radius - GAP, true),
    sign: signIn([0, 1, 2, 3, 4, 5].map((corner): Point => {
      const [dx, dy] = cornerAt(radius, corner, true);
      return [x + dx, y + dy];
    }), width, height),
  }));
}

/** One or two rows of photos, parted by lines that lean like the sides of a hexagon. */
function strips(count: number, width: number, height: number): Piece[] {
  const rows = count <= FEW / 2 ? 1 : 2;
  const tall = height / rows;
  const lean = tall / Math.sqrt(3);
  // The lower row starts behind the badge, so it has room for fewer.
  const behind = badgeAt(height).x + 28;
  const lower = rows === 1 ? 0 : Math.round((count * (width - behind)) / (2 * width - behind));
  return [count - lower, lower].slice(0, rows).flatMap((size, row) => Array.from({ length: size }, (_, i): Piece => {
    const start = row === 0 ? 0 : behind;
    const wide = (width - start) / size;
    const side = row === 0 ? 0.5 : -0.5;
    /** The line before a strip, at the top for 1 and at the bottom for -1. The outer ones lie outside. */
    const line = (at: number, end: 1 | -1) => (at === 0 ? -lean : at === size ? width + lean : start + at * wide + side * end * lean);
    const [top, bottom] = [row * tall + (row === 0 ? 0 : GAP), (row + 1) * tall - (row === rows - 1 ? 0 : GAP)];
    const corners: [Point, Point, Point, Point] = [[line(i, 1) + GAP, top], [line(i + 1, 1) - GAP, top], [line(i + 1, -1) - GAP, bottom], [line(i, -1) + GAP, bottom]];
    const from = i === 0 && start > 0 ? start * 0.8 : null;
    const left = Math.max(from ?? 0, Math.min(corners[0][0], corners[3][0]));
    const right = Math.min(width, Math.max(corners[1][0], corners[2][0]));
    return {
      x: left, y: top, width: right - left, height: bottom - top, seen: 1, ...(from !== null && { from }),
      trace: (context) => {
        corners.forEach(([x, y], k) => (k === 0 ? context.moveTo(x, y) : context.lineTo(x, y)));
        context.closePath();
      },
      sign: signIn(corners, width, height),
    };
  }));
}

/** The places of the photos of so many species. There can be more places than species, and those stay empty. */
export const piecesOf = (count: number, width: number, height: number): Piece[] =>
  (count <= FEW ? strips(count, width, height) : honeycomb(count, width, height)).filter(({ seen }) => seen > SLIVER);

/** What lies between the photos, and in places without one. */
const LINES = { light: "#26331d", dark: "#10170d" };
const EMPTY = { light: ["#3f5a35", "#48653c", "#395230"], dark: ["#1f2d1a", "#25351f", "#1b2817"] };
const toneOf = (dark: boolean) => (dark ? "dark" : "light");

/** Empties the canvas for a new collage. Pixels are CSS pixels. */
export function drawEmpty(context: Context, pieces: readonly Piece[], width: number, height: number, dark: boolean) {
  context.fillStyle = LINES[toneOf(dark)];
  context.fillRect(0, 0, width, height);
  pieces.forEach((piece, i) => {
    const colours = EMPTY[toneOf(dark)];
    context.fillStyle = colours[i % colours.length]!;
    context.beginPath();
    piece.trace(context);
    context.fill();
  });
}

/** The photo fills the box, and what does not fit is cut off on both sides. */
function cover(context: Context, { image, size }: Pixels, { x, y, width, height }: Box) {
  const { naturalWidth = size, naturalHeight = size } = image as Partial<HTMLImageElement>;
  const scale = Math.max(width / naturalWidth, height / naturalHeight);
  context.imageSmoothingQuality = "high";
  context.drawImage(image, (naturalWidth - width / scale) / 2, (naturalHeight - height / scale) / 2, width / scale, height / scale, x, y, width, height);
}

export function drawPhoto(context: Context, piece: Piece, photo: Pixels) {
  context.save();
  context.beginPath();
  piece.trace(context);
  context.clip();
  if (piece.from !== undefined) {
    // A tiny copy gets soft when it is stretched, so that only its colours go on.
    const tiny = document.createElement("canvas");
    tiny.width = tiny.height = 5;
    cover(tiny.getContext("2d")!, photo, { x: 0, y: 0, width: 5, height: 5 });
    context.drawImage(tiny, 0, 0, 2, 5, 0, piece.y, piece.from + 2, piece.height);
  }
  cover(context, photo, piece);
  context.restore();
}

/** The sign of a find, as on the small pictures of the card: a tick for a confirmed one, and three dots for one that waits. */
export function drawSign(context: Context, { sign }: Piece, confirmed: boolean) {
  if (!sign) return;
  context.save();
  context.translate(...(sign as [number, number]));
  context.scale(SIGN / 10, SIGN / 10);
  context.lineCap = context.lineJoin = "round";
  context.beginPath();
  context.arc(0, 0, 10, 0, 2 * Math.PI);
  context.fillStyle = confirmed ? "#2f7d32" : "#e3b23c";
  context.fill();
  context.strokeStyle = "#fff";
  context.lineWidth = 2;
  context.stroke();
  context.beginPath();
  if (confirmed) {
    context.moveTo(-5, 0.5);
    context.lineTo(-1.5, 4);
    context.lineTo(5, -4);
  } else {
    for (const dot of [-4.5, 0, 4.5]) {
      context.moveTo(dot, 0);
      context.lineTo(dot + 0.01, 0);
    }
    context.strokeStyle = "#131c10";
  }
  context.lineWidth = 2.8;
  context.stroke();
  context.restore();
}
