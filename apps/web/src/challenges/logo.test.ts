import { describe, expect, it } from "vitest";
import { DRAWINGS } from "./Badge";
import { idOf, pack, privateLink, readFile, unpack } from "./format";
import { ALL_BACKS, ALL_COLOURS, COLOURS, EMPTY_DOTS, INK, MIRRORS, PAPER, SAMPLES, SPOTS, anyColours, anyFlower, carved, codeOf, mirrored, painted, parseLogo, patchOf, printed, twinsOf, type Painting } from "./logo";
import prints from "./prints.json";

const HOME = "https://example.org/umwelt/";
const file = { format: 1, title: "A Sunday by the lake", icon: "heron", circle: [48.01, 11.12, 8], levels: [{}], goals: [{ taxa: [4956] }] };
const blank: Painting = { kind: "paint", mirror: "1", ground: "j", back: "b", dots: EMPTY_DOTS };
const MIDDLE = (EMPTY_DOTS.length - 1) / 2;

describe("the letters of a logo", () => {
  it("lead back to the same logo", () => {
    for (let i = 0; i < 50; i++) for (const logo of [{ kind: "print" as const, ...anyColours() }, anyFlower()]) expect(parseLogo(codeOf(logo))).toEqual(logo);
    for (const mirror of MIRRORS) {
      const logo = { ...blank, mirror, dots: painted(EMPTY_DOTS, [3, 40, 77], "e", mirror) };
      expect(parseLogo(codeOf(logo))).toEqual(logo);
    }
  });
  it("keep their meaning, because links hold them", () => {
    expect(parseLogo("jkh")).toEqual({ kind: "print", colour: "j", ground: "k", back: "h" });
    expect([...MIRRORS].map((mirror) => codeOf({ ...blank, mirror }).length)).toEqual([268, 140, 32]);
  });
  it.each(SAMPLES)("are right for the example %#", (code) => expect(codeOf(parseLogo(code)!)).toBe(code));
  it.each([undefined, "", "jk", "jkz", "zkh", "jkhh", "2jb.e", "3jb....", "x".repeat(268)])("give no logo if they are %s", (code) => expect(parseLogo(code)).toBeNull());
});

describe("a challenge with a logo", () => {
  it("has it in its link, which stays short", async () => {
    const plain = privateLink(HOME, [await pack(readFile(file))]).length;
    const lengths = await Promise.all(["jkh", codeOf(anyFlower())].map(async (logo) => {
      const one = readFile({ ...file, logo });
      expect(one.logo).toBe(logo);
      expect(await unpack(await pack(one))).toEqual(one);
      return privateLink(HOME, [await pack(one)]).length - plain;
    }));
    expect(lengths[0]).toBeLessThan(25);
    expect(lengths[1]).toBeLessThan(70);
  });
  it("is another one than without, and one without it keeps its id", () => {
    expect(idOf(readFile({ ...file, logo: "jkh" }))).not.toBe(idOf(readFile(file)));
    // Worked out with version 0.1.25
    expect(idOf(readFile(file))).toBe("private-fpit2hrbxh");
  });
  it("keeps one of a later version, and refuses what is none", () => {
    expect(readFile({ ...file, logo: "9new.logo" }).logo).toBe("9new.logo");
    for (const logo of [5, "", "<b>", "a".repeat(401)]) expect(() => readFile({ ...file, logo })).toThrow();
  });
});

describe("a drawing", () => {
  it("is there for each name, with all of its cells", () => {
    expect(Object.keys(prints).sort()).toEqual([...DRAWINGS].sort());
    for (const cells of Object.values(prints)) {
      expect(cells).toMatch(/^[A-Y]+$/);
      expect(cells.length).toBe(Math.ceil(SPOTS.length / 2));
    }
  });
  it("is in ink, paper and the two colours", () => {
    const colours = new Set(printed(prints.fox, { kind: "print", colour: "a", ground: "k", back: "b" }));
    expect(colours).toEqual(new Set([INK, PAPER, COLOURS.a, COLOURS.k]));
  });
});

describe("painting", () => {
  it("gives every dot its images in the mirror", () => {
    for (const mirror of MIRRORS) for (let dot = 0; dot < EMPTY_DOTS.length; dot++) {
      const twins = twinsOf(dot, mirror);
      expect(twins).toContain(dot);
      for (const twin of twins) expect([...twinsOf(twin, mirror)].sort()).toEqual([...twins].sort());
    }
    expect(twinsOf(MIDDLE, "6")).toEqual([MIDDLE]);
  });
  it("mirrors what is there already", () => {
    const dots = mirrored(painted(EMPTY_DOTS, [5], "e", "1"), "6");
    expect([...dots].flatMap((one, dot) => (one === "e" ? dot : [])).sort()).toEqual([...twinsOf(5, "6")].sort());
  });
  it("fills up to another colour", () => {
    const ring = painted(EMPTY_DOTS, [MIDDLE - 1], "e", "6");
    expect(patchOf(ring, MIDDLE)).toEqual(new Set([MIDDLE]));
    expect(patchOf(EMPTY_DOTS, 0).size).toBe(EMPTY_DOTS.length);
  });
  it("becomes a shape with a seam of ink, on any background", () => {
    const dots = painted(EMPTY_DOTS, [MIDDLE, MIDDLE - 1, MIDDLE + 1], "e", "1");
    for (const back of ALL_BACKS) for (const ground of ALL_COLOURS) {
      const cells = carved({ ...blank, ground, back, dots });
      expect(cells).toHaveLength(SPOTS.length);
      expect(cells).toContain(COLOURS.e);
      expect(cells).toContain(INK);
    }
    expect(new Set(carved(blank))).toEqual(new Set([COLOURS.j]));
  });
});
