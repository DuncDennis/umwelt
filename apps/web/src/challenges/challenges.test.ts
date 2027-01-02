import { describe, expect, it } from "vitest";
import raw from "../../public/data/CE.json?raw";
import rawTags from "../../public/data/CE-tags.json?raw";
import { indexCountry, isSpecies, viewArea, type CountryFile } from "../data/country";
import { indexTags, type TagFile } from "../tags/tags";
import { DRAWINGS, iconOf } from "./Badge";
import { bestOf, confirmedFinds, isHere, isLocal, needsOf, pictureOf, progressOf, readWaiting, siteOf, speciesFor, speciesOf, suggestedSpecies, waitingFind, type Challenge, type Found, type Goal, type Named, type Spot, type WaitingFind } from "./challenges";
import { readFile, type ChallengeFile } from "./format";
import { isInside, project } from "./land";
import { knownPlace, roughly, searchPlaces } from "./places";
import { INCLUDED, readList } from "./shelf";

const country = indexCountry(JSON.parse(raw) as CountryFile);
const tags = indexTags(country, JSON.parse(rawTags) as TagFile);
const whole = viewArea(country, country.file.country.id);
const challenges = readList(INCLUDED);
const forest = challenges.find(({ id }) => id === "vienna-forest")!;
const KAHLENBERG: Spot = [48.2745, 16.3344];
const CATHEDRAL: Spot = [48.2085, 16.373];
const GOALS = { beech: 0, oak: 2, mistletoe: 4, ivy: 5, gall: 7, woodpecker: 10 };

const at = (id: number) => country.positionOf.get(id)!;
const found = (id: number, taxon: number, confirmed = false, spot: Spot | null = KAHLENBERG, area = "AT-9"): Found => ({ id, species: at(taxon), taxon: null, on: null, spot, area, photo: null, confirmed });
const challenge = (more: Partial<ChallengeFile>): Challenge => ({ ...readFile({ format: 1, title: "Test", icon: "tree", levels: [{}], goals: [{ taxa: [47851] }], ...more }), id: "test", secret: true });
const reach = (challenge: Challenge, finds: readonly Found[]) => progressOf(country, tags, challenge, finds);
const having = (tag: Parameters<typeof tags.having>[0], count: number, confirmed = true) => tags.having(tag).slice(0, count).map((species, i): Found => ({ ...found(i + 1, 54227, confirmed, null), species }));

const named = (id: number, ancestor_ids: number[] = [], rank_level = 10): Named => ({ id, name: `Taxon ${id}`, rank_level, ancestor_ids });
const waiting = (id: number, taxon: Named | null, suggestions: [string, Named, boolean?][] = []): WaitingFind => ({
  id, location: KAHLENBERG.join(","), place_ids: [], observed_on: "2026-12-31", photos: [], taxon, user: { login: "me" },
  identifications: suggestions.map(([login, taxon, current = true]) => ({ current, user: { login }, taxon })),
});
const OAKS = named(47851, [], 20);
const [TURKEY, SESSILE] = [named(135408, [47851]), named(200942, [47851])];
const answer = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

it("the public challenges that come with the game can all be read", () => {
  expect(challenges.map(({ id }) => id)).toEqual(Object.keys(INCLUDED));
  expect(challenges.length).toBeGreaterThan(9);
});

describe.each(challenges)("the challenge $id", (one) => {
  it("can be done, and has a drawing, two languages and a picture or a tag for every goal", () => {
    expect(DRAWINGS).toContain(one.icon);
    expect(Object.keys(one.title).sort()).toEqual(["de", "en"]);
    for (const goal of one.goals) {
      expect(speciesFor(country, tags, goal).size).toBeGreaterThanOrEqual(needsOf(one, one.levels.length - 1).species);
      const picture = pictureOf(country, whole, goal);
      if (goal.picture !== undefined) expect(picture).toBe(at(goal.picture));
      if (picture === null) expect(goal.tags ?? goal.each).toBeTruthy();
      else expect(isSpecies(country, picture) && speciesFor(country, tags, goal).has(picture)).toBe(true);
    }
    for (const name of one.names ?? []) expect(knownPlace(name.toUpperCase(), challenges)?.challenge).toBe(one.id);
  });
  it("is finished by whoever has found everything, and not begun by whoever has found nothing", () => {
    const spot: Spot = isLocal(one) ? KAHLENBERG : CATHEDRAL;
    const all = one.goals.flatMap((goal) => [...speciesFor(country, tags, goal)]).map((species, i): Found => ({ ...found(i + 1, 54227, true, spot), species }));
    expect(reach(one, all)).toMatchObject({ level: one.levels.length, levels: one.levels.length, confirmed: 1, found: 1 });
    expect(reach(one, [])).toMatchObject({ level: 0, levelFound: 0, confirmed: 0, found: 0 });
  });
});

