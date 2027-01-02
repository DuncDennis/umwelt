import { hexagon } from "../hex/frame";
import type { Pixels } from "../host";

export const DESIGNS = ["honeycomb", "panels", "prints", "blend", "window"] as const;
export type Design = (typeof DESIGNS)[number];
type Context = CanvasRenderingContext2D;

export interface Tile {
  species: number;
  ink: string;
  photo: Pixels | null;
  /** Found, and confirmed or not. */
  found: boolean | null;
}
/** Where the badge and the button that closes the card lie, in CSS pixels. */
const badge = (height: number) => ({ x: 90, y: height - 22, r: 80 });
const button = (width: number) => ({ x: width - 34, y: 38, r: 22 });

/** A fixed number from 0 to 1. */
function chance(a: number, b: number): number {
  const value = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return value - Math.floor(value);
}

/** Draws a photo so that it fills a box. */
function cover(context: Context, { photo, ink }: Tile, x: number, y: number, width: number, height: number) {
  context.fillStyle = ink;
  context.fillRect(x, y, width, height);
  if (!photo) return;
  const image = photo.image as HTMLImageElement;
  const [wide, tall] = [image.naturalWidth || photo.size, image.naturalHeight || photo.size];
  const scale = Math.max(width / wide, height / tall);
  context.imageSmoothingQuality = "high";
  context.drawImage(image, (wide - width / scale) / 2, (tall - height / scale) / 2, width / scale, height / scale, x, y, width, height);
}

/** The sign of a find: a tick, or three dots while it waits. */
function sign(context: Context, x: number, y: number, r: number, confirmed: boolean) {
  context.fillStyle = confirmed ? "#2f7d32" : "#e3b23c";
  context.strokeStyle = "#fff";
  context.lineWidth = r * 0.2;
  context.beginPath();
  context.arc(x, y, r, 0, 7);
  context.fill();
  context.stroke();
  context.lineCap = context.lineJoin = "round";
  context.beginPath();
  if (confirmed) {
    context.lineWidth = r * 0.3;
    context.moveTo(x - r * 0.45, y + r * 0.05);
    context.lineTo(x - r * 0.12, y + r * 0.38);
    context.lineTo(x + r * 0.48, y - r * 0.35);
    context.stroke();
  } else {
    context.fillStyle = "#131c10";
    for (const step of [-1, 0, 1]) context.rect(x + step * r * 0.45 - r * 0.12, y - r * 0.12, r * 0.24, r * 0.24);
    context.fill();
  }
}

interface Cell {
  x: number;
  y: number;
  /** How much of it is in sight, from 0 to 1. */
  seen: number;
}
/** Hexagons with a side at the top that cover a box, with the ones in sight first. */
function comb(width: number, height: number, radius: number, dx: number, dy: number, hides: readonly { x: number; y: number; r: number }[]): Cell[] {
  const [stepX, stepY] = [radius * 1.5, radius * Math.sqrt(3)];
  const cells: Cell[] = [];
  for (let column = -2; column * stepX < width + 3 * radius; column++) {
    for (let row = -2; row * stepY < height + 3 * radius; row++) {
      const [x, y] = [column * stepX + dx * stepX, (row + (column & 1 ? 0.5 : 0)) * stepY + dy * stepY];
      let [all, seen] = [0, 0];
      for (let i = -3; i <= 3; i++) {
        for (let j = -3; j <= 3; j++) {
          const [px, py] = [(i / 3.5) * radius, (j / 3.5) * radius * 0.87];
          if (Math.abs(px) + Math.abs(py) / Math.sqrt(3) > radius) continue;
          all++;
          const [ax, ay] = [x + px, y + py];
          if (ax >= 0 && ax <= width && ay >= 0 && ay <= height && !hides.some((one) => Math.hypot(one.x - ax, one.y - ay) < one.r)) seen++;
        }
      }
      if (seen > 0) cells.push({ x, y, seen: seen / all });
    }
  }
  return cells;
}

