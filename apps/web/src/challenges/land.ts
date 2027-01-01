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
  /** One of these three tells where it holds: the corners of a place, a circle with its radius in kilometres, or whole countries and states by id. */
  border?: readonly Spot[];
  circle?: readonly [lat: number, lon: number, km: number];
  regions?: readonly string[];
}

export const titleOf = ({ title }: Mapped, language: Language) =>
  typeof title === "string" ? title : title[language] ?? title.en ?? title.de ?? "";

export const borderOf = ({ border, circle: round }: Mapped): readonly Spot[] | null => border ?? (round ? circle(round) : null);

/** Something that can fill the map: Central Europe, a country, a state, or the place of some challenges in a state. */
export interface Area {
  kind: "all" | "country" | "state" | "place";
  /** That of a country or state. Empty for the others. */
  id: string;
  /** Its number in the list of all areas. */
  index: number;
  /** The number of the area around it, or null for Central Europe. */
  outer: number | null;
  inner: number[];
  /** The regions that it is made of. Empty for a place. */
  regions: ReadonlySet<number>;
  /** The corners of a place. */
  border: readonly Point[] | null;
  /** Points spread evenly over it, each with its region. */
  points: readonly (Point & { region: number })[];
  box: Box;
  /** In square kilometres. */
  size: number;
  /** The challenges that hold in just this area, as numbers in the list of challenges. */
  own: number[];
  /** All challenges that hold in the area or a part of it. */
  all: ReadonlySet<number>;
}

/** The number of Central Europe in the list. */
export const ALL = 0;
/** A place that reaches over a border with less than this share of it stays out of that state. */
const SHARE = 0.05;
/** So many points, at most, stand for a place in each direction. */
const SAMPLES = 28;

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

