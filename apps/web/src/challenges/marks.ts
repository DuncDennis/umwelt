import type { Camera } from "../world/camera";
import type { Area, Point } from "./land";

/** What can be selected on the map: an area by its number, or a challenge that holds in the whole open area, as `~number`. */
export type Target = number;

/** A symbol on the map, with a name below or above it if there is room. */
export interface Mark {
  target: Target;
  /** The middle of the symbol on the map in pixels. */
  x: number;
  y: number;
  /** The width of the symbol in pixels, or 0 for a name alone. */
  size: number;
  name: string;
  named: "below" | "above" | false;
}

/** The width of a badge and of a number, in pixels. */
export const BADGE = 46;
export const NUMBER = 34;
const LARGE_BADGE = 64;
/** Areas with a smaller radius in pixels show no name without a number. */
const NAME_FROM = 17;
/** About the size of the letters of a name, in pixels. */
const LETTER = 6.6;
const LINE = 14;
const WIDEST = 92;
/** Symbols keep this far from the edge of the map, in pixels. */
const EDGE = 6;
/** The small number beside a badge that stands for several challenges takes this much more room, in pixels. */
const STACK = 12;
/** The button in the lower right corner of the map: how far its middle is from both edges, and its radius. */
const BUTTON = { right: 32, bottom: 35, radius: 30 };

/**
 * The place for a symbol: well inside the area, and there as close to its middle as possible. Brandenburg has its middle
 * in Berlin. Of a place on a border, it is in the part that lies in the open state.
 */
export function spotOf({ points }: Area, regions?: ReadonlySet<number>): Point {
  const own = regions && points.some(({ region }) => regions.has(region)) ? points.filter(({ region }) => regions.has(region)) : points;
  const [x, y] = [own.reduce((sum, point) => sum + point.x, 0) / own.length, own.reduce((sum, point) => sum + point.y, 0) / own.length];
  const room = roomIn(own);
  // Central Europe has more points than an iPhone takes as arguments of Math.max.
  const most = room.reduce((most, far) => Math.max(most, far), 0);
  let [best, closest] = [{ x, y }, Infinity];
  own.forEach((point, i) => {
    const far = Math.hypot(point.x - x, point.y - y);
    if (room[i]! >= most * 0.6 && far < closest) [best, closest] = [{ x: point.x, y: point.y }, far];
  });
  return best;
}

/** For each point of an even grid, how many steps it is from the edge. */
function roomIn(points: readonly Point[]): number[] {
  const step = Math.min(...points.slice(1, 40).map((point, i) => Math.abs(point.x - points[i]!.x) || Infinity), 1e6);
  const keyOf = (x: number, y: number) => Math.round(x / step) * 1e5 + Math.round(y / step);
  const at = new Map(points.map(({ x, y }, i) => [keyOf(x, y), i]));
  const beside = points.map(({ x, y }) => [[step, 0], [-step, 0], [0, step], [0, -step]].map(([dx, dy]) => at.get(keyOf(x + dx!, y + dy!))));
  const room = points.map(() => 0);
  let edge = [...points.keys()].filter((i) => beside[i]!.includes(undefined));
  for (let far = 1; edge.length > 0; far++) {
    for (const i of edge) room[i] = far;
    edge = [...new Set(edge.flatMap((i) => beside[i]!.filter((next) => next !== undefined && room[next] === 0) as number[]))];
  }
  return room;
}

