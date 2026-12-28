import { ENOUGH, LEVELS, type Goal, type Level } from "./levels";
import { RANKS, at, type Path } from "./ranks";
import { TIERS, type Tier } from "./rarity";
import { SEASONS, editionOf, type Season } from "./seasons";

export interface Find {
  /** A path that does not reach a species changes nothing. */
  path: Path;
  /** Day of the observation, as in 2026-12-27, or null when iNaturalist does not show it. */
  on: string | null;
  /** Finds that the iNaturalist community has not confirmed light up the tree but earn no XP and fill no goals. */
  counts: boolean;
  /** Null when the species has no records there, or the find is not down to a species. The country is the whole of Central Europe. */
  tiers: { country: Tier | null; state: Tier | null };
  typical: boolean;
}

/** Discovering a new branch pays most, so variety beats both rarity and repetition. */
export const XP = { branch: 10, tier: 5, repeat: 1, goal: 20, level: 60, season: 40 } as const;

export interface Outcome {
  /** Taxa that this find unlocked, from kingdom down. */
  opened: number[];
  xp: { branches: number; rarity: number; repeat: number; goals: number; levels: number; seasons: number };
  goals: Goal[];
  /** Levels that it completed. */
  levels: Level[];
  seasons: { season: Season; edition: number }[];
}

export interface Journey {
  unlocked: ReadonlySet<number>;
  species: ReadonlySet<number>;
  xp: number;
  /** How many levels are done. This is also the position of the next one. */
  level: number;
  /** How far each goal is, up to its count. */
  progress: ReadonlyMap<string, number>;
  /** By season id and edition, the taxa that count for it so far. */
  seasons: ReadonlyMap<string, ReadonlyMap<number, ReadonlySet<number>>>;
  outcomes: Outcome[];
}

/** Works out the whole state of a game from its finds. The same finds in the same order always give the same state. */
export function play(
  finds: readonly Find[],
  levels: readonly Level[] = LEVELS,
  yearly: readonly Season[] = SEASONS,
): Journey {
  const unlocked = new Set<number>();
  const species = new Set<number>();
  const reached = new Map<string, Set<number>>();
  const paid = new Set<string>();
  const earned = new Set<number>();
  const seasons = new Map(yearly.map(({ id }) => [id, new Map<number, Set<number>>()]));
  const outcomes: Outcome[] = [];
  let xp = 0;
  let level = 0;

  for (const find of finds) {
    const own = at(find.path, "species");
    const taxa = own === null ? [] : find.path.filter((taxon) => taxon !== null);
    const opened = taxa.filter((taxon) => !unlocked.has(taxon));
    for (const taxon of taxa) unlocked.add(taxon);
    if (own !== null) species.add(own);

    const outcome: Outcome = {
      opened,
      xp: { branches: 0, rarity: 0, repeat: 0, goals: 0, levels: 0, seasons: 0 },
      goals: [],
      levels: [],
      seasons: [],
    };
    outcomes.push(outcome);
    if (!find.counts || own === null) continue;

    // A branch pays with its first confirmed find, even if an unconfirmed one unlocked it before.
    const fresh = taxa.filter((taxon) => !earned.has(taxon));
    for (const taxon of fresh) earned.add(taxon);
    outcome.xp.branches = fresh.length * XP.branch;
    if (fresh.length === 0) outcome.xp.repeat = XP.repeat;
    if (fresh.includes(own)) {
      outcome.xp.rarity = XP.tier * (steps(find.tiers.country) + steps(find.tiers.state));
    }

    for (const { goals } of levels) {
      for (const goal of goals) {
        const taxon = matches(goal, find);
        if (taxon === null) continue;
        if (!reached.has(goal.id)) reached.set(goal.id, new Set());
        reached.get(goal.id)!.add(taxon);
      }
    }
    // Goals pay as soon as their level is open, and also after it is done.
    for (let i = 0; i <= level && i < levels.length; i++) {
      const { goals } = levels[i]!;
      const done = goals.filter((goal) => (reached.get(goal.id)?.size ?? 0) >= goal.count);
      for (const goal of done) {
        if (paid.has(goal.id)) continue;
        paid.add(goal.id);
        outcome.goals.push(goal);
        outcome.xp.goals += XP.goal;
      }
      if (i < level || done.length < needed(levels[i]!)) continue;
      level++;
      outcome.levels.push(levels[i]!);
      outcome.xp.levels += XP.level;
    }
    for (const season of yearly) {
      const edition = find.on === null ? null : editionOf(season, find.on);
      const taxon = matches(season, find);
      if (edition === null || taxon === null) continue;
      const editions = seasons.get(season.id)!;
      const taken = editions.get(edition) ?? new Set();
      editions.set(edition, taken);
      if (taken.has(taxon)) continue;
      taken.add(taxon);
      if (taken.size !== season.count) continue;
      outcome.seasons.push({ season, edition });
      outcome.xp.seasons += XP.season;
    }
    xp += total(outcome);
  }

  const progress = new Map(
    levels.flatMap(({ goals }) => goals).map((goal) => [goal.id, Math.min(goal.count, reached.get(goal.id)?.size ?? 0)]),
  );
  return { unlocked, species, xp, level, progress, seasons, outcomes };
}

export function total({ xp }: Outcome): number {
  return xp.branches + xp.rarity + xp.repeat + xp.goals + xp.levels + xp.seasons;
}

/** How many goals of a level have to be done. */
export function needed({ goals }: Level): number {
  return Math.min(ENOUGH, goals.length);
}

/** How far a level is, from 0 to 1. Its best goals count, because the others are not needed. */
export function levelShare(level: Level, progress: ReadonlyMap<string, number>): number {
  const shares = level.goals.map(({ id, count }) => (progress.get(id) ?? 0) / count).sort((a, b) => b - a);
  return shares.slice(0, needed(level)).reduce((sum, share) => sum + share, 0) / needed(level);
}

/** The taxon that a find adds to a goal, or null if it does not count for it. */
export function matches(goal: Goal, find: Pick<Find, "path" | "tiers" | "typical">): number | null {
  const inside = goal.within.some((taxon) => taxon === 0 || find.path.includes(taxon));
  if (!inside || goal.except?.some((taxon) => find.path.includes(taxon))) return null;
  if (goal.typical && !find.typical) return null;
  if (goal.uncommon && !(steps(find.tiers.state) > 0)) return null;
  return at(find.path, goal.rank);
}

function steps(tier: Tier | null): number {
  return tier === null ? 0 : TIERS.indexOf(tier);
}

/** The lowest rank that a find was identified to. */
export function depth(path: Path): number {
  let lowest = -1;
  RANKS.forEach((_, rank) => {
    if (path[rank] != null) lowest = rank;
  });
  return lowest;
}
