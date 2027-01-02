import { commonName, type Country, type Language } from "../data/country";
import type { Tag } from "../tags/tags";
import { sameLogin } from "../game/accounts";
import type { Texts } from "../text";
import { needsOf, say, type Challenge, type Goal } from "./challenges";
import type { ChallengeFile } from "./format";
import type { Site } from "./land";

/** The name of a goal: its own, or else that of its tags and groups. */
export function nameOfGoal(country: Country, language: Language, t: Texts, goal: Goal): string {
  if (goal.name) return say(goal.name, language);
  const tags = (goal.tags ?? []).map((tag) => t.tags.names[tag as Tag]);
  const taxa = (goal.taxa ?? []).flatMap((id) => country.positionOf.get(id) ?? []).map((taxon) => commonName(country, taxon, language));
  if (tags.length + taxa.length === 0) return goal.each ? t.tags.layers[goal.each].title : t.challenges.unknownGoal;
  return [...new Set([...taxa, ...tags])].join(" · ");
}

/** Whether the player made this private challenge. */
export const isOwn = ({ by, secret }: Challenge, login: string): boolean => secret && by !== undefined && login !== "" && sameLogin(by, login);

/** What a level asks for. */
export const needsText = (t: Texts, challenge: Pick<ChallengeFile, "goals" | "levels">, level: number): string =>
  t.challenges.needs(needsOf(challenge, level), challenge.goals.length);

/** The name of a country or a state. */
export function nameOfArea(country: Country, language: Language, id: string): string {
  const area = [country.file.country, ...country.areas].find((area) => area.id === id);
  return area ? (language === "de" ? area.local : area.name) : id;
}
/** Where a local challenge holds, in words. */
export const placeText = (country: Country, language: Language, { where }: Site): string => where.map((id) => nameOfArea(country, language, id)).join(", ");