describe("the species of a goal", () => {
  const views = siteOf(forest).where.map((id) => viewArea(country, id));
  const names = (goal: number) => speciesOf(country, tags, forest.goals[goal]!, views).map((taxon) => country.file.taxa.name[taxon]);
  it("are those of its groups", () => {
    expect(names(GOALS.beech)).toEqual(["Fagus sylvatica"]);
    expect(names(GOALS.mistletoe).sort()).toEqual(["Loranthus europaeus", "Viscum album"]);
    expect(names(GOALS.oak)).toHaveLength(6);
    expect(names(GOALS.ivy)).toContain("Hedera helix");
  });
  it("leave out gall wasps of other plants", () => {
    expect(names(GOALS.gall)).toContain("Cynips quercusfolii");
    for (const other of ["Dryocosmus kuriphilus", "Diastrophus rubi", "Liposthenes glechomae"]) expect(names(GOALS.gall)).not.toContain(other);
  });
  it("start with the ones recorded most around the place", () => {
    const records = (name: string) => views.reduce((sum, view) => sum + view.records[country.file.taxa.name.indexOf(name)]!, 0);
    const counts = names(GOALS.woodpecker).map((name) => records(name!));
    expect(counts).toEqual([...counts].sort((a, b) => b - a));
    expect(counts[0]).toBeGreaterThan(0);
  });
  it("have all of its tags, and are in its groups as well", () => {
    const birds = country.file.taxa.id[country.file.taxa.name.indexOf("Aves")]!;
    const some = (goal: Goal) => speciesFor(country, tags, goal);
    const both = some({ taxa: [birds], tags: ["forest", "migratory"] });
    expect(both.size).toBeGreaterThan(0);
    for (const species of both) expect(some({ taxa: [birds] }).has(species) && tags.of(species).includes("forest") && tags.of(species).includes("migratory")).toBe(true);
  });
});

describe("a goal with a time range", () => {
  const MAY: Goal = { taxa: [54227], from: "2027-05-01", to: "2027-05-31" };
  const on = (id: number, day: string | null, confirmed = true): Found => ({ ...found(id, 54227, confirmed), on: day });
  const counted = (goal: Goal, finds: Found[]) => reach(challenge({ goals: [goal] }), finds).goals[0]!.finds.map(({ on }) => on);
  const days = ["2026-05-15", "2027-04-30", "2027-05-01", "2027-05-31", "2027-06-01"].map((day, i) => on(9 - i, day));
  it("counts finds from its first to its last day", () => expect(counted(MAY, days)).toEqual(["2027-05-01", "2027-05-31"]));
  it("can be open at one end", () => {
    expect(counted({ taxa: [54227], from: "2027-05-31" }, days)).toEqual(["2027-05-31", "2027-06-01"]);
    expect(counted({ taxa: [54227], to: "2027-04-30" }, days)).toEqual(["2026-05-15", "2027-04-30"]);
  });
  it("leaves out finds without a day, which count at any other time", () => {
    expect(counted(MAY, [on(1, null)])).toEqual([]);
    expect(counted({ taxa: [54227] }, [on(1, null)])).toEqual([null]);
  });
  it("is met by a find from its time, whatever else the player has of the species", () => {
    expect(reach(challenge({ goals: [MAY] }), [on(3, "2027-06-02"), on(1, "2026-01-01")])).toMatchObject({ level: 0, levelFound: 0, found: 0 });
    expect(reach(challenge({ goals: [MAY] }), days)).toMatchObject({ level: 1 });
    // A confirmed find from another time does not confirm the one that counts.
    expect(reach(challenge({ goals: [MAY] }), [on(2, "2027-05-02", false), on(1, "2027-04-02")])).toMatchObject({ level: 0, levelFound: 1 });
  });
  it("holds for species that are not on the map, and for tags", () => {
    const rare = (day: string): Found => ({ ...on(1, day), species: null, taxon: { id: 1, name: "Quercus rara", groups: [47851] } });
    expect(counted({ ...MAY, taxa: [47851] }, [rare("2027-05-02")])).toHaveLength(1);
    expect(counted({ ...MAY, taxa: [47851] }, [rare("2027-06-02")])).toHaveLength(0);
    const [owl] = having("nocturnal", 1);
    expect(counted({ tags: ["nocturnal"], from: "2027-05-01" }, [{ ...owl!, on: "2027-04-30" }])).toHaveLength(0);
  });
  it("only changes its own goal", () => {
    const both = reach(challenge({ goals: [MAY, { taxa: [54227] }] }), [on(1, "2026-05-15")]);
    expect(both.goals.map(({ found }) => found)).toEqual([0, 1]);
  });
});

