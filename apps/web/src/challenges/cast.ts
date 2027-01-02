import { ROOT, type AreaView, type Country } from "../data/country";
import { LAYERS, type Tag, type Tags } from "../tags/tags";
import { pictureOf, speciesOf, type Goal } from "./challenges";

/** Only so many species of a goal can come into the collage, those recorded most. Few players know the others, and their photos are worse. */
const KNOWN = 400;
/** A species this many places further down in that order is as good as a closer relative of one that is there already. */
const PATIENCE = 30;

/**
 * Of species in the order of their records, the first ones, but in turns from different groups. Otherwise a goal such as
 * "species of towns" would show nothing but birds. The narrower a group that two of them share, the more that counts.
 */
function mixed(country: Country, species: readonly number[], most: number): number[] {
  const { parent } = country.file.taxa;
  const left = species.slice(0, KNOWN).map((one, place) => {
    const groups: number[] = [];
    for (let at = parent[one]!; at !== ROOT; at = parent[at]!) groups.unshift(at);
    return { one, place, groups };
  });
  const used = new Map<number, number>();
  const chosen: number[] = [];
  while (chosen.length < most && left.length > 0) {
    const costs = left.map(({ groups, place }) => groups.reduce((sum, group, depth) => sum + (used.get(group) ?? 0) * (depth + 1), place / PATIENCE));
    const [{ one, groups }] = left.splice(costs.indexOf(Math.min(...costs)), 1) as [(typeof left)[number]];
    for (const group of groups) used.set(group, (used.get(group) ?? 0) + 1);
    chosen.push(one);
  }
  return chosen;
}

/**
 * The species in the collage of a challenge, up to `most`: first one for each goal, which is the one on its picture if
 * the file names it, then another one for each. `views` are those of the regions where it holds, and `whole` is that of Central Europe.
 */
export function castOf(country: Country, tags: Tags, goals: readonly Goal[], whole: AreaView, views: readonly AreaView[], most: number): number[] {
  // Goals can have species in common, so each list is longer than its share.
  const each = Math.ceil(most / goals.length) + goals.length;
  const lists = goals.flatMap((goal): number[][] => {
    const all = speciesOf(country, tags, goal, views);
    const there = all.filter((one) => views.some((view) => view.records[one]! > 0));
    const some = there.length > 0 ? there : all;
    if (goal.each) return LAYERS[goal.each].map((tag) => mixed(country, some.filter((one) => tags.of(one).includes(tag as Tag)), each));
    const named = goal.picture === undefined ? null : pictureOf(country, whole, goal);
    const rest = mixed(country, some, each);
    return [named === null ? rest : [named, ...rest]];
  });
  const cast = new Set<number>();
  for (let before = -1; cast.size < most && cast.size > before;) {
    before = cast.size;
    for (const list of lists) {
      const next = list.find((one) => !cast.has(one));
      if (next !== undefined && cast.size < most) cast.add(next);
    }
  }
  return [...cast];
}
