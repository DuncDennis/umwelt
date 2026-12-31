import { describe, expect, it } from "vitest";
import raw from "../../public/data/CE.json?raw";
import { indexCountry, isSpecies, type CountryFile } from "../data/country";
import { CHALLENGES, NEAR_KM, challengesNear, distanceTo, goalsOf, isInside, metBy, readLocalFinds, type LocalFind, type Spot } from "./challenges";
import { knownPlace, roughly, searchPlaces } from "./places";

const country = indexCountry(JSON.parse(raw) as CountryFile);
const forest = CHALLENGES.find(({ id }) => id === "viennaForest")!;
const KAHLENBERG: Spot = [48.2745, 16.3344];
const CATHEDRAL: Spot = [48.2085, 16.373];
const MUNICH: Spot = [48.137, 11.575];

const find = (id: number, taxon: number, ancestors: number[] = [], at: Spot = KAHLENBERG): LocalFind =>
  ({ id, location: at.join(","), taxon: { id: taxon, ancestor_ids: ancestors } });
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
    const met = metBy(forest, [find(1, 56133, [47851]), find(3, 47851), find(2, 54227)]);
    expect([...met].map(([goal, { id }]) => [goal, id])).toEqual([["oak", 3], ["beech", 2]]);
  });
  it("do not count from elsewhere, without a place or without a name", () => {
    expect(metBy(forest, [find(1, 54227, [], CATHEDRAL), { ...find(2, 54227), location: null }, { ...find(3, 54227), taxon: null }]).size).toBe(0);
  });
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