describe("where finds count", () => {
  it("is inside the border of a place", () => {
    const inside = (spot: Spot) => isInside(siteOf(forest).border!, project(spot).x, project(spot).y);
    expect([KAHLENBERG, [48.168, 16.215], [48.088, 15.913], CATHEDRAL].map((spot) => inside(spot as Spot))).toEqual([true, true, true, false]);
    expect(isHere(forest, { spot: null, area: "AT-9" })).toBe(false);
  });
  it("is around a spot", () => {
    const around = challenge({ circle: [...CATHEDRAL, 5] });
    expect(isHere(around, { spot: CATHEDRAL, area: null })).toBe(true);
    expect(isHere(around, { spot: KAHLENBERG, area: null })).toBe(false);
  });
  it("is a country with all of its states, or a state alone", () => {
    const where = (regions: string[], area: string | null) => isHere(challenge({ regions }), { spot: null, area });
    expect([where(["AT"], "AT-9"), where(["AT"], "AT"), where(["AT-9"], "AT"), where(["AT-3", "AT-9"], "AT-9"), where(["AT"], null), where(["AT"], "DE-BY")]).toEqual([true, true, false, true, false, false]);
  });
  it("is everywhere without any of these", () => expect(isHere(challenge({}), { spot: null, area: null })).toBe(true));
  it("comes from a name that the challenge knows", () => {
    const place = knownPlace(" Wienerwald ", challenges)!;
    expect(place.challenge).toBe("vienna-forest");
    expect(isHere(forest, { spot: place.spot, area: null })).toBe(true);
    expect(knownPlace("Munich", challenges)).toBeNull();
  });
  it("is kept only roughly", () => expect(roughly([48.27451, 16.33449])).toEqual([48.27, 16.33]));
  it("comes from iNaturalist, without the places that have no location", async () => {
    const asked: string[] = [];
    const hits = await searchPlaces(" Graz ", async (url) => {
      asked.push(url);
      return answer({ results: [{ display_name: "Graz, ST, AT", location: "47.07,15.44" }, { display_name: "Nowhere", location: null }] });
    });
    expect(asked[0]).toMatch(/q=Graz$/);
    expect(hits).toEqual([{ name: "Graz, ST, AT", spot: [47.07, 15.44] }]);
    await expect(searchPlaces("Graz", async () => answer({}, 500))).rejects.toThrow("500");
  });
});

