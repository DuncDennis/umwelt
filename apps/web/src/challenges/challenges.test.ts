import { describe, expect, it } from "vitest";
import raw from "../../public/data/CE.json?raw";
import { indexCountry, isSpecies, viewArea, type CountryFile } from "../data/country";
import { CHALLENGES, NEAR_KM, challengesNear, distanceTo, goalsOf, isInside, progressOf, readLocalFinds, speciesOf, speciesOnMap, suggestedSpecies, type LocalFind, type Named, type Spot } from "./challenges";
import { knownPlace, roughly, searchPlaces } from "./places";

const country = indexCountry(JSON.parse(raw) as CountryFile);
const forest = CHALLENGES.find(({ id }) => id === "viennaForest")!;
const KAHLENBERG: Spot = [48.2745, 16.3344];
const CATHEDRAL: Spot = [48.2085, 16.373];
const MUNICH: Spot = [48.137, 11.575];

const named = (id: number, ancestor_ids: number[] = [], rank_level = 10): Named => ({ id, name: `Taxon ${id}`, rank_level, ancestor_ids });
const find = (id: number, taxon: number, ancestors: number[] = [], at: Spot = KAHLENBERG, quality_grade = "needs_id"): LocalFind =>
  ({ id, quality_grade, observed_on: "2026-12-31", photos: [], location: at.join(","), taxon: named(taxon, ancestors), user: { login: "me" }, identifications: [] });
/** An oak without an agreed species, and what was suggested for it. */
const oak = (id: number, suggestions: [string, Named, boolean?][], quality_grade = "needs_id"): LocalFind => ({
  ...find(id, 47851, [], KAHLENBERG, quality_grade), taxon: named(47851, [], 20),
  identifications: suggestions.map(([login, taxon, current = true]) => ({ current, user: { login }, taxon })),
});
const [TURKEY, SESSILE] = [named(135408, [47851]), named(200942, [47851])];
const answer = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

describe.each(CHALLENGES)("the challenge $id", (challenge) => {
  it("can be done and has a picture for every goal", () => {
    const goals = goalsOf(challenge);
    expect(challenge.needed).toBeLessThanOrEqual(goals.length);
    expect(new Set(goals.map(({ id }) => id)).size).toBe(goals.length);
    for (const { picture } of goals) expect(isSpecies(country, country.positionOf.get(picture)!)).toBe(true);
  });
  it("has names in lower case, as they are compared", () => {
    for (const name of challenge.names) expect(knownPlace(name.toUpperCase())?.challenge).toBe(challenge.id);
  });
});

describe("the species of a goal", () => {
  const views = forest.regions.map((id) => viewArea(country, id));
  const names = (goal: string) => speciesOf(country, goalsOf(forest).find(({ id }) => id === goal)!, views).map((taxon) => country.file.taxa.name[taxon]);
  it("are found for every goal and hold the one on the picture", () => {
    for (const goal of goalsOf(forest)) expect(speciesOf(country, goal, views)).toContain(country.positionOf.get(goal.picture)!);
    expect(names("beech")).toEqual(["Fagus sylvatica"]);
    expect(names("mistletoe").sort()).toEqual(["Loranthus europaeus", "Viscum album"]);
    expect(names("oak")).toHaveLength(6);
  });
  it("leave out gall wasps of other plants", () => {
    expect(names("gall")).toContain("Cynips quercusfolii");
    for (const other of ["Dryocosmus kuriphilus", "Diastrophus rubi", "Liposthenes glechomae"]) expect(names("gall")).not.toContain(other);
  });
  it("start with the ones recorded most around the place", () => {
    const records = (name: string) => views.reduce((sum, view) => sum + view.records[country.file.taxa.name.indexOf(name)]!, 0);
    const counts = names("woodpecker").map((name) => records(name!));
    expect(counts).toEqual([...counts].sort((a, b) => b - a));
    expect(counts[0]).toBeGreaterThan(0);
  });
});

