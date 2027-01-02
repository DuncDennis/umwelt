import type { Language } from "../data/country";
import type { Spot } from "./challenges";
import file from "./land.json";

/** The land of Central Europe with the real borders of its regions. pipeline/land.py makes land.json. One step on the map is a kilometre. */

/** What is no region. The countries around are only a shadow. */
export const SEA = -1;
export const AROUND = -2;

export interface Point {
  x: number;
  y: number;
}
/** A rectangle on the map. */
export interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** A border between two regions, or the coast. It ends where it meets another one, or is a ring. */
export interface Line {
  /** What lies on either side, as places in `REGIONS`. */
  sides: readonly [number, number];
  /** x and y in turn. */
  corners: readonly number[];
  box: Box;
}

/** The ids of the regions, such as "AT-9". */
export const REGIONS: readonly string[] = file.regions;
export const LINES: readonly Line[] = file.lines.map(([one, other, ...steps]) => {
  const corners: number[] = [];
  let [x, y] = [0, 0];
  for (let i = 0; i < steps.length; i += 2) {
    [x, y] = [x + steps[i]!, y + steps[i + 1]!];
    corners.push(x * file.step, y * file.step);
  }
  return { sides: [one!, other!], corners, box: boxOf(corners) };
});

function boxOf(corners: readonly number[]): Box {
  const box = { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity };
  for (let i = 0; i < corners.length; i += 2) {
    const [x, y] = [corners[i]!, corners[i + 1]!];
    if (x < box.left) box.left = x;
    if (x > box.right) box.right = x;
    if (y < box.top) box.top = y;
    if (y > box.bottom) box.bottom = y;
  }
  return box;
}
const around = (boxes: readonly Box[]): Box => ({
  left: Math.min(...boxes.map(({ left }) => left)), right: Math.max(...boxes.map(({ right }) => right)),
  top: Math.min(...boxes.map(({ top }) => top)), bottom: Math.max(...boxes.map(({ bottom }) => bottom)),
});

/** Runs over a line from left to right and crosses every border on it. */
function crossings(y: number, cross: (x: number, line: Line) => void) {
  for (const line of LINES) {
    if (y < line.box.top || y > line.box.bottom) continue;
    const { corners } = line;
    for (let i = 3; i < corners.length; i += 2) {
      const [a, b] = [corners[i - 2]!, corners[i]!];
      if (a > y !== b > y) cross(corners[i - 3]! + ((y - a) / (b - a)) * (corners[i - 1]! - corners[i - 3]!), line);
    }
  }
}

/** Tells the region at each x of a line from left to right. They have to be asked for in order. */
function regionsAlong(y: number): (x: number) => number {
  const borders: { at: number; sides: readonly [number, number] }[] = [];
  crossings(y, (at, { sides }) => borders.push({ at, sides }));
  borders.sort((a, b) => a.at - b.at);
  let [region, next] = [SEA, 0];
  return (x) => {
    for (; next < borders.length && borders[next]!.at <= x; next++) {
      const [one, other] = borders[next]!.sides;
      region = region === one ? other : one;
    }
    return region;
  };
}

/** The region at a place on the map. */
export function regionAt(x: number, y: number): number {
  return regionsAlong(y)(x);
}

/** Points in rows and columns that stand for the land around them, for sums, distances and relief. */
export const GRID = 3;
const WHOLE = around(LINES.filter(({ sides: [one] }) => one >= 0).map(({ box }) => box));
const COLUMNS = Math.ceil((WHOLE.right - WHOLE.left) / GRID);
const ROWS = Math.ceil((WHOLE.bottom - WHOLE.top) / GRID);
/** The region at each point. */
export const grid = { ...WHOLE, columns: COLUMNS, rows: ROWS, region: new Int16Array(COLUMNS * ROWS).fill(SEA) };
export const pointAt = (cell: number): Point => ({
  x: WHOLE.left + ((cell % COLUMNS) + 0.5) * GRID,
  y: WHOLE.top + (Math.floor(cell / COLUMNS) + 0.5) * GRID,
});
for (let row = 0; row < ROWS; row++) {
  const region = regionsAlong(WHOLE.top + (row + 0.5) * GRID);
  for (let column = 0; column < COLUMNS; column++) grid.region[row * COLUMNS + column] = region(WHOLE.left + (column + 0.5) * GRID);
}
const cellsOf = REGIONS.map((): number[] => []);
grid.region.forEach((region, cell) => region >= 0 && cellsOf[region]!.push(cell));

const EARTH_KM = 6371;
const RADIAN = Math.PI / 180;

