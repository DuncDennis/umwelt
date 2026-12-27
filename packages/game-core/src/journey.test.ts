import { describe, expect, it } from "vitest";
import { XP, matches, play, total, type Find } from "./journey";
import { LEVELS, levelAt } from "./levels";
import type { Path } from "./ranks";
import { SEASONS, editionOf, lastDay, type Season } from "./seasons";
import { STORY, type Chapter } from "./story";
import { affinity, isTypical } from "./typical";

const OAK: Path = [1, 2, 3, 4, 5, 6, 7];
const OTHER_OAK: Path = [1, 2, 3, 4, 5, 6, 8];
const BIRD: Path = [20, 21, 22, 23, 24, 25, 26];

const find = (path: Path, more: Partial<Find> = {}): Find => ({
  path, toSpecies: true, on: "2026-06-15", counts: true, tiers: { country: "common", state: "common" }, typical: false, ...more,
});

const story: Chapter[] = [
  { id: "a", goals: [{ id: "oak", within: [6], rank: "species", count: 2 }] },
  { id: "b", goals: [{ id: "bird", within: [20], rank: "species", count: 1 }] },
];

describe("play", () => {
  it("unlocks every parent of a find", () => {
    const { unlocked, species } = play([find(OAK)], story);
    expect([...unlocked]).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect([...species]).toEqual([7]);
  });

  it("pays for new branches, so relatives earn less than strangers", () => {
    const { outcomes } = play([find(OAK), find(OTHER_OAK), find(BIRD), find(OAK)], []);
    expect(outcomes.map((outcome) => outcome.opened.length)).toEqual([7, 1, 7, 0]);
    expect(outcomes.map(total)).toEqual([70, 10, 70, XP.repeat]);
  });

  it("changes nothing with a find that has no species", () => {
    const genera: Chapter[] = [{ id: "a", goals: [{ id: "genus", within: [1], rank: "genus", count: 1 }] }];
    const coarse = find([1, 2, 3, 4, 5, 6, null], { toSpecies: false });
    const { unlocked, xp, progress, outcomes } = play([coarse], genera);
    expect([unlocked.size, xp, progress.get("genus"), total(outcomes[0]!)]).toEqual([0, 0, 0, 0]);
    expect(play([coarse, find(OAK)], []).outcomes[1]!.opened).toEqual(OAK);
  });

  it("unlocks the known groups of a species that has no place in the tree, and skips ranks that do not exist", () => {
    const { unlocked, species } = play([find([1, null, 3, 4, 5, null, null])], story);
    expect([...unlocked]).toEqual([1, 3, 4, 5]);
    expect(species.size).toBe(0);
  });

  it("adds a small bonus for rarity in the country and in the state, once", () => {
    const rare = find(OAK, { tiers: { country: "rare", state: "legendary" } });
    expect(play([rare, rare], []).outcomes.map(({ xp }) => xp.rarity)).toEqual([30, 0]);
  });

  it("lets unconfirmed finds light the tree without XP or goals", () => {
    const waiting = play([find(OAK, { counts: false }), find(OTHER_OAK, { counts: false })], story);
    expect(waiting.unlocked.size).toBe(8);
    expect(waiting.xp).toBe(0);
    expect(waiting.progress.get("oak")).toBe(0);
    const confirmed = play([find(OAK, { counts: false }), find(OAK)], []);
    expect(confirmed.outcomes[1]!.opened).toEqual([]);
    expect(confirmed.xp).toBe(70);
  });

  it("keeps finds for later chapters and pays them when their chapter opens", () => {
    const { outcomes, chapter } = play([find(BIRD), find(OAK), find(OTHER_OAK)], story);
    expect(outcomes[0]!.goals).toEqual([]);
    expect(outcomes[2]!.chapters.map(({ id }) => id)).toEqual(["a", "b"]);
    expect(outcomes[2]!.xp.goals).toBe(2 * XP.goal);
    expect(chapter).toBe(2);
  });
});

