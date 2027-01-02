import { ROOT, type AreaView, type Country } from "../data/country";
import type { Tags } from "../tags/tags";
import { LAYERS, type Tag } from "../tags/tags";
import { pictureOf, speciesOf, type Goal } from "./challenges";

/**
 * Puts the species that are recorded most first, but takes turns between the groups of life. Otherwise, a goal such as
 * "species of the town" would show nothing but birds.
 */
function mixed(country: Country, species: readonly number[], most: number): number[] {
  const { parent } = country.file.taxa;
  const groups = (one: number) => {
    const line: number[] = [];
    for (let at = parent[one]!; at !== ROOT; at = parent[at]!) line.unshift(at);
    return line;
  };
  // Rare ones have no good photo more often, and few players know them.
  const left = species.slice(0, 400).map((one) => ({ one, line: groups(one) }));
  const used = new Map<number, number>();
  const chosen: number[] = [];
  while (chosen.length < most && left.length > 0) {
    let [best, least] = [0, Infinity];
    left.forEach(({ line }, i) => {
      // The wider the group that two share, the less it matters.
      const cost = line.reduce((sum, group, depth) => sum + (used.get(group) ?? 0) * (depth + 1), 0) + i * 0.02;
      if (cost < least) [best, least] = [i, cost];
    });
    const [{ one, line }] = left.splice(best, 1) as [(typeof left)[number]];
    for (const group of line) used.set(group, (used.get(group) ?? 0) + 1);
    chosen.push(one);
  }
  return chosen;
}

/** The species for the collage of a challenge: the one on the picture of each goal first, then more of each in turn, up to `most`. */
export function castOf(country: Country, tags: Tags, goals: readonly Goal[], whole: AreaView, views: readonly AreaView[], most: number): number[] {
  const each = Math.ceil(most / goals.length) + 4;
  const lists = goals.flatMap((goal): number[][] => {
    const all = speciesOf(country, tags, goal, views);
    if (goal.each) return LAYERS[goal.each].map((tag) => mixed(country, all.filter((one) => tags.of(one).includes(tag as Tag)), each));
    const first = pictureOf(country, whole, goal);
    const rest = mixed(country, all, each);
    return [first === null || (goal.picture === undefined && all.length > 1) ? rest : [first, ...rest.filter((one) => one !== first)]];
  });
  const cast = new Set<number>();
  for (let turn = 0; turn < most && cast.size < most; turn++) {
    const before = cast.size;
    for (const list of lists) {
      const next = list.find((one) => !cast.has(one));
      if (next !== undefined && cast.size < most) cast.add(next);
    }
    if (cast.size === before) break;
  }
  return [...cast];
}
