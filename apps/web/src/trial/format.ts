import { isInside, type Spot } from "../challenges/challenges";

export type Text = string | { en?: string; de?: string };
export interface GoalFile {
  name?: Text; hint?: Text; part?: Text; picture?: number;
  /** A species counts if it is in one of `taxa`, in none of `not`, and has all of `tags`. */
  taxa?: number[]; not?: number[]; tags?: string[];
  /** One species of each tag of this layer is needed, instead of any species. */
  each?: "role" | "habitat";
  /** Different species that this goal needs at every level, if not the number of the level. */
  species?: number;
}
export interface ChallengeFile {
  format: 1; id?: string; title: Text; about?: Text; tips?: { en?: string[]; de?: string[] }; by?: string; icon: string;
  border?: Spot[]; circle?: [number, number, number]; regions?: string[];
  /** `goals`: how many must be met (all without it). `species`: different species for each goal (1 without it). */
  levels: { goals?: number; species?: number }[];
  goals: GoalFile[];
}
export interface Find { species: number; branch: number[]; tags: readonly string[]; spot?: Spot; region?: string | null; confirmed: boolean }

export const LAYER: Record<"role" | "habitat", string[]> = {
  role: ["producer", "eater", "predator", "omnivore", "recycler", "parasite", "partner"],
  habitat: ["forest", "meadow", "freshwater", "wetland", "coast", "mountains", "rock", "town"],
};
const km = ([a, b]: Spot, [c, d]: Spot) => Math.hypot(a - c, (b - d) * Math.cos((a * Math.PI) / 180)) * 111.2;

export const isHere = (c: ChallengeFile, f: Find): boolean =>
  c.border ? !!f.spot && isInside(f.spot, c.border)
  : c.circle ? !!f.spot && km(f.spot, [c.circle[0], c.circle[1]]) <= c.circle[2]
  : c.regions ? !!f.region && c.regions.some((r) => f.region === r || f.region!.startsWith(`${r}-`))
  : true;
export const fits = (g: GoalFile, f: Find): boolean =>
  (!g.taxa || g.taxa.some((t) => f.branch.includes(t))) && !g.not?.some((t) => f.branch.includes(t)) && (g.tags ?? []).every((t) => f.tags.includes(t));

/** How many species a goal has. With `each`, as many as the tag with the fewest. */
export function countOf(g: GoalFile, finds: Find[]): number {
  const mine = finds.filter((f) => fits(g, f));
  const distinct = (some: Find[]) => new Set(some.map((f) => f.species)).size;
  return g.each ? Math.min(...LAYER[g.each].map((tag) => distinct(mine.filter((f) => f.tags.includes(tag))))) : distinct(mine);
}
/** The level reached, 0 for none. */
export function levelOf(c: ChallengeFile, all: Find[]): number {
  const counts = c.goals.map((g) => countOf(g, all.filter((f) => isHere(c, f))));
  return c.levels.findLastIndex(({ goals = counts.length, species = 1 }) => counts.filter((n, i) => n >= (c.goals[i]!.species ?? species)).length >= goals) + 1;
}
