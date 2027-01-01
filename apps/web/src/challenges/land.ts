import type { Language } from "../data/country";
import { CORNERS, cellOf as gridAt } from "../hex/grid";
import type { Spot } from "./challenges";
import file from "./land.json";

/** The map of Central Europe in hexagons. pipeline/land.py makes land.json. */

/** What is no region. The countries around are only a shadow. */
export const SEA = -1;
export const AROUND = -2;

const WIDTH = Math.sqrt(3);
/** Kilometres from the middle of a hexagon to a corner, which is 1 on the map. */
export const KM = file.km / WIDTH;
const EARTH = 6371 / KM;

const rows = file.rows.length;
const columns = file.rows[0]!.reduce((sum, value, i) => sum + (i % 2 ? value : 0), 0);
const SIZE = rows * columns;

/** The region of each hexagon, as its place in `REGIONS`. */
export const regionAt = new Int16Array(SIZE);
/** The ids of the regions, such as "AT-9". */
export const REGIONS: readonly string[] = file.regions;
/** The middle of each hexagon. */
export const X = new Float32Array(SIZE);
export const Y = new Float32Array(SIZE);

file.rows.forEach((row, r) => {
  let cell = r * columns;
  for (let i = 0; i < row.length; i += 2) {
    regionAt.fill(row[i]!, cell, cell + row[i + 1]!);
    cell += row[i + 1]!;
  }
  const line = r + file.row;
  for (let c = 0; c < columns; c++) {
    X[r * columns + c] = WIDTH * (c + file.column + (line & 1) / 2);
    Y[r * columns + c] = 1.5 * line;
  }
});

/** The hexagon at a place on the map, or -1 outside of it. */
export function cellAt(x: number, y: number): number {
  const { q, r } = gridAt(x, y);
  const [row, column] = [r - file.row, q + ((r - (r & 1)) >> 1) - file.column];
  return row >= 0 && row < rows && column >= 0 && column < columns ? row * columns + column : -1;
}

/** The hexagon at side i of another one. Corners i and i + 1 enclose that side. Every other row is moved by half a hexagon. */
export function beside(cell: number, i: number): number {
  const odd = (Math.floor(cell / columns) + file.row) & 1;
  return cell + [1, columns + odd, columns + odd - 1, -1, odd - columns - 1, odd - columns][i]!;
}

/** All hexagons in a part of the map, row by row, as the first one and the one after the last one. */
export function rowsWithin(left: number, right: number, top: number, bottom: number): [from: number, to: number][] {
  const inside = (value: number, most: number) => Math.min(most, Math.max(0, value));
  const [first, last] = [inside(Math.floor(top / 1.5) - file.row, rows - 1), inside(Math.ceil(bottom / 1.5) - file.row, rows - 1)];
  const [from, to] = [inside(Math.floor(left / WIDTH) - file.column - 1, columns), inside(Math.ceil(right / WIDTH) - file.column + 1, columns)];
  return Array.from({ length: last - first + 1 }, (_, i) => [(first + i) * columns + from, (first + i) * columns + to]);
}

const RADIAN = Math.PI / 180;

/** A place on the map. Areas keep their size, as in `flat` in land.py. */
export function project([lat, lon]: Spot): { x: number; y: number } {
  const [middle, turn, up] = [file.middle[0]! * RADIAN, (lon - file.middle[1]!) * RADIAN, lat * RADIAN];
  const k = EARTH * Math.sqrt(2 / (1 + Math.sin(middle) * Math.sin(up) + Math.cos(middle) * Math.cos(up) * Math.cos(turn)));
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
  cells: readonly number[];
  /** The challenges that hold in just this area, as numbers in the list of challenges. */
  own: number[];
  /** All challenges that hold in the area or a part of it. */
  all: ReadonlySet<number>;
}

/** The number of Central Europe in the list. */
export const ALL = 0;
/** A place that reaches over a border with less than this share of it stays out of that state. */
const SHARE = 0.05;