describe("places", () => {
  it("knows the Vienna Forest from what lies beside it", () => {
    expect(isInside(KAHLENBERG, forest.border)).toBe(true);
    expect(isInside([48.168, 16.215], forest.border)).toBe(true); // Lainzer Tiergarten
    expect(isInside([48.088, 15.913], forest.border)).toBe(true); // Schöpfl
    expect(isInside(CATHEDRAL, forest.border)).toBe(false);
    expect(distanceTo(KAHLENBERG, forest.border)).toBe(0);
    expect(distanceTo(CATHEDRAL, forest.border)).toBeGreaterThan(2);
    expect(distanceTo(CATHEDRAL, forest.border)).toBeLessThan(5);
  });
  it("shows the challenge in Vienna and not in Munich", () => {
    expect(challengesNear(CATHEDRAL).map(({ challenge }) => challenge.id)).toEqual(["viennaForest"]);
    expect(distanceTo(MUNICH, forest.border)).toBeGreaterThan(NEAR_KM);
    expect(challengesNear(MUNICH)).toEqual([]);
  });
  it("leads from a known name to the challenge", () => {
    expect(challengesNear(knownPlace(" Wienerwald ")!.spot)).toHaveLength(1);
    expect(knownPlace("Munich")).toBeNull();
  });
  it("keeps the location only roughly", () => expect(roughly([48.27451, 16.33449])).toEqual([48.27, 16.33]));
  it("reads places from iNaturalist and leaves out those without a location", async () => {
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

describe("finds", () => {
  it("count for a group as well as for a species, and only once per goal", () => {
    const { met, confirmed, waiting } = progressOf(forest, [find(1, 56133, [47851]), find(3, 200942, [47851]), find(2, 54227)]);
    expect([confirmed, waiting]).toEqual([0, 2]);
    expect([...met].map(([goal, { id }]) => [goal, id])).toEqual([["oak", 3], ["beech", 2]]);
  });
  it("do not count from elsewhere, without a place or without a name", () => {
    expect(progressOf(forest, [find(1, 54227, [], CATHEDRAL), { ...find(2, 54227), location: null }, { ...find(3, 54227), taxon: null }]).met.size).toBe(0);
  });
  it("reach the second level once confirmed, and a later one that waits does not take it back", () => {
    const { met, byTaxon, confirmed, waiting } = progressOf(forest, [find(9, 200942, [47851]), find(5, 135408, [47851], KAHLENBERG, "research"), find(6, 54227)]);
    expect([confirmed, waiting]).toEqual([1, 1]);
    expect(met.get("oak")!.id).toBe(5);
    expect([byTaxon.get(200942)!.id, byTaxon.get(135408)!.id]).toEqual([9, 5]);
  });
  it("are all listed for their goal, the latest first", () => {
    const { finds } = progressOf(forest, [find(1, 200942, [47851], KAHLENBERG, "research"), find(3, 135408, [47851]), find(2, 54227), find(4, 135408, [47851], CATHEDRAL)]);
    expect(finds.get("oak")!.map(({ id }) => id)).toEqual([3, 1]);
    expect(finds.get("beech")!.map(({ id }) => id)).toEqual([2]);
    expect(finds.has("ivy")).toBe(false);
  });
  it("with only the name of a group neither show nor count", () => {
    const { met, finds } = progressOf(forest, [oak(1, []), oak(2, [["me", named(47851, [], 20)]]), oak(3, [["me", TURKEY, false]]), oak(4, [], "research")]);
    expect([met.size, finds.size]).toEqual([0, 0]);
  });
  it("stand under a suggested species while the suggestions disagree, the player's own first", () => {
    expect(suggestedSpecies(oak(1, [["me", TURKEY], ["other", SESSILE]]))!.id).toBe(TURKEY.id);
    expect(suggestedSpecies(oak(1, [["me", named(47851, [], 20)], ["one", TURKEY], ["other", SESSILE]]))!.id).toBe(SESSILE.id);
    // The others agree on an oak, so a beech is out.
    expect(suggestedSpecies(oak(1, [["me", named(54227, [49203])]]))).toBeNull();
    expect(progressOf(forest, [oak(1, [["me", TURKEY]])]).waiting).toBe(1);
  });
  it("are not confirmed as a species if the community only agrees on the genus", () => {
    expect(progressOf(forest, [oak(1, [["me", TURKEY]], "research")])).toMatchObject({ confirmed: 0, waiting: 1 });
  });
  it("lead to a species on the map, a subspecies to its species, and a rare species to none", () => {
    const [found] = progressOf(forest, [find(1, 999999999, [47851, 135408])]).finds.get("oak")!;
    expect(speciesOnMap(country, found!)).toBe(country.positionOf.get(135408));
    const [rare] = progressOf(forest, [find(1, 999999999, [47851])]).finds.get("oak")!;
    expect(speciesOnMap(country, rare!)).toBeNull();
  });
  it("of a gall on a chestnut are no oak galls", () => expect(progressOf(forest, [find(1, 357839, [205775])]).met.size).toBe(0));
  it("are asked for page by page, confirmed or not", async () => {
    const asked: URLSearchParams[] = [];
    const finds = await readLocalFinds(forest, "someone", async (url) => {
      asked.push(new URL(url).searchParams);
      return answer({ results: asked.length === 1 ? Array.from({ length: 200 }, (_, index) => find(1000 - index, 54227)) : [find(5, 55801)] });
    });
    expect(finds).toHaveLength(201);
    expect(asked.map((query) => query.get("id_below"))).toEqual([null, "801"]);
    expect(asked[0]!.get("quality_grade")).toBe("research,needs_id");
    expect(asked[0]!.get("user_id")).toBe("someone");
  });
});