/** The symbols of an open area: one for each of its parts, and the badges of the challenges that hold in all of it. */
export function marksOf(areas: readonly Area[], open: number, nameOf: (target: Target) => string, camera: Camera, width: number, height: number): Mark[] {
  const scale = width / 2 / camera.reach;
  const area = areas[open]!;
  const at = ({ x, y }: Point) => ({ x: width / 2 + (x - camera.x) * scale, y: height / 2 + (y - camera.y) * scale });
  const marks = area.inner.map((target): Mark & { radius: number } => {
    const { all, kind, size: land } = areas[target]!;
    const size = kind === "place" ? BADGE : all.size > 0 ? NUMBER : 0;
    return { target, ...at(spotOf(areas[target]!, area.regions)), size, name: nameOf(target), named: false, radius: Math.sqrt(land / Math.PI) * scale };
  });
  const middle = at(spotOf(area));
  const size = area.own.length === 1 ? LARGE_BADGE : BADGE;
  area.own.forEach((challenge, i) => marks.push({
    target: ~challenge, x: middle.x + (i - (area.own.length - 1) / 2) * (size + 6), y: middle.y, size, name: nameOf(~challenge), named: false, radius: Infinity,
  }));

  const symbols = marks.filter(({ size }) => size > 0);
  const roomOf = ({ target, size }: Mark) => size / 2 + (target >= 0 && areas[target]!.kind === "place" && areas[target]!.own.length > 1 ? STACK : 0);
  for (let turn = 0; turn < 40; turn++) {
    for (const a of symbols) for (const b of symbols) {
      if (a.target >= b.target) continue;
      const [dx, dy] = [b.x - a.x || 0.01, b.y - a.y];
      const far = Math.hypot(dx, dy);
      const lack = roomOf(a) + roomOf(b) + 3 - far;
      if (lack <= 0) continue;
      const [px, py] = [(dx / far) * lack * 0.5, (dy / far) * lack * 0.5];
      [a.x, a.y, b.x, b.y] = [a.x - px, a.y - py, b.x + px, b.y + py];
    }
    for (const mark of symbols) {
      const room = mark.size / 2 + EDGE;
      const [dx, dy] = [mark.x - width + BUTTON.right, mark.y - height + BUTTON.bottom];
      const far = Math.hypot(dx, dy) || 1;
      const lack = Math.max(0, mark.size / 2 + BUTTON.radius - far);
      [mark.x, mark.y] = [mark.x + (dx / far) * lack, mark.y + (dy / far) * lack];
      [mark.x, mark.y] = [Math.min(width - room, Math.max(room, mark.x)), Math.min(height - room, Math.max(room, mark.y))];
    }
  }

  const taken: { target: Target | null; left: number; right: number; top: number; bottom: number }[] = symbols.map(({ target, x, y, size }) => ({ target, left: x - size / 2, right: x + size / 2, top: y - size / 2, bottom: y + size / 2 }));
  taken.push({ target: null, left: width - BUTTON.right - BUTTON.radius, right: width, top: height - BUTTON.bottom - BUTTON.radius, bottom: height });
  // The name of a single challenge stands above the map already.
  const nameless = area.kind === "place" && area.own.length === 1;
  for (const mark of nameless ? [] : [...marks].sort((a, b) => b.size - a.size || b.radius - a.radius)) {
    if (mark.size === 0 && mark.radius < NAME_FROM) continue;
    const wide = Math.min(WIDEST, Math.max(...mark.name.split(/[ -]/).map((word) => word.length), Math.min(mark.name.length, WIDEST / LETTER)) * LETTER);
    const tall = Math.ceil((mark.name.length * LETTER) / WIDEST) * LINE;
    for (const side of ["below", "above"] as const) {
      const top = mark.size === 0 ? mark.y - tall / 2 : side === "below" ? mark.y + mark.size / 2 : mark.y - mark.size / 2 - tall;
      const box = { target: mark.target, left: mark.x - wide / 2, right: mark.x + wide / 2, top, bottom: top + tall };
      if (box.left < 2 || box.right > width - 2 || box.bottom > height - 2 || box.top < 2) continue;
      if (taken.some((other) => other.target !== mark.target && other.left < box.right && box.left < other.right && other.top < box.bottom && box.top < other.bottom)) continue;
      mark.named = side;
      taken.push(box);
      break;
    }
  }
  return marks.filter(({ size, named }) => size > 0 || named);
}

/** The symbol under a finger. It can be larger than its area. */
export const markAt = (marks: readonly Mark[], x: number, y: number): Mark | undefined =>
  marks.filter(({ size }) => size > 0).map((mark) => ({ mark, far: Math.hypot(mark.x - x, mark.y - y) }))
    .filter(({ mark, far }) => far < mark.size / 2 + 4).sort((a, b) => a.far - b.far)[0]?.mark;