/** A place on the map. Areas keep their size, as in `flat` in land.py. */
export function project([lat, lon]: Spot): Point {
  const [middle, turn, up] = [file.middle[0]! * RADIAN, (lon - file.middle[1]!) * RADIAN, lat * RADIAN];
  const k = EARTH_KM * Math.sqrt(2 / (1 + Math.sin(middle) * Math.sin(up) + Math.cos(middle) * Math.cos(up) * Math.cos(turn)));
  return {
    x: k * Math.cos(up) * Math.sin(turn),
    y: -k * (Math.cos(middle) * Math.sin(up) - Math.sin(middle) * Math.cos(up) * Math.cos(turn)),
  };
}

/** The place on the earth at a point of the map, the other way round. */
export function spotAt({ x, y }: Point): Spot {
  const far = Math.hypot(x, y);
  if (far === 0) return [file.middle[0]!, file.middle[1]!];
  const [middle, c] = [file.middle[0]! * RADIAN, 2 * Math.asin(far / (2 * EARTH_KM))];
  return [
    Math.asin(Math.cos(c) * Math.sin(middle) - (y * Math.sin(c) * Math.cos(middle)) / far) / RADIAN,
    file.middle[1]! + Math.atan2(x * Math.sin(c), far * Math.cos(middle) * Math.cos(c) + y * Math.sin(middle) * Math.sin(c)) / RADIAN,
  ];
}

/** A circle as a border. */
export function circle([lat, lon, km]: readonly [number, number, number]): Spot[] {
  return Array.from({ length: 32 }, (_, i): Spot => {
    const angle = (i * Math.PI) / 16;
    return [lat + (km * Math.cos(angle)) / 111.2, lon + (km * Math.sin(angle)) / (111.2 * Math.cos(lat * RADIAN))];
  });
}

/** What the map needs to know about a challenge. */
export interface Mapped {
  id: string;
  /** In one or both languages. */
  title: string | Partial<Record<Language, string>>;
  /** The name of a drawing, see Badge.tsx. */
  icon: string;
  /** The logo that its maker gave it, see logo.ts. */
  logo?: string;
  /** One of these three tells where it holds: the corners of a place, a circle with its radius in kilometres, or whole countries and states by id. */
  border?: readonly Spot[];
  circle?: readonly [lat: number, lon: number, km: number];
  regions?: readonly string[];
}

export const titleOf = ({ title }: Mapped, language: Language) =>
  typeof title === "string" ? title : title[language] ?? title.en ?? title.de ?? "";

export const borderOf = ({ border, circle: round }: Mapped): readonly Spot[] | null => border ?? (round ? circle(round) : null);

/** Where a challenge holds, and where its badge stands on the map. */
export interface Site {
  /** The corners of its area, or null if it holds in whole regions. */
  border: readonly Point[] | null;
  /** Those regions. Empty for an area of its own. */
  regions: ReadonlySet<number>;
  /** Points spread evenly over it, each with its region. */
  points: readonly (Point & { region: number })[];
  box: Box;
  /** In square kilometres. */
  size: number;
  /** The place of the badge. */
  spot: Point;
  /** The ids of the countries and states that it was made for, or those that its area lies in. */
  where: readonly string[];
}

/** An area that reaches over a border with less than this share of it is not named after that state. */
const SHARE = 0.05;
/** So many points, at most, stand for an area in each direction. */
const SAMPLES = 28;
/** Badges are at least this many kilometres apart, so that they come apart when the map is close enough. */
const APART = 1.6;

const boxAround = (corners: readonly Point[]) => boxOf(corners.flatMap(({ x, y }) => [x, y]));

export function isInside(border: readonly Point[], x: number, y: number): boolean {
  let inside = false;
  border.forEach((a, i) => {
    const b = border[(i + 1) % border.length]!;
    if (a.y > y !== b.y > y && x < a.x + ((y - a.y) / (b.y - a.y)) * (b.x - a.x)) inside = !inside;
  });
  return inside;
}

/** How far a point is from a border, on either side of it. */
export function farFrom(border: readonly Point[], x: number, y: number): number {
  return Math.min(...border.map((a, i) => {
    const b = border[(i + 1) % border.length]!;
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(a.x + t * dx - x, a.y + t * dy - y);
  }));
}

/** The land of an area as points, and its size. */
function spread(border: readonly Point[], box: Box): Pick<Site, "points" | "size"> {
  const step = Math.max(box.right - box.left, box.bottom - box.top) / SAMPLES;
  const points: Site["points"][number][] = [];
  for (let y = box.top + step / 2; y < box.bottom; y += step) {
    for (let x = box.left + step / 2; x < box.right; x += step) {
      const region = isInside(border, x, y) ? regionNear(x, y) : SEA;
      if (region >= 0) points.push({ x, y, region });
    }
  }
  return { points, size: points.length * step * step };
}

