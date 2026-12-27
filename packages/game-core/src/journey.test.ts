import { describe, expect, it } from "vitest";
import { XP, matches, play, total, type Find } from "./journey";
import { LEVELS, facets, levelAt } from "./levels";
import type { Path } from "./ranks";
import { STORY, type Chapter } from "./story";
import { affinity, isTypical } from "./typical";

const OAK: Path = [1, 2, 3, 4, 5, 6, 7];
const OTHER_OAK: Path = [1, 2, 3, 4, 5, 6, 8];
const BIRD: Path = [20, 21, 22, 23, 24, 25, 26];

const find = (path: Path, more: Partial<Find> = {}): Find => ({
  path, counts: true, tiers: { country: "common", state: "common" }, typical: false, ...more,
});

const story: Chapter[] = [
  { id: "a", title: "", intro: "", goals: [{ id: "oak", title: "", hint: "", within: [6], rank: "species", count: 2 }] },
  { id: "b", title: "", intro: "", goals: [{ id: "bird", title: "", hint: "", within: [20], rank: "species", count: 1 }] },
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

  it("unlocks only down to the rank that was identified, and skips ranks that do not exist", () => {
    const { unlocked, species } = play([find([1, null, 3, 4, 5, null, null])], story);
    expect([...unlocked]).toEqual([1, 3, 4, 5]);
    expect(species.size).toBe(0);
  });

  it("adds a small bonus for rarity in the country and in the state, once", () => {
    const rare = find(OAK, { tiers: { country: "rare", state: "legendary" } });
    expect(play([rare, rare], []).outcomes.map(({ xp }) => xp.rarity)).toEqual([30, 0]);
  });

  it("lets earlier records light the tree without XP or goals", () => {
    const before = play([find(OAK, { counts: false }), find(OTHER_OAK, { counts: false })], story);
    expect(before.unlocked.size).toBe(8);
    expect(before.xp).toBe(0);
    expect(before.progress.get("oak")).toBe(0);
    const after = play([find(OAK, { counts: false }), find(OAK)], []);
    expect(after.outcomes[1]!.opened).toEqual([]);
    expect(after.xp).toBe(70);
  });

  it("keeps finds for later chapters and pays them when their chapter opens", () => {
    const { outcomes, chapter } = play([find(BIRD), find(OAK), find(OTHER_OAK)], story);
    expect(outcomes[0]!.goals).toEqual([]);
    expect(outcomes[2]!.chapters.map(({ id }) => id)).toEqual(["a", "b"]);
    expect(outcomes[2]!.xp.goals).toBe(2 * XP.goal);
    expect(chapter).toBe(2);
  });
});

describe("matches", () => {
  const goal = { id: "", title: "", hint: "", within: [0], rank: "genus", count: 1 } as const;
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
      expect(level.rings).toBeGreaterThan(LEVELS[i]!.rings);
    });
  });
  it("count facets in rings", () => {
    expect([0, 1, 2].map(facets)).toEqual([1, 7, 19]);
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

it("gives every story goal its own id", () => {
  const ids = STORY.flatMap(({ goals }) => goals.map(({ id }) => id));
  expect(new Set(ids).size).toBe(ids.length);
});