/** The largest hexagons with which so many species are in sight. */
function bestComb(width: number, height: number, count: number, hides: readonly { x: number; y: number; r: number }[]) {
  const GOOD = 0.72;
  for (let radius = height * 0.62; radius > 12; radius *= 0.975) {
    let best: Cell[] | null = null;
    let most = 0;
    for (let dx = 0; dx < 2; dx += 0.125) {
      for (let dy = 0; dy < 1; dy += 0.125) {
        const cells = comb(width, height, radius, dx, dy, hides);
        const good = cells.filter(({ seen }) => seen >= GOOD);
        const score = good.length >= count ? good.map(({ seen }) => seen).sort((a, b) => b - a).slice(0, count).reduce((sum, one) => sum + one, 0) : 0;
        if (score > most) [best, most] = [cells, score];
      }
    }
    if (best) return { cells: best, radius };
  }
  return { cells: comb(width, height, 20, 0, 0, hides), radius: 20 };
}

const FEW = 8;
/** Photos in hexagons, as on the map of life. Species fill the ones in sight first. */
function honeycomb(context: Context, tiles: readonly Tile[], width: number, height: number, want: number, dark: boolean) {
  // So few photos are large enough to fill the picture without empty hexagons. The lines between them lean like the sides of a hexagon.
  if (tiles.length <= FEW) return panels(context, tiles, width, height, FEW, dark ? "#10170d" : "#26331d");
  const hides = [badge(height), button(width)];
  const { cells, radius } = bestComb(width, height, Math.min(want, tiles.length), hides);
  const middle = { x: width * 0.58, y: height * 0.45 };
  const far = ({ x, y }: Cell) => Math.hypot(x - middle.x, y - middle.y);
  const order = [...cells.filter(({ seen }) => seen >= 0.72).sort((a, b) => far(a) - far(b)), ...cells.filter(({ seen }) => seen < 0.72).sort((a, b) => b.seen - a.seen)];
  context.fillStyle = dark ? "#10170d" : "#26331d";
  context.fillRect(0, 0, width, height);
  order.forEach(({ x, y }, i) => {
    const tile = tiles[i];
    context.save();
    context.beginPath();
    hexagon(context, x, y, radius - 1.6, true);
    context.clip();
    if (tile) cover(context, tile, x - radius, y - radius, 2 * radius, 2 * radius);
    else {
      context.globalAlpha = 0.3 + 0.35 * chance(i, 3);
      context.fillStyle = dark ? "#3a5233" : "#5f7f4c";
      context.fillRect(x - radius, y - radius, 2 * radius, 2 * radius);
    }
    context.restore();
  });
  order.forEach(({ x, y, seen }, i) => {
    const found = tiles[i]?.found;
    const r = Math.max(8, Math.min(13, radius * 0.24));
    if (found !== null && found !== undefined && seen > 0.5) sign(context, x + radius * 0.5, y + radius * 0.5, r, found);
  });
}