/** The region at a place, from the closest point of the grid. That is quick, but up to two kilometres off at a border. */
function regionNear(x: number, y: number): number {
  const [column, row] = [Math.floor((x - WHOLE.left) / GRID), Math.floor((y - WHOLE.top) / GRID)];
  return column >= 0 && column < COLUMNS && row >= 0 && row < ROWS ? grid.region[row * COLUMNS + column]! : SEA;
}

const known: Site["points"][] = [];
const pointsOf = (region: number) => (known[region] ??= cellsOf[region]!.map((cell) => ({ ...pointAt(cell), region })));
/** The regions that belong to an id, which is that of a country or a state. */
const regionsIn = (id: string) => new Set([...REGIONS.keys()].filter((region) => REGIONS[region] === id || REGIONS[region]!.startsWith(`${id}-`)));
export const boxOfLand = (regions: ReadonlySet<number>) => around(LINES.filter(({ sides: [a, b] }) => regions.has(a) !== regions.has(b)).map(({ box }) => box));

/** All of Central Europe. */
export const EVERYWHERE = boxOfLand(new Set(REGIONS.keys()));

/** Finds the place of each challenge. */
export function sitesOf(challenges: readonly Mapped[]): Site[] {
  const same = new Map<string, number>();
  const sites = challenges.map((challenge): Site => {
    const corners = borderOf(challenge);
    const border = corners && corners.map(project);
    const regions = new Set(border ? [] : (challenge.regions ?? []).flatMap((id) => [...regionsIn(id)]));
    const box = border ? boxAround(border) : boxOfLand(regions);
    const points = [...regions].flatMap(pointsOf);
    const land = border ? spread(border, box) : { points, size: points.length * GRID ** 2 };
    const counts = new Map<string, number>();
    for (const { region } of land.points) counts.set(REGIONS[region]!, (counts.get(REGIONS[region]!) ?? 0) + 1);
    const most = Math.max(...counts.values());
    const states = [...counts].filter(([, count]) => count === most || count >= SHARE * land.points.length).sort((a, b) => b[1] - a[1]);
    // Of several challenges in one area, each badge stands a little to the right of the one before.
    const key = JSON.stringify(corners ?? challenge.regions);
    const before = same.get(key) ?? 0;
    same.set(key, before + 1);
    const middle = spotOf(land.points, box);
    const spot = { x: middle.x + before * Math.max(APART, Math.sqrt(land.size / Math.PI) * 0.8), y: middle.y };
    return { border, regions, box, ...land, spot, where: border ? states.map(([id]) => id) : challenge.regions ?? [] };
  });
  keepApart(sites.map(({ spot }) => spot));
  return sites;
}

/** Moves badges that stand almost at the same place away from each other. */
function keepApart(spots: Point[]) {
  for (let turn = 0; turn < 30; turn++) {
    spots.forEach((a, i) => spots.slice(i + 1).forEach((b) => {
      const [dx, dy] = [b.x - a.x || 0.01, b.y - a.y];
      const far = Math.hypot(dx, dy);
      const lack = (APART - far) / 2;
      if (lack <= 0.001) return;
      const [px, py] = [(dx / far) * lack, (dy / far) * lack];
      [a.x, a.y, b.x, b.y] = [a.x - px, a.y - py, b.x + px, b.y + py];
    }));
  }
}