const byRegion = REGIONS.map((): number[] => []);
const land: number[] = [];
regionAt.forEach((region, cell) => {
  if (region < 0) return;
  byRegion[region]!.push(cell);
  land.push(cell);
});

/** The hexagons inside a border, or the one around its first corner if it is smaller than that. */
export function cellsInside(border: readonly Spot[]): number[] {
  const corners = border.map(project);
  const [xs, ys] = [corners.map(({ x }) => x), corners.map(({ y }) => y)];
  const cells: number[] = [];
  for (const [from, to] of rowsWithin(Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys))) {
    for (let cell = from; cell < to; cell++) {
      if (regionAt[cell]! < 0) continue;
      let inside = false;
      corners.forEach((a, i) => {
        const b = corners[(i + 1) % corners.length]!;
        if (a.y > Y[cell]! !== b.y > Y[cell]! && X[cell]! < a.x + ((Y[cell]! - a.y) / (b.y - a.y)) * (b.x - a.x)) inside = !inside;
      });
      if (inside) cells.push(cell);
    }
  }
  if (cells.length > 0) return cells;
  const middle = cellAt(xs.reduce((a, b) => a + b, 0) / xs.length, ys.reduce((a, b) => a + b, 0) / ys.length);
  return middle >= 0 && regionAt[middle]! >= 0 ? [middle] : [];
}

/** Sorts the challenges into countries, states and places. A place on both sides of a border is in both states. */
export function areasOf(challenges: readonly Mapped[]): Area[] {
  const areas: Area[] = [];
  const add = (kind: Area["kind"], id: string, outer: number | null, cells: readonly number[]): Area => {
    const area: Area = { kind, id, index: areas.length, outer, inner: [], cells, own: [], all: new Set() };
    areas.push(area);
    if (outer !== null) areas[outer]!.inner.push(area.index);
    return area;
  };
  add("all", "", null, land);
  const country = new Map<string, Area>();
  /** The smallest area that holds each region. */
  const smallest = REGIONS.map((id, region) => {
    const of = id.split("-")[0]!;
    if (!country.has(of)) country.set(of, add("country", of, ALL, REGIONS.flatMap((one, i) => (one.split("-")[0] === of ? byRegion[i]! : []))));
    // Liechtenstein and Luxembourg have no states.
    return id === of ? country.get(of)! : add("state", id, country.get(of)!.index, byRegion[region]!);
  });

  const places = new Map<string, Area[]>();
  challenges.forEach((challenge, number) => {
    const border = borderOf(challenge);
    if (!border) {
      for (const id of challenge.regions ?? []) areas.find((area) => area.id === id)?.own.push(number);
      return;
    }
    const cells = cellsInside(border);
    const key = cells.join();
    if (!places.has(key)) {
      const counts = new Map<Area, number>();
      for (const cell of cells) counts.set(smallest[regionAt[cell]!]!, (counts.get(smallest[regionAt[cell]!]!) ?? 0) + 1);
      const most = Math.max(...counts.values());
      const holding = [...counts].filter(([, count]) => count === most || count >= SHARE * cells.length);
      places.set(key, holding.map(([state]) => add("place", "", state.index, cells)));
    }
    for (const place of places.get(key)!) place.own.push(number);
  });
  // From the inside out, because an area comes after the one around it.
  for (const area of areas.toReversed()) area.all = new Set([...area.own, ...area.inner.flatMap((index) => [...areas[index]!.all])].sort((a, b) => a - b));
  return areas;
}

/** The areas to zoom through from Central Europe to this one. */
export function pathTo(areas: readonly Area[], index: number): number[] {
  const path = [index];
  for (let { outer } = areas[index]!; outer !== null; { outer } = areas[outer]!) path.unshift(outer);
  return path;
}