/** Photos side by side, parted by slanted lines. */
function panels(context: Context, tiles: readonly Tile[], width: number, height: number, want: number, paper: string) {
  const count = Math.min(want, tiles.length);
  const rows = count <= 4 ? 1 : count <= 8 ? 2 : 3;
  // The lowest row starts behind the badge, so it has room for fewer.
  const hidden = rows > 1 ? 118 : 0;
  const last = rows > 1 ? Math.max(1, Math.round((count * (width - hidden)) / (rows * width - hidden))) : 0;
  const upper = rows > 1 ? rows - 1 : 1;
  const sizes = Array.from({ length: upper }, (_, row) => Math.floor((count - last) / upper) + (row < (count - last) % upper ? 1 : 0));
  if (rows > 1) sizes.push(last);
  const tall = height / rows;
  const lean = tall / Math.sqrt(3);
  context.fillStyle = paper;
  context.fillRect(0, 0, width, height);
  let at = 0;
  sizes.forEach((size, row) => {
    const way = row % 2 ? -1 : 1;
    const start = row === rows - 1 ? hidden : 0;
    const wide = (width - start) / size;
    const edge = (i: number, top: boolean) => (i === 0 ? -lean : i === size ? width + lean : start + i * wide + (top ? 0.5 : -0.5) * lean * way);
    for (let i = 0; i < size; i++) {
      const tile = tiles[at++]!;
      const [top, bottom] = [row * tall + (row ? 1.5 : 0), (row + 1) * tall - (row < rows - 1 ? 1.5 : 0)];
      const gap = 1.7;
      const corners = [[edge(i, true) + gap, top], [edge(i + 1, true) - gap, top], [edge(i + 1, false) - gap, bottom], [edge(i, false) + gap, bottom]] as const;
      context.save();
      context.beginPath();
      corners.forEach(([x, y], k) => (k ? context.lineTo(x, y) : context.moveTo(x, y)));
      context.clip();
      const [left, right] = [Math.max(i === 0 ? start * 0.8 : 0, Math.min(...corners.map(([x]) => x))), Math.min(width, Math.max(...corners.map(([x]) => x)))];
      if (left > 0 && i === 0) {
        // Around the badge, only the colours of the photo go on. A tiny copy of it gets soft when it is stretched.
        const tiny = document.createElement("canvas");
        tiny.width = tiny.height = 5;
        cover(tiny.getContext("2d")!, tile, 0, 0, 5, 5);
        context.imageSmoothingEnabled = true;
        context.drawImage(tiny, 0, 0, 2, 5, 0, top, left + 2, bottom - top);
      }
      cover(context, tile, left, top, right - left, bottom - top);
      context.restore();
      if (tile.found !== null) sign(context, Math.min(width - 16, edge(i + 1, false) - 18 - (way < 0 ? lean * 0.15 : 0)), bottom - 15, 10, tile.found);
    }
  });
}

/** Points that spread evenly over a box, in rows. */
function spread(count: number, width: number, height: number) {
  const rows = Math.max(1, Math.round(Math.sqrt((count * height) / width)));
  const points: { x: number; y: number; wide: number; tall: number }[] = [];
  for (let row = 0, left = count; row < rows; row++) {
    const size = Math.round(left / (rows - row));
    left -= size;
    for (let i = 0; i < size; i++) points.push({ x: ((i + 0.5) / size) * width, y: ((row + 0.5) / rows) * height, wide: width / size, tall: height / rows });
  }
  return points;
}

/** Small prints that lie over each other on the map. */
function prints(context: Context, tiles: readonly Tile[], width: number, height: number, want: number) {
  const some = tiles.slice(0, want);
  const points = spread(some.length, width, height);
  // Those further down lie on top, in a mixed order.
  const order = points.map((_, i) => i).sort((a, b) => chance(a, 5) - chance(b, 5));
  for (const i of order) {
    const { x, y, wide, tall } = points[i]!;
    const tile = some[i]!;
    const side = Math.min(height * 0.78, 1.16 * Math.sqrt(wide * tall));
    context.save();
    context.translate(x + (chance(i, 1) - 0.5) * wide * 0.16, y + (chance(i, 2) - 0.5) * tall * 0.2);
    context.rotate((chance(i, 3) - 0.5) * 0.34);
    context.shadowColor = "rgb(0 0 0 / 0.5)";
    context.shadowBlur = 24;
    context.shadowOffsetY = 6;
    context.fillStyle = "#fbfaf0";
    const rim = Math.max(3, side * 0.045);
    context.fillRect(-side / 2, -side / 2, side, side);
    context.shadowColor = "transparent";
    cover(context, tile, -side / 2 + rim, -side / 2 + rim, side - 2 * rim, side - 2 * rim);
    if (tile.found !== null) sign(context, side / 2 - rim - 9, side / 2 - rim - 9, 10, tile.found);
    context.restore();
  }
}