/** The place for a symbol or a name: well inside some land, and there as close to its middle as possible. Brandenburg has its middle in Berlin. */
function spotOf(points: readonly Point[], box: Box): Point {
  if (points.length === 0) return { x: (box.left + box.right) / 2, y: (box.top + box.bottom) / 2 };
  const [x, y] = [points.reduce((sum, point) => sum + point.x, 0) / points.length, points.reduce((sum, point) => sum + point.y, 0) / points.length];
  const room = roomIn(points);
  // A country has more points than an iPhone takes as arguments of Math.max.
  const most = room.reduce((most, far) => Math.max(most, far), 0);
  let [best, closest] = [{ x, y }, Infinity];
  points.forEach((point, i) => {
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

/** A country or a state with the place for its name. */
export interface Land extends Point {
  id: string;
  kind: "country" | "state";
  /** In square kilometres. */
  size: number;
}
/** All countries and states. Liechtenstein and Luxembourg have no states. */
export const LANDS: readonly Land[] = [...new Set([...REGIONS.map((id) => id.split("-")[0]!), ...REGIONS])].map((id) => {
  const regions = regionsIn(id);
  const points = [...regions].flatMap(pointsOf);
  return { id, kind: id.includes("-") ? "state" : "country", size: points.length * GRID ** 2, ...spotOf(points, boxOfLand(regions)) };
});

/** Whether a challenge holds at a place on the map. */
export const holdsAt = ({ border, regions }: Site, x: number, y: number): boolean => (border ? isInside(border, x, y) : regions.has(regionAt(x, y)));

/** Whether something of the area of a challenge lies in a part of the map. */
export function isIn(site: Site, { left, right, top, bottom }: Box): boolean {
  const { box, spot, points } = site;
  if (box.left > right || box.right < left || box.top > bottom || box.bottom < top) return false;
  return [spot, ...points].some(({ x, y }) => x >= left && x <= right && y >= top && y <= bottom) || holdsAt(site, (left + right) / 2, (top + bottom) / 2);
}

function closestOf(points: readonly Point[], x: number, y: number): number {
  let closest = Infinity;
  for (const point of points) closest = Math.min(closest, (point.x - x) ** 2 + (point.y - y) ** 2);
  return Math.sqrt(closest);
}

/** A spot at the coast or at a border may be this many kilometres outside, because the outlines are not exact. */
const INEXACT = 5;

/** Whether a spot on the earth is on the map. */
export function isCovered(spot: Spot): boolean {
  const { x, y } = project(spot);
  return regionAt(x, y) >= 0 || REGIONS.some((_, region) => closestOf(pointsOf(region), x, y) < INEXACT);
}

/** About how far a challenge is from a spot, in kilometres. 0 where it holds. */
export function kmTo(site: Site, spot: Spot): number {
  const { x, y } = project(spot);
  if (holdsAt(site, x, y)) return 0;
  return site.border ? farFrom(site.border, x, y) : closestOf(site.points, x, y);
}

/** Lines in the format of SVG, which canvases take as well. */
const write = (value: number) => String(Math.round(value * 100) / 100);

/** Follows a line with curves instead of corners. It is the same curve in both directions, so neighbours fit together. */
function curve(corners: readonly number[]): string {
  const last = corners.length - 2;
  let path = "";
  for (let i = 2; i < last; i += 2) {
    const [x, y] = [corners[i]!, corners[i + 1]!];
    const end = i + 2 === last ? [corners[last]!, corners[last + 1]!] : [(x + corners[i + 2]!) / 2, (y + corners[i + 3]!) / 2];
    path += `Q${write(x)} ${write(y)} ${write(end[0]!)} ${write(end[1]!)}`;
  }
  return last === 2 ? `L${write(corners[2]!)} ${write(corners[3]!)}` : path;
}

/** A line on its own. */
export const pathOf = ({ corners }: Line): string =>
   `M${write(corners[0]!)} ${write(corners[1]!)}${curve(corners)}`;

/** The outline of some regions as closed loops. */
export function outlineOf(regions: ReadonlySet<number>): string {
  const endOf = (corners: readonly number[]) => `${write(corners.at(-2)!)} ${write(corners.at(-1)!)}`;
  const startOf = (corners: readonly number[]) => `${write(corners[0]!)} ${write(corners[1]!)}`;
  const open = new Set<Line>(LINES.filter(({ sides: [one, other] }) => regions.has(one) !== regions.has(other)));
  const at = new Map<string, Line[]>();
  for (const line of open) for (const end of [startOf(line.corners), endOf(line.corners)]) at.set(end, [...(at.get(end) ?? []), line]);
  let path = "";
  for (const first of open) {
    const start = startOf(first.corners);
    path += `M${start}`;
    let next: Line | undefined = first;
    for (let from = start; next; next = at.get(from)?.find((line) => open.has(line))) {
      open.delete(next);
      const corners: readonly number[] = startOf(next.corners) === from ? next.corners : backwards(next.corners);
      path += curve(corners);
      from = endOf(corners);
      if (from === start) break;
    }
    path += "Z";
  }
  return path;
}
function backwards(corners: readonly number[]): number[] {
  const turned: number[] = [];
  for (let i = corners.length - 2; i >= 0; i -= 2) turned.push(corners[i]!, corners[i + 1]!);
  return turned;
}

/** The outline of a challenge. */
export const shapeOf = ({ border, regions }: Site): string =>
  border ? `M${border.map(({ x, y }) => `${write(x)} ${write(y)}`).join("L")}Z` : outlineOf(regions);
