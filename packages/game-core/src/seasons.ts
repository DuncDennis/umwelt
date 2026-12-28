import type { Goal } from "./levels";

/** A goal with a time window that comes back every year. Its texts are in the app, by id. */
export interface Season extends Goal {
  /** First and last day, as in 12-01. A window may run over the new year. */
  from: string;
  to: string;
}

/** Genera that mostly flower between March and May. */
export const EARLY_BLOOMERS: readonly number[] = [
  950583, 204212, 55818, 125137, 51607, 55810, 56223, 50829, 55820, 124357, 49149, 576410, 55779, 55794, 60096, 72051, 49869,
];

const BUTTERFLIES = [47223, 48508, 47922, 47923, 47653, 59166];

/** One challenge for each season, so that one is always open. */
export const SEASONS: readonly Season[] = [
  { id: "winter-birds", from: "12-01", to: "02-29", within: [3], rank: "species", count: 10 },
  { id: "early-bloomers", from: "03-01", to: "05-31", within: EARLY_BLOOMERS, rank: "genus", count: 5 },
  { id: "summer-butterflies", from: "06-01", to: "08-31", within: BUTTERFLIES, rank: "species", count: 6 },
  { id: "autumn-mushrooms", from: "09-01", to: "11-30", within: [50814], rank: "genus", count: 5 },
];

/** The year in which the season around this day began, or null when the day is outside of it. */
export function editionOf({ from, to }: Season, day: string): number | null {
  const year = Number(day.slice(0, 4));
  const date = day.slice(5);
  if (from <= to) return from <= date && date <= to ? year : null;
  if (date >= from) return year;
  return date <= to ? year - 1 : null;
}

/** The day on which an edition ends. */
export function lastDay({ from, to }: Season, edition: number): string {
  const year = from <= to ? edition : edition + 1;
  const leap = new Date(Date.UTC(year, 1, 29)).getUTCMonth() === 1;
  return `${year}-${to === "02-29" && !leap ? "02-28" : to}`;
}
