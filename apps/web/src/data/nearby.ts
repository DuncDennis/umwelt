import type { Country } from "./country";

export interface Spot {
  lat: number;
  lon: number;
}

/** The file CE-nearby.json, written by pipeline/nearby.py: which species were recorded around each cell of a grid. */
export interface Nearby {
  /** In kilometres, from the middle of a cell to the record. */
  radius: number;
  /** The south-west corner of the grid and the size of a cell, in degrees. */
  south: number;
  west: number;
  height: number;
  width: number;
  rows: number;
  columns: number;
  /** The cells that touch the map, numbered row by row from the south-west. Each is stored as the step from the one before. */
  cells: number[];
  /** For each species, in the order of the species file, how many cells in turn are not near and near one of its records. */
  species: number[][];
}

/**
 * The file CE-outlines.json, written by pipeline/outlines.py: the rings of each region, in thousandths of a degree.
 * A ring holds the longitude and latitude of its first corner, then the steps to the next ones.
 */
export type Outlines = Record<string, number[][]>;

let loading: Promise<[Nearby, Outlines]> | null = null;

/** Loads both files once, and only when the filter is used. */
export function loadNearby(): Promise<[Nearby, Outlines]> {
  const load = async (file: string) => {
    const response = await fetch(`${import.meta.env.BASE_URL}data/${file}`);
    if (!response.ok) throw new Error(`${file}: ${response.status}`);
    return response.json();
  };
  loading ??= Promise.all([load("CE-nearby.json"), load("CE-outlines.json")]) as Promise<[Nearby, Outlines]>;
  loading.catch(() => (loading = null));
  return loading;
}

/** The region that a spot is in. For a spot just outside, such as on a lake or at sea, the one with the closest corner. */
export function regionAt(outlines: Outlines, { lat, lon }: Spot): string {
  let closest = "";
  let least = Infinity;
  for (const [region, rings] of Object.entries(outlines)) {
    let inside = false;
    for (const ring of rings) {
      const corners: [x: number, y: number][] = [];
      let [x, y] = [0, 0];
      for (let i = 0; i < ring.length; i += 2) {
        [x, y] = [x + ring[i]!, y + ring[i + 1]!];
        corners.push([x / 1000 - lon, y / 1000 - lat]);
      }
      let [px, py] = corners.at(-1)!;
      for (const [cx, cy] of corners) {
        // Counts the borders to the east of the spot. Holes count too, so Berlin is not in Brandenburg.
        if (cy > 0 !== py > 0 && cx - (cy * (px - cx)) / (py - cy) > 0) inside = !inside;
        const away = Math.hypot(cx * Math.cos((lat * Math.PI) / 180), cy);
        if (away < least) [closest, least] = [region, away];
        [px, py] = [cx, cy];
      }
    }
    if (inside) return region;
  }
  return closest;
}

/** The species, by position, that were recorded within the radius around a spot. Null when the spot is not on the map. */
export function speciesNear(country: Country, file: Nearby, { lat, lon }: Spot): Set<number> | null {
  const [row, column] = [Math.floor((lat - file.south) / file.height), Math.floor((lon - file.west) / file.width)];
  if (row < 0 || row >= file.rows || column < 0 || column >= file.columns) return null;
  let cell = 0;
  const own = file.cells.findIndex((step) => (cell += step) === row * file.columns + column);
  if (own < 0) return null;
  const near = new Set<number>();
  file.species.forEach((runs, i) => {
    let end = 0;
    // Every second run is near.
    if (runs.findIndex((length) => (end += length) > own) % 2 === 1) near.add(country.firstSpecies + i);
  });
  return near;
}

/** Towns to choose from when the device does not tell where it is. */
export const TOWNS: readonly { en: string; de: string; lat: number; lon: number }[] = (
  [
    ["Augsburg", "", 48.37, 10.9], ["Berlin", "", 52.52, 13.4], ["Białystok", "", 53.13, 23.16], ["Bielefeld", "", 52.02, 8.53],
    ["Bern", "", 46.95, 7.45], ["Bratislava", "", 48.15, 17.11], ["Bregenz", "", 47.5, 9.75],
    ["Bremen", "", 53.08, 8.8], ["Brno", "Brünn", 49.2, 16.61], ["Budapest", "", 47.5, 19.04], ["Chur", "", 46.85, 9.53],
    ["Cologne", "Köln", 50.94, 6.96], ["Debrecen", "", 47.53, 21.63], ["Dortmund", "", 51.51, 7.47], ["Dresden", "", 51.05, 13.74],
    ["Erfurt", "", 50.98, 11.03], ["Frankfurt", "", 50.11, 8.68], ["Freiburg", "", 47.99, 7.85], ["Gdańsk", "Danzig", 54.35, 18.65],
    ["Geneva", "Genf", 46.2, 6.14], ["Göttingen", "", 51.53, 9.93], ["Graz", "", 47.07, 15.44], ["Hamburg", "", 53.55, 9.99],
    ["Hanover", "Hannover", 52.37, 9.73], ["Innsbruck", "", 47.27, 11.39], ["Karlsruhe", "", 49.01, 8.4], ["Kassel", "", 51.31, 9.49],
    ["Kiel", "", 54.32, 10.14], ["Klagenfurt", "", 46.62, 14.31], ["Košice", "Kaschau", 48.72, 21.26], ["Krakow", "Krakau", 50.06, 19.94],
    ["Leipzig", "", 51.34, 12.37], ["Linz", "", 48.31, 14.29], ["Ljubljana", "", 46.06, 14.51], ["Lodz", "", 51.76, 19.46],
    ["Lublin", "", 51.25, 22.57], ["Lugano", "", 46.0, 8.95], ["Luxembourg", "Luxemburg", 49.61, 6.13], ["Magdeburg", "", 52.13, 11.63],
    ["Maribor", "", 46.55, 15.65], ["Munich", "München", 48.14, 11.58], ["Nuremberg", "Nürnberg", 49.45, 11.08], ["Olomouc", "Olmütz", 49.59, 17.25],
    ["Olsztyn", "Allenstein", 53.78, 20.48], ["Ostrava", "", 49.82, 18.26], ["Pécs", "", 46.07, 18.23], ["Pilsen", "", 49.74, 13.38],
    ["Poznań", "Posen", 52.41, 16.93], ["Prague", "Prag", 50.08, 14.44], ["Regensburg", "", 49.02, 12.1], ["Rostock", "", 54.09, 12.1],
    ["Rzeszów", "", 50.04, 22.0], ["Saarbrücken", "", 49.24, 6.99], ["Salzburg", "", 47.8, 13.05], ["Schwerin", "", 53.63, 11.41],
    ["Stuttgart", "", 48.78, 9.18], ["Szczecin", "Stettin", 53.43, 14.55], ["Szeged", "", 46.25, 20.15], ["Ulm", "", 48.4, 9.99],
    ["Vaduz", "", 47.14, 9.52], ["Vienna", "Wien", 48.21, 16.37], ["Warsaw", "Warschau", 52.23, 21.01], ["Wrocław", "Breslau", 51.11, 17.03],
    ["Würzburg", "", 49.79, 9.94], ["Zurich", "Zürich", 47.38, 8.54],
  ] as const
).map(([en, de, lat, lon]) => ({ en, de: de || en, lat, lon }));
