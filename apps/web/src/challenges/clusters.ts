import type { Point } from "./land";

/** One badge, or a number that stands for several ones that are too close to each other on the screen. */
export interface Cluster extends Point {
  /** The challenges in it, as numbers in the list of challenges. */
  members: readonly number[];
  /** How many kilometres apart its two parts are. 0 for a single badge. */
  apart: number;
  /** The one that it is a part of when the map shows more. */
  outer: Cluster | null;
}

/** Symbols that would be closer than this many pixels become one number. */
export const GAP = 48;

/**
 * Joins the two closest badges again and again until there is one number for all. What the map shows depends only on its
 * scale then, so moving it sideways never changes a number.
 */
export function clustersOf(spots: readonly Point[]): Cluster[] {
  const all: Cluster[] = spots.map(({ x, y }, i) => ({ x, y, members: [i], apart: 0, outer: null }));
  const open = [...all];
  while (open.length > 1) {
    let [a, b, closest] = [0, 1, Infinity];
    for (let i = 0; i < open.length; i++) {
      for (let j = i + 1; j < open.length; j++) {
        const far = Math.hypot(open[i]!.x - open[j]!.x, open[i]!.y - open[j]!.y);
        if (far < closest) [a, b, closest] = [i, j, far];
      }
    }
    const [one, other] = [open[a]!, open[b]!];
    const members = [...one.members, ...other.members];
    const share = other.members.length / members.length;
    const joined: Cluster = {
      x: one.x + (other.x - one.x) * share, y: one.y + (other.y - one.y) * share,
      members, apart: Math.max(closest, one.apart, other.apart), outer: null,
    };
    one.outer = other.outer = joined;
    all.push(joined);
    open.splice(b, 1);
    open[a] = joined;
  }
  return all;
}

/** What the map shows with this many pixels per kilometre. */
export const shownAt = (clusters: readonly Cluster[], scale: number): Cluster[] =>
  clusters.filter(({ apart, outer }) => apart * scale < GAP && (outer === null || outer.apart * scale >= GAP));
