import { describe, expect, it } from "vitest";
import { TAGS } from "../tags/tags";
import { BadFile, MOST, TAG_NAMES, idOf, pack, privateLink, publicLink, readFile, readLink, unpack } from "./format";
import { INCLUDED, openCodes, readList, secretOf, signed } from "./shelf";

const HOME = "https://example.org/umwelt/";
const good = { format: 1, title: "A Sunday by the lake", icon: "heron", circle: [48.01, 11.12, 8], levels: [{ goals: 1 }, {}], goals: [{ taxa: [4956] }, { tags: ["wetland"] }] };

it("knows the tags of the game", () => expect([...TAG_NAMES].sort()).toEqual([...TAGS].sort()));

describe("a file", () => {
  it("keeps what belongs to the format and nothing else", () => {
    expect(readFile({ ...good, extra: "<script>" })).toEqual(good);
    expect(readFile({ ...good, title: "  A\u202E\n title " }).title).toBe("A title");
  });
  it.each([
    ["no object", []], ["a later format", { ...good, format: 2 }], ["no title", { ...good, title: " " }], ["a long title", { ...good, title: "a".repeat(MOST.title + 1) }],
    ["no goals", { ...good, goals: [] }], ["an empty goal", { ...good, goals: [{ name: "Anything" }], levels: [{}] }], ["an unknown tag", { ...good, goals: [{ tags: ["fluffy"] }], levels: [{}] }],
    ["more goals needed than there are", { ...good, levels: [{ goals: 3 }] }], ["an easier level after a harder one", { ...good, levels: [{}, { goals: 1 }] }], ["the same level twice", { ...good, levels: [{}, {}] }],
    ["a time range that ends before it starts", { ...good, goals: [{ taxa: [4956], from: "2027-06-01", to: "2027-05-31" }], levels: [{}] }], ["a goal from an impossible day", { ...good, goals: [{ taxa: [4956], from: "2027-02-30" }], levels: [{}] }],
    ["an impossible day", { ...good, on: "2027-02-30" }], ["a day in words", { ...good, on: "today" }], ["two places", { ...good, regions: ["AT"] }], ["a place far away", { ...good, circle: [-33.9, 151.2, 10] }], ["a huge circle", { ...good, circle: [48, 11, 5000] }],
  ])("is refused with %s", (_, file) => expect(() => readFile(file)).toThrow(BadFile));
});

describe("a link", () => {
  it("holds all of a private challenge, in letters that messengers leave alone", async () => {
    for (const file of Object.values(INCLUDED).map(readFile)) {
      const code = await pack(file);
      expect(code).toMatch(/^[\w-]+$/);
      expect(await unpack(code)).toEqual(file);
      expect(idOf(await unpack(code))).toBe(idOf(file));
    }
  });
  it("holds the time range of a goal, and one from before there were any keeps its id", async () => {
    const timed = readFile({ ...good, goals: [{ taxa: [4956], from: "2027-05-01", to: "2027-05-31" }, { tags: ["wetland"], from: "2027-05-01" }] });
    expect(timed.goals).toEqual([{ taxa: [4956], from: "2027-05-01", to: "2027-05-31" }, { tags: ["wetland"], from: "2027-05-01" }]);
    expect(await unpack(await pack(timed))).toEqual(timed);
    expect(idOf(timed)).not.toBe(idOf(readFile(good)));
    expect(JSON.stringify(readFile(good))).toBe(JSON.stringify(good));
  });
  it("is short for what a player would make", async () => expect(privateLink(HOME, [await pack(readFile(good))]).length).toBeLessThan(300));
  it("leads to one public challenge, or to several private ones", () => {
    expect(readLink(publicLink(HOME, "vienna-forest"))).toEqual({ id: "vienna-forest" });
    expect(readLink(`Look at this: ${privateLink(HOME, ["ab-c", "d_e"])}\nSee you`)).toEqual({ codes: ["ab-c", "d_e"] });
    expect(readLink("#private=abc")).toEqual({ codes: ["abc"] });
    for (const other of ["", "#challenges", "https://example.org/?private=abc", "private"]) expect(readLink(other)).toBeNull();
  });
  it("is refused if something is missing or it is too long", async () => {
    const code = await pack(readFile(good));
    for (const bad of [code.slice(0, -5), "", "!!", "a".repeat(20_000)]) await expect(unpack(bad)).rejects.toThrow(BadFile);
    // Little that becomes a lot
    const bomb = await pack({ ...readFile(good), title: "a".repeat(5_000_000) });
    expect(bomb.length).toBeLessThan(16_000);
    await expect(unpack(bomb)).rejects.toThrow(BadFile);
  });
  it("gives different challenges different ids", () => {
    const ids = Array.from({ length: 500 }, (_, i) => idOf(readFile({ ...good, title: `Lake ${i}` })));
    expect(new Set(ids).size).toBe(500);
  });
});

describe("the maker of a challenge", () => {
  const file = readFile(good);
  const mine = signed(file, null, "some_one", "2027-01-02");
  it("travels in the link with the day", async () => {
    expect(mine).toEqual({ ...file, by: "some_one", on: "2027-01-02" });
    expect(await openCodes([await pack(mine)])).toEqual([mine]);
  });
  it("is left out without a username", () => expect(signed(file, null, "", "2027-01-02")).toEqual({ ...file, on: "2027-01-02" }));
  it("stays the same for a copy without changes, and is the player after one", () => {
    for (const before of [mine, file]) expect(idOf(signed(file, secretOf(before), "friend", "2027-03-04"))).toBe(idOf(before));
    expect(signed({ ...file, title: "Another lake" }, secretOf(mine), "friend", "2027-03-04")).toMatchObject({ by: "friend", on: "2027-03-04" });
  });
  it("is not needed, because older links have none", () => expect(readFile(good)).not.toHaveProperty("by"));
});

describe("the list", () => {
  it("leaves out what this version cannot read, and what belongs to a place off the map", () => {
    const list = { "good-one": good, later: { ...good, format: 2 }, "../bad": good, away: { ...good, circle: undefined, regions: ["FR"] }, near: { ...good, circle: undefined, regions: ["AT"] } };
    expect(readList(list).map(({ id, secret }) => [id, secret])).toEqual([["good-one", false], ["near", false]]);
  });
  it("is as careful with links", async () => {
    const code = await pack(readFile({ ...good, circle: undefined, regions: ["FR"] }));
    await expect(openCodes([code])).rejects.toThrow(BadFile);
  });
});
