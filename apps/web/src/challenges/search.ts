import { isSpecies, type AreaView, type Country } from "../data/country";
import { TAGS, type Tag, type Tags } from "../tags/tags";
import type { Goal } from "./challenges";

/** Fewer letters than this would fit nearly everything. */
export const LEAST = 2;

/** "Spitz-Ahorn" and "Spitzahorn" are the same tree. */
export const plain = (text: string) => text.toLowerCase().replace(/[^\p{L}]/gu, "");
/** Whether a word of a name begins like that, as "owls" in "Typical Owls". */
const hasWord = (name: string, wanted: string) => {
  const words = name.split(/[^\p{L}]+/u);
  return words.some((_, i) => plain(words.slice(i).join("")).startsWith(wanted));
};

export interface Hits {
  /** Whole tags, and then whole groups. */
  groups: Goal[];
  /** Positions of single species: first those with the name, and then all others that belong to a group or have a tag with it. */
  species: number[];
}

/** Everything on the map that a player can ask for under a name, in English, German or Latin. Nothing is left out because it was not found yet. */
export function searchGoals(country: Country, tags: Tags, whole: AreaView, tagNames: Record<Tag, string>, query: string): Hits {
  const wanted = plain(query);
  if (wanted.length < LEAST) return { groups: [], species: [] };
  const { id, en, de, name, rank, parent } = country.file.taxa;
  const ownTags = TAGS.filter((tag) => plain(tagNames[tag]).includes(wanted));
  const tagged = new Set(ownTags.flatMap((tag) => tags.having(tag)));
  const named: { taxon: number; starts: boolean }[] = [];
  const others: number[] = [];
  /** The groups with the name, and all that is in them. Each group stands before what belongs to it. */
  const inside = new Set<number>();
  for (let taxon = 0; taxon < country.size; taxon++) {
    if (!whole.records[taxon]) continue;
    const names = [en[taxon]!, de[taxon]!, name[taxon]!];
    const fitting = names.map(plain).filter((one) => one.includes(wanted));
    const belongs = inside.has(parent[taxon]!);
    if (fitting.length > 0) named.push({ taxon, starts: fitting.some((one) => one.startsWith(wanted)) });
    else if (isSpecies(country, taxon) && (belongs || tagged.has(taxon))) others.push(taxon);
    if (belongs || names.some((one) => hasWord(one, wanted))) inside.add(taxon);
  }
  const byRecords = (a: number, b: number) => whole.records[b]! - whole.records[a]!;
  named.sort((a, b) => Number(b.starts) - Number(a.starts) || rank[a.taxon]! - rank[b.taxon]! || byRecords(a.taxon, b.taxon));
  const taxa = named.map(({ taxon }) => taxon);
  return {
    groups: [...ownTags.map((tag): Goal => ({ tags: [tag] })), ...taxa.filter((one) => !isSpecies(country, one)).map((one): Goal => ({ taxa: [id[one]!] }))],
    species: [...taxa.filter((one) => isSpecies(country, one)), ...others.sort(byRecords)],
  };
}

/** What a goal asks for, without its name, its hint and its time range. So a species is the same goal before and after it gets one. */
export const keyOf = ({ taxa, not, tags, each }: Goal): string => JSON.stringify([taxa, not, tags, each]);

/** The group or species that a goal is about, or null if it is about several or about tags. */
export const taxonOf = (country: Country, { taxa = [], not, tags, each }: Goal): number | null =>
  (taxa.length === 1 && !not && !tags && !each ? country.positionOf.get(taxa[0]!) ?? null : null);
