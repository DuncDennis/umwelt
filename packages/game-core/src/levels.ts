export interface Level {
  /** German on purpose, like the first one. The app shows the gloss next to it. */
  title: string;
  gloss: string;
  /** XP at which the level starts. */
  from: number;
  /** How many rings of facets the player's eye has, so how finely they see a species. */
  rings: number;
}

/** Playing only the story, without free finds, gives about one level per chapter. */
export const LEVELS: readonly Level[] = [
  { title: "Wiesenkrümel", gloss: "meadow crumb", from: 0, rings: 7 },
  { title: "Halmhüpfer", gloss: "stalk hopper", from: 250, rings: 9 },
  { title: "Moosnase", gloss: "moss nose", from: 600, rings: 11 },
  { title: "Käferkumpel", gloss: "beetle buddy", from: 1000, rings: 13 },
  { title: "Heckenohr", gloss: "hedge ear", from: 1400, rings: 15 },
  { title: "Falterherz", gloss: "butterfly heart", from: 1750, rings: 17 },
  { title: "Tümpelauge", gloss: "pond eye", from: 2100, rings: 19 },
  { title: "Waldwesen", gloss: "forest being", from: 2800, rings: 22 },
  { title: "Artenorakel", gloss: "species oracle", from: 3100, rings: 25 },
  { title: "Weltenauge", gloss: "world eye", from: 4500, rings: 28 },
];

export function levelAt(xp: number): number {
  let level = 0;
  while (level + 1 < LEVELS.length && xp >= LEVELS[level + 1]!.from) level++;
  return level;
}

/** Facets in a six-sided eye with this many rings around the middle one. */
export function facets(rings: number): number {
  return 1 + 3 * rings * (rings + 1);
}
