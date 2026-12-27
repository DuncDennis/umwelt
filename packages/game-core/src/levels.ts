export interface Level {
  /** German in every language. */
  title: string;
  /** XP at which the level starts. */
  from: number;
}

/** Playing only the story, without free finds, gives about one level per chapter. */
export const LEVELS: readonly Level[] = [
  { title: "Wiesenkrümel", from: 0 },
  { title: "Halmhüpfer", from: 250 },
  { title: "Moosnase", from: 600 },
  { title: "Käferkumpel", from: 1000 },
  { title: "Heckenohr", from: 1400 },
  { title: "Falterherz", from: 1750 },
  { title: "Tümpelauge", from: 2100 },
  { title: "Waldwesen", from: 2800 },
  { title: "Artenorakel", from: 3100 },
  { title: "Weltenauge", from: 4500 },
];

export function levelAt(xp: number): number {
  let level = 0;
  while (level + 1 < LEVELS.length && xp >= LEVELS[level + 1]!.from) level++;
  return level;
}