describe("the progress", () => {
  it("counts a species for its group, and only once", () => {
    const { goals, found: share } = reach(forest, [found(1, 56133), found(3, 200942), found(4, 200942), found(2, 54227)]);
    expect(goals[GOALS.oak]).toMatchObject({ found: 2, confirmed: 0 });
    expect(goals[GOALS.beech]).toMatchObject({ found: 1, confirmed: 0 });
    expect(share).toBeCloseTo(2 / 8);
  });
  it("leaves out finds from elsewhere or without a place", () => {
    expect(reach(forest, [found(1, 54227, true, CATHEDRAL), found(2, 54227, true, null)]).confirmed).toBe(0);
  });
  it("lists all finds of a goal, the latest first, and prefers the confirmed one of a species", () => {
    const { finds } = reach(forest, [found(1, 200942, true), found(3, 135408), found(2, 54227), found(5, 200942), found(4, 135408, true, CATHEDRAL)]).goals[GOALS.oak]!;
    expect(finds.map(({ id }) => id)).toEqual([5, 3, 1]);
    expect([...bestOf(finds).values()].map(({ id }) => id)).toEqual([1, 3]);
  });
  it("goes from level to level, each with its own share", () => {
    const night = challenge({ goals: [{ tags: ["nocturnal"] }], levels: [{ species: 5 }, { species: 20 }] });
    expect(reach(night, having("nocturnal", 4))).toMatchObject({ level: 0, confirmed: 0.8 });
    expect(reach(night, having("nocturnal", 5))).toMatchObject({ level: 1, levels: 2, confirmed: 0.25 });
    expect(reach(night, having("nocturnal", 20, false))).toMatchObject({ level: 0, levelFound: 2, confirmed: 0, found: 1 });
    expect(reach(night, having("nocturnal", 20))).toMatchObject({ level: 2, confirmed: 1 });
  });
  it("takes the goals that are the furthest, as many as needed", () => {
    const two = challenge({ goals: [{ tags: ["nocturnal"] }, { tags: ["wetland"] }, { tags: ["coast"] }], levels: [{ goals: 1, species: 4 }] });
    expect(reach(two, [...having("coast", 1), ...having("nocturnal", 2)]).confirmed).toBe(0.5);
  });
  it("needs one species of each role for a team", () => {
    const team = challenge({ goals: [{ tags: ["forest"], each: "role" }] });
    const producers = tags.having("forest").filter((species) => tags.of(species).includes("producer")).slice(0, 9);
    const { goals: [goal], confirmed, level } = reach(team, producers.map((species, i) => ({ ...found(i + 1, 54227, true), species })));
    expect(goal!.each!.filter(({ confirmed }) => confirmed > 0).map(({ tag }) => tag)).toEqual(["producer"]);
    expect(goal).toMatchObject({ confirmed: 0, found: 0 });
    expect([confirmed, level]).toEqual([1 / 7, 0]);
  });
  it("counts a species that is not on the map for its groups, but not for tags", () => {
    const rare: Found = { ...found(1, 54227, true), species: null, taxon: { id: 999999999, name: "Quercus rara", groups: [1, 47851] } };
    const both = reach(challenge({ goals: [{ taxa: [47851] }, { tags: ["forest"] }, { taxa: [47851], not: [999999999] }, { taxa: [999999999] }] }), [rare]);
    expect(both.goals.map(({ confirmed }) => confirmed)).toEqual([1, 0, 0, 1]);
  });
  it("comes from the finds on the device", () => {
    const finds = confirmedFinds(country, [{ taxon: 54227, on: "2026-01-01", observation: 1, area: "AT-9", spot: KAHLENBERG }, { taxon: 200942, on: null, area: "AT-9" }],
      [{ taxon: 999999999, name: "Quercus rara", groups: [47851], on: null, observation: 3, area: null, spot: KAHLENBERG }]);
    expect(finds.map(({ id, species, confirmed }) => [id, species, confirmed])).toEqual([[1, at(54227), true], [null, at(200942), true], [3, null, true]]);
    const { goals } = reach(forest, finds);
    expect([goals[GOALS.beech]!.confirmed, goals[GOALS.oak]!.confirmed]).toEqual([1, 1]);
  });
});

describe("finds that wait", () => {
  it("with only the name of a group do not show", () => {
    for (const one of [waiting(1, OAKS), waiting(2, OAKS, [["me", OAKS]]), waiting(3, OAKS, [["me", TURKEY, false]]), waiting(4, null)]) expect(waitingFind(country, one)).toBeNull();
  });
  it("stand under a suggested species while the suggestions disagree, the player's own first", () => {
    expect(suggestedSpecies(waiting(1, OAKS, [["me", TURKEY], ["other", SESSILE]]))!.id).toBe(TURKEY.id);
    expect(suggestedSpecies(waiting(1, OAKS, [["me", OAKS], ["one", TURKEY], ["other", SESSILE]]))!.id).toBe(SESSILE.id);
    // The others agree on an oak, so a beech is out.
    expect(suggestedSpecies(waiting(1, OAKS, [["me", named(54227, [49203])]]))).toBeNull();
  });
  it("lead to a species on the map, a subspecies to its species, and a rare species to none", () => {
    expect(waitingFind(country, waiting(1, named(999999999, [47851, 135408, 999999999])))).toMatchObject({ species: at(135408), taxon: null, spot: KAHLENBERG, confirmed: false });
    expect(waitingFind(country, waiting(1, named(999999999, [47851])))).toMatchObject({ species: null, taxon: { id: 999999999, groups: [47851] } });
  });
  it("are asked for page by page, but not without end", async () => {
    const asked: URLSearchParams[] = [];
    const ask = (full: number) => readWaiting(country, "someone", async (url) => {
      asked.push(new URL(url).searchParams);
      return answer({ results: Array.from({ length: asked.length <= full ? 200 : 1 }, (_, i) => waiting(10_000 - asked.length * 200 - i, TURKEY)) });
    });
    expect(await ask(1)).toHaveLength(201);
    expect(asked.map((query) => query.get("id_below"))).toEqual([null, "9601"]);
    expect(asked[0]!.get("quality_grade")).toBe("needs_id");
    expect(asked[0]!.get("user_id")).toBe("someone");
    asked.length = 0;
    expect(await ask(Infinity)).toHaveLength(1000);
  });
});

it("gives every drawing its own picture", () => expect(new Set(DRAWINGS.map(iconOf)).size).toBe(DRAWINGS.length));