/** The land of a place as points, and its size. */
function spread(border: readonly Point[], box: Box): Pick<Area, "points" | "size"> {
  const step = Math.max(box.right - box.left, box.bottom - box.top) / SAMPLES;
  const points: Area["points"][number][] = [];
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

/** Sorts the challenges into countries, states and places. A place on both sides of a border is in both states. */
export function areasOf(challenges: readonly Mapped[]): Area[] {
  const areas: Area[] = [];
  const add = (area: Pick<Area, "kind" | "id" | "outer" | "regions" | "border" | "points" | "box" | "size">): Area => {
    const added = { ...area, index: areas.length, inner: [], own: [], all: new Set<number>() };
    areas.push(added);
    if (area.outer !== null) areas[area.outer]!.inner.push(added.index);
    return added;
  };
  const addLand = (kind: Area["kind"], id: string, outer: number | null, regions: ReadonlySet<number>) => {
    const points = [...regions].flatMap((region) => pointsOf(region));
    const box = around(LINES.filter(({ sides: [a, b] }) => regions.has(a) !== regions.has(b)).map(({ box }) => box));
    return add({ kind, id, outer, regions, border: null, points, box, size: points.length * GRID ** 2 });
  };
  addLand("all", "", null, new Set(REGIONS.keys()));
  const country = new Map<string, Area>();
  /** The smallest area that holds each region. */
  const smallest = REGIONS.map((id, region) => {
    const of = id.split("-")[0]!;
    if (!country.has(of)) country.set(of, addLand("country", of, ALL, new Set([...REGIONS.keys()].filter((i) => REGIONS[i]!.split("-")[0] === of))));
    // Liechtenstein and Luxembourg have no states.
    return id === of ? country.get(of)! : addLand("state", id, country.get(of)!.index, new Set([region]));
  });

  const places = new Map<string, Area[]>();
  challenges.forEach((challenge, number) => {
    const corners = borderOf(challenge);
    if (!corners) {
      for (const id of challenge.regions ?? []) areas.find((area) => area.id === id)?.own.push(number);
      return;
    }
    const key = JSON.stringify(corners);
    if (!places.has(key)) {
      const border = corners.map(project);
      const box = boxAround(border);
      const land = spread(border, box);
      const counts = new Map<Area, number>();
      for (const { region } of land.points) counts.set(smallest[region]!, (counts.get(smallest[region]!) ?? 0) + 1);
      const most = Math.max(...counts.values());
      const holding = [...counts].filter(([, count]) => count === most || count >= SHARE * land.points.length);
      places.set(key, holding.map(([state]) => add({ kind: "place", id: "", outer: state.index, regions: new Set(), border, box, ...land })));
    }
    for (const place of places.get(key)!) place.own.push(number);
  });
  // From the inside out, because an area comes after the one around it.
  for (const area of areas.toReversed()) area.all = new Set([...area.own, ...area.inner.flatMap((index) => [...areas[index]!.all])].sort((a, b) => a - b));
  return areas;
}
const known: Area["points"][] = [];
const pointsOf = (region: number) => (known[region] ??= cellsOf[region]!.map((cell) => ({ ...pointAt(cell), region })));

/** The areas to zoom through from Central Europe to this one. */
export function pathTo(areas: readonly Area[], index: number): number[] {
  const path = [index];
  for (let { outer } = areas[index]!; outer !== null; { outer } = areas[outer]!) path.unshift(outer);
  return path;
}

/** The country or state in an area that a region belongs to. */
export const partNumberOf = (areas: readonly Area[], index: number, region: number): number | undefined =>
  areas[index]!.inner.find((one) => areas[one]!.regions.has(region));

/** The part of an area at a place on the map, or the closest one within `slack`. Of places that lie in each other it is the smallest. */
export function partAt(areas: readonly Area[], index: number, x: number, y: number, slack: number): number | null {
  const inner = areas[index]!.inner.map((one) => areas[one]!);
  const places = inner.filter(({ border }) => border).sort((a, b) => a.size - b.size);
  const place = places.find(({ border }) => isInside(border!, x, y));
  if (place) return place.index;
  const land = partNumberOf(areas, index, regionAt(x, y));
  if (land !== undefined) return land;
  let [best, closest] = [null as number | null, slack];
  for (const { index, border, box, points } of inner) {
    if (x < box.left - slack || x > box.right + slack || y < box.top - slack || y > box.bottom + slack) continue;
    const far = border ? farFrom(border, x, y) : closestOf(points, x, y) - GRID / 2;
    if (far < closest) [best, closest] = [index, far];
  }
  return best;
}

function closestOf(points: readonly Point[], x: number, y: number): number {
  let closest = Infinity;
  for (const point of points) closest = Math.min(closest, (point.x - x) ** 2 + (point.y - y) ** 2);
  return Math.sqrt(closest);
}

/** A spot at the coast or at a border may be this far outside, because the outlines are not exact. */
const INEXACT = 5;

/** The smallest area at a spot on the earth, or null outside of Central Europe. */
export function areaAt(areas: readonly Area[], spot: Spot): number | null {
  const { x, y } = project(spot);
  let index = ALL;
  for (;;) {
    const { kind, inner } = areas[index]!;
    // Nobody is in a place that is only close.
    const exact = kind !== "all" && inner.every((one) => areas[one]!.border);
    const part = kind === "place" ? null : partAt(areas, index, x, y, exact ? 0 : INEXACT);
    if (part === null) return index === ALL ? null : index;
    index = part;
  }
}

/** About how far a challenge is from a spot, in kilometres. 0 where it holds. */
export function kmTo(areas: readonly Area[], challenge: number, spot: Spot): number {
  const { x, y } = project(spot);
  return Math.min(...areas.filter(({ own }) => own.includes(challenge)).map(({ border, regions, points }) => {
    if (border) return isInside(border, x, y) ? 0 : farFrom(border, x, y);
    return regions.has(regionAt(x, y)) ? 0 : closestOf(points, x, y);
  }));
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

/** The borders that `chosen` picks, as open lines. */
export const bordersOf = (chosen: (one: number, other: number) => boolean): string =>
  LINES.filter(({ sides }) => chosen(...sides)).map(({ corners }) => `M${write(corners[0]!)} ${write(corners[1]!)}${curve(corners)}`).join("");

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

const shapes = new WeakMap<Area, string>();
/** The outline of an area. */
export function shapeOf(area: Area): string {
  if (!shapes.has(area)) shapes.set(area, area.border ? `M${area.border.map(({ x, y }) => `${write(x)} ${write(y)}`).join("L")}Z` : outlineOf(area.regions));
  return shapes.get(area)!;
}