describe("seasons", () => {
  const winter: Season = { id: "winter", from: "12-01", to: "02-29", within: [1], rank: "species", count: 2 };
  const spring: Season = { ...winter, id: "spring", from: "03-01", to: "05-31" };

  it("belong to the year in which they begin", () => {
    expect(["2026-11-30", "2026-12-01", "2027-02-28", "2028-02-29", "2027-03-01"].map((day) => editionOf(winter, day)))
      .toEqual([null, 2026, 2026, 2027, null]);
    expect(["2026-02-28", "2026-03-01", "2026-05-31", "2026-06-01"].map((day) => editionOf(spring, day)))
      .toEqual([null, 2026, 2026, null]);
    expect([lastDay(winter, 2026), lastDay(winter, 2027), lastDay(spring, 2026)]).toEqual(["2027-02-28", "2028-02-29", "2026-05-31"]);
  });

  it("leave one challenge open on every day of the year", () => {
    for (let day = Date.UTC(2028, 0, 1); day < Date.UTC(2029, 0, 1); day += 864e5) {
      const date = new Date(day).toISOString().slice(0, 10);
      expect(SEASONS.filter((season) => editionOf(season, date) !== null), date).toHaveLength(1);
    }
  });

  it("pay once a year, for finds of the same edition", () => {
    const on = (path: Path, day: string | null, counts = true) => find(path, { on: day, counts });
    const { outcomes, seasons } = play([
      on(OAK, "2026-12-24"), on(OTHER_OAK, "2027-06-01"), on(OTHER_OAK, null), on(OTHER_OAK, "2027-01-02", false),
      on(OTHER_OAK, "2027-01-02"), on(OTHER_OAK, "2027-01-03"), on(OAK, "2027-12-24"), on(OTHER_OAK, "2027-12-24"),
    ], [], [winter]);
    expect(outcomes.map(({ xp }) => xp.seasons)).toEqual([0, 0, 0, 0, XP.season, 0, 0, XP.season]);
    expect(outcomes[4]!.seasons).toEqual([{ season: winter, edition: 2026 }]);
    expect([...seasons.get("winter")!].map(([edition, taxa]) => [edition, taxa.size])).toEqual([[2026, 2], [2027, 2]]);
  });
});

describe("matches", () => {
  const goal = { id: "", within: [0], rank: "genus", count: 1 } as const;
  it("counts taxa of the wanted rank", () => {
    expect(matches(goal, find(OAK))).toBe(6);
    expect(matches(goal, find([1, 2, 3, null, null, null, null]))).toBeNull();
  });
  it("respects exceptions, rarity and local species", () => {
    expect(matches({ ...goal, except: [4] }, find(OAK))).toBeNull();
    expect(matches({ ...goal, uncommon: true }, find(OAK))).toBeNull();
    expect(matches({ ...goal, uncommon: true }, find(OAK, { tiers: { country: "common", state: "uncommon" } }))).toBe(6);
    expect(matches({ ...goal, uncommon: true }, find(OAK, { tiers: { country: "rare", state: null } }))).toBeNull();
    expect(matches({ ...goal, typical: true }, find(OAK, { typical: true }))).toBe(6);
  });
});

describe("levels", () => {
  it("start at zero and rise", () => {
    expect(levelAt(0)).toBe(0);
    expect(levelAt(LEVELS[1]!.from - 1)).toBe(0);
    expect(levelAt(LEVELS[1]!.from)).toBe(1);
    expect(levelAt(1e9)).toBe(LEVELS.length - 1);
    LEVELS.slice(1).forEach((level, i) => {
      expect(level.from).toBeGreaterThan(LEVELS[i]!.from);
    });
  });
});

describe("typical species", () => {
  it("are reported at least twice as often in the state", () => {
    expect(affinity(1000, 250)).toBe(4);
    expect(isTypical(1000, 500, 20)).toBe(true);
    expect(isTypical(1000, 501, 20)).toBe(false);
    expect(isTypical(1000, 100, 19)).toBe(false);
  });
});

it("gives every goal its own id", () => {
  const ids = [...STORY.flatMap(({ goals }) => goals), ...SEASONS].map(({ id }) => id);
  expect(new Set(ids).size).toBe(ids.length);
});