/** Photos that run into each other without lines. */
function blend(context: Context, tiles: readonly Tile[], width: number, height: number, want: number) {
  const some = tiles.slice(0, want);
  const points = spread(some.length, width, height);
  context.fillStyle = some[0]!.ink;
  context.fillRect(0, 0, width, height);
  const scale = context.getTransform().a;
  some.forEach((tile, i) => {
    const { x, y, wide, tall } = points[i]!;
    cover(context, tile, x - wide / 2, y - tall / 2, wide, tall);
  });
  some.forEach((tile, i) => {
    const { x, y, wide, tall } = points[i]!;
    const [w, h] = [wide * 1.5, tall * 1.5];
    const layer = document.createElement("canvas");
    [layer.width, layer.height] = [Math.ceil(w * scale), Math.ceil(h * scale)];
    const own = layer.getContext("2d")!;
    own.scale(scale, scale);
    cover(own, tile, 0, 0, w, h);
    own.globalCompositeOperation = "destination-in";
    own.translate(w / 2, h / 2);
    own.scale(w / 2, h / 2);
    const fade = own.createRadialGradient(0, 0, 0.52, 0, 0, 1);
    for (let k = 0; k <= 8; k++) fade.addColorStop(k / 8, `rgb(0 0 0 / ${(1 + Math.cos((Math.PI * k) / 8)) / 2})`);
    own.fillStyle = fade;
    own.fillRect(-1, -1, 2, 2);
    // At the sides of the picture there is no neighbour to run into.
    context.drawImage(layer, x - w / 2, y - h / 2, w, h);
  });
  some.forEach((tile, i) => tile.found !== null && sign(context, points[i]!.x + points[i]!.wide * 0.3, points[i]!.y + points[i]!.tall * 0.3, 10, tile.found));
}

/** How many species each design shows at most, for a width of 374 pixels. */
export const MOST_SHOWN: Record<Design, number> = { honeycomb: 15, panels: 12, prints: 14, blend: 12, window: 14 };
/** So many are loaded, because the honeycomb also fills the cells at its edges. */
export const CAST = 34;

/** `land` draws the map, and `area` is the shape of the area on it, in CSS pixels. */
export function drawCollage(context: Context, design: Design, tiles: readonly Tile[], width: number, height: number, dark: boolean, land: () => void, area: { path: Path2D; box: readonly [number, number, number, number] } | null) {
  const pixel = context.canvas.width / width;
  const reset = () => context.setTransform(pixel, 0, 0, pixel, 0, 0);
  reset();
  const want = MOST_SHOWN[design];
  if (design === "honeycomb") return honeycomb(context, tiles, width, height, want, dark);
  if (design === "panels") return panels(context, tiles, width, height, want, dark ? "#1b2418" : "#eef1da");
  if (design === "blend") return blend(context, tiles, width, height, want);
  land();
  reset();
  if (design === "prints") {
    context.fillStyle = "rgb(0 0 0 / 0.16)";
    context.fillRect(0, 0, width, height);
    return prints(context, tiles, width, height, want);
  }
  if (!area) return;
  const [x, y, w, h] = area.box;
  context.save();
  context.clip(area.path);
  context.translate(x, y);
  const { cells, radius } = bestComb(w, h, Math.min(want, tiles.length), []);
  const inside = cells.map((cell) => ({ ...cell, in: context.isPointInPath(area.path, (x + cell.x) * pixel, (y + cell.y) * pixel) }));
  inside.sort((a, b) => Number(b.in) - Number(a.in) || b.seen - a.seen).forEach((cell, i) => {
    context.save();
    context.beginPath();
    hexagon(context, cell.x, cell.y, radius - 0.8, true);
    context.clip();
    cover(context, tiles[i % tiles.length]!, cell.x - radius, cell.y - radius, 2 * radius, 2 * radius);
    context.restore();
  });
  context.restore();
  context.lineJoin = "round";
  for (const [style, line] of [["#131c10", 5], ["#fff8e6", 2.6]] as const) {
    context.strokeStyle = style;
    context.lineWidth = line;
    context.stroke(area.path);
  }
}