/** The part of an area at a place on the map, or the closest one within `slack`. Of places that lie in each other it is the smallest. */
export function partAt(areas: readonly Area[], index: number, x: number, y: number, slack: number): number | null {
  const partOf = partsOf(areas, index);
  const under = cellAt(x, y);
  const hit = under < 0 ? undefined : partOf(under);
  if (hit !== undefined) return hit;
  let [best, closest] = [null as number | null, Infinity];
  for (const [from, to] of rowsWithin(x - slack - 1, x + slack + 1, y - slack - 1, y + slack + 1)) {
    for (let cell = from; cell < to; cell++) {
      const part = partOf(cell);
      // To the edge of the hexagon, about
      const far = Math.max(0, Math.hypot(X[cell]! - x, Y[cell]! - y) - 1);
      if (part === undefined || far > slack || far >= closest) continue;
      [best, closest] = [part, far];
    }
  }
  return best;
}

type PartOf = (cell: number) => number | undefined;
const parts = new WeakMap<Area, PartOf>();
/** Tells the part of an area that a hexagon belongs to. */
export function partsOf(areas: readonly Area[], index: number): PartOf {
  const area = areas[index]!;
  const known = parts.get(area);
  if (known) return known;
  const byRegion: number[] = [];
  const places = new Map<number, number>();
  // The smallest ones come last and win.
  for (const inner of [...area.inner].sort((a, b) => areas[b]!.cells.length - areas[a]!.cells.length)) {
    const { kind, cells } = areas[inner]!;
    for (const cell of cells) {
      if (kind === "place") places.set(cell, inner);
      else byRegion[regionAt[cell]!] = inner;
    }
  }
  const partOf: PartOf = (cell) => places.get(cell) ?? byRegion[regionAt[cell]!];
  parts.set(area, partOf);
  return partOf;
}

/** The smallest area at a spot on the earth, or null outside of Central Europe. */
export function areaAt(areas: readonly Area[], spot: Spot): number | null {
  const { x, y } = project(spot);
  // A spot at the coast or the border can lie in a hexagon that is mostly outside.
  if (partAt(areas, ALL, x, y, 2) === null) return null;
  let index = ALL;
  for (let part: number | null = ALL; part !== null; part = partAt(areas, index, x, y, areas[index]!.kind === "state" ? 0 : 2)) {
    index = part;
    if (areas[index]!.kind === "place") break;
  }
  return index;
}

/** About how far a challenge is from a spot, in kilometres. 0 where it holds. */
export function kmTo(areas: readonly Area[], challenge: number, spot: Spot): number {
  const { x, y } = project(spot);
  let closest = Infinity;
  for (const { own, cells } of areas) {
    if (own.includes(challenge)) for (const cell of cells) closest = Math.min(closest, Math.hypot(X[cell]! - x, Y[cell]! - y));
  }
  return closest <= 1 ? 0 : closest * KM;
}

/** The outline of some hexagons as loops of corners, x and y in turn, as in world/outline.ts. */
export function outlineOf(cells: readonly number[]): number[][] {
  const area = new Set(cells);
  const sides = new Map<number, { to: number; x: number; y: number }>();
  const cornerOf = (cell: number, i: number) =>
    (Math.round((X[cell]! + CORNERS[i]![0]) / (WIDTH / 2)) + 2048) * 8192 + Math.round((Y[cell]! + CORNERS[i]![1]) * 2) + 4096;
  for (const cell of area) {
    for (let i = 0; i < 6; i++) {
      if (area.has(beside(cell, i))) continue;
      const [dx, dy] = CORNERS[i]!;
      sides.set(cornerOf(cell, i), { to: cornerOf(cell, (i + 1) % 6), x: X[cell]! + dx, y: Y[cell]! + dy });
    }
  }
  const loops: number[][] = [];
  for (const start of sides.keys()) {
    const loop: number[] = [];
    let side = sides.get(start);
    for (let at = start; side; side = sides.get(at)) {
      loop.push(side.x, side.y);
      sides.delete(at);
      at = side.to;
    }
    loops.push(loop);
  }
  return loops;
}
