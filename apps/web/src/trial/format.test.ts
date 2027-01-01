import { deflateRawSync, inflateRawSync, gzipSync } from "node:zlib";
import { expect, it } from "vitest";
import raw from "../../public/data/CE.json?raw";
import rawTags from "../../public/data/CE-tags.json?raw";
import wood from "../../icons/woodcut.json";
import { indexCountry, isSpecies, lineage, type CountryFile } from "../data/country";
import { CHALLENGES, goalsOf, progressOf, type LocalFind } from "../challenges/challenges";
import { indexTags, type TagFile } from "../tags/tags";
import { en } from "../text/en";
import { de } from "../text/de";
import { LAYER, countOf, isHere, levelOf, type ChallengeFile, type Find } from "./format";

const country = indexCountry(JSON.parse(raw) as CountryFile);
const tags = indexTags(country, JSON.parse(rawTags) as TagFile);
const { id } = country.file.taxa;
const species = [...country.positionOf.values()].filter((p) => isSpecies(country, p));
const old = CHALLENGES[0]!;
const both = (f: (t: any) => string) => ({ en: f(en), de: f(de) });

const vienna: ChallengeFile = {
  format: 1, id: "vienna-forest", icon: "beech",
  title: both((t) => t.challenges.list.viennaForest.title), about: both((t) => t.challenges.list.viennaForest.about),
  tips: { en: [...en.challenges.list.viennaForest.tips], de: [...de.challenges.list.viennaForest.tips] },
  border: old.border as any, levels: [{ goals: old.needed }],
  goals: old.parts.flatMap((part) => part.goals.map((g) => ({
    part: both((t) => t.challenges.parts[part.id]), name: both((t) => t.challenges.goals[g.id].name), hint: both((t) => t.challenges.goals[g.id].hint),
    taxa: [...g.taxa], ...(g.except && { not: [...g.except] }), picture: g.picture,
  }))),
};
const habitats = ["forest", "meadow", "freshwater", "wetland", "rock", "town"];
const n = (...species: number[]) => species.map((species) => ({ species }));
const one = (id: string, t: [string, string], icon: string, tag: string, levels: number[]): ChallengeFile => ({ format: 1, id, title: { en: t[0], de: t[1] }, icon, levels: n(...levels), goals: [{ tags: [tag] }] });
const global: ChallengeFile[] = [
  one("on-the-doorstep", ["On the doorstep", "Vor der Haustür"], "town", "town", [10, 50, 150]),
  { format: 1, id: "six-habitats", title: { en: "Six habitats", de: "Sechs Lebensräume" }, icon: "meadow", levels: n(1, 3, 10), goals: habitats.map((h) => ({ tags: [h] })) },
  one("flower-visitors", ["Flower visitors", "Blütenbesucher"], "pollinator", "pollinator", [3, 15, 40]),
  { format: 1, id: "the-food-web", title: { en: "The food web", de: "Das Nahrungsnetz" }, icon: "predator", levels: n(1, 3, 10), goals: LAYER.role.map((r) => ({ tags: [r] })) },
  one("night-shift", ["Night shift", "Nachtschicht"], "nocturnal", "nocturnal", [5, 20, 75]),
  one("travellers", ["Travellers", "Reisende"], "migratory", "migratory", [3, 12, 40]),
  one("uninvited-guests", ["Uninvited guests", "Ungebetene Gäste"], "parasite", "parasite", [5, 15, 40]),
  one("secret-partners", ["Secret partners", "Heimliche Partner"], "partner", "partner", [3, 10, 30]),
  { format: 1, id: "the-full-team", title: { en: "The full team", de: "Das ganze Team" }, icon: "forest", levels: [{ goals: 1 }, { goals: 2 }, { goals: 3 }], goals: ["forest", "meadow", "town"].map((h) => ({ tags: [h], each: "role" })) },
];
/** What a player would typically build: a circle, five goals, one language, names only where the game has none. */
const typical: ChallengeFile = {
  format: 1, title: "A Sunday at the Ammersee", by: "someone", about: "Five things to find on one walk along the shore.", icon: "heron", circle: [48.01, 11.12, 8], levels: [{ goals: 4 }],
  goals: [{ taxa: [4956] }, { taxa: [47792] }, { taxa: [6930], hint: "Most of them stay on the lake all winter." }, { taxa: [47851] }, { tags: ["wetland"], name: "Anything from a wetland" }],
};

const say = (...a: unknown[]) => console.log(a.join(" "));
let seed = 7;
const random = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const pick = <T,>(list: readonly T[]) => list[Math.floor(random() * list.length)]!;
const ANCESTORS: Record<number, number[]> = { 55594: [205775], 55882: [1719371] };
const branchOf = (p: number) => lineage(country, p).flatMap((q) => [...(ANCESTORS[id[q]!] ?? []), id[q]!]);
const player = (size: number, pool: readonly number[], inside = false): Find[] => Array.from({ length: size }, () => {
  const p = pick(pool);
  const spot: [number, number] = inside && random() < 0.8 ? [48.168, 16.215] : [47.85 + random() * 0.6, 15.7 + random() * 0.8];
  return { species: id[p]!, branch: branchOf(p), tags: tags.of(p), spot, region: pick(["AT-9", "AT-3", "DE-BY", "CH", null]), confirmed: random() < 0.6 };
});

it("gives the same as the live Vienna Forest challenge", () => {
  const counting = species.filter((p) => goalsOf(old).some((g) => g.taxa.some((t) => branchOf(p).includes(t))));
  expect(counting.length).toBeGreaterThan(100);
  // The same chance for every goal, or beetles and brackets would crowd out the beech.
  const even = goalsOf(old).flatMap((g) => { const some = counting.filter((p) => g.taxa.some((t) => branchOf(p).includes(t))); return Array.from({ length: 60 }, () => pick(some)); });
  const seen = new Set<string>();
  for (let round = 0; round < 1500; round++) {
    const finds = player(1 + Math.floor(random() * 60), random() < 0.7 ? even : species, true);
    const sent: LocalFind[] = finds.map((f, i) => ({
      id: i + 1, location: f.spot!.join(","), observed_on: null, photos: [], user: { login: "x" }, identifications: [], quality_grade: f.confirmed ? "research" : "needs_id",
      taxon: { id: f.species, name: "", rank_level: 10, ancestor_ids: f.branch.filter((t) => t !== f.species) },
    }));
    const was = progressOf(old, sent);
    const now = (some: Find[]) => vienna.goals.map((g) => countOf(g, some.filter((f) => isHere(vienna, f))) > 0);
    const [all, sure] = [now(finds), now(finds.filter((f) => f.confirmed))];
    goalsOf(old).forEach((g, i) => { expect(all[i]).toBe(was.met.has(g.id)); expect(sure[i]).toBe(was.met.get(g.id)?.confirmed ?? false); });
    expect(levelOf(vienna, finds.filter((f) => f.confirmed)) === 1).toBe(was.confirmed >= old.needed);
    expect(levelOf(vienna, finds) === 1).toBe(was.confirmed + was.waiting >= old.needed);
    seen.add(`${was.confirmed >= old.needed} ${was.confirmed + was.waiting >= old.needed}`);
  }
  expect(seen.size).toBe(3);
});

it("gives the levels of the table in issue 101", () => {
  const reached: Record<string, Set<number>> = {};
  const step = (v: number, at: number[]) => at.filter((a) => v >= a).length;
  for (let round = 0; round < 400; round++) {
    const finds = player(Math.floor(10 ** (random() * 3.4)), species);
    const own = [...new Set(finds.map((f) => f.species))].map((s) => tags.of(country.positionOf.get(s)!) as readonly string[]);
    const having = (...t: string[]) => own.filter((o) => t.every((x) => o.includes(x))).length;
    const least = (list: string[]) => Math.min(...list.map((t) => having(t)));
    const teams = ["forest", "meadow", "town"].filter((h) => LAYER.role.every((r) => having(h, r) > 0)).length;
    const want = [step(having("town"), [10, 50, 150]), step(least(habitats), [1, 3, 10]), step(having("pollinator"), [3, 15, 40]), step(least(LAYER.role), [1, 3, 10]),
      step(having("nocturnal"), [5, 20, 75]), step(having("migratory"), [3, 12, 40]), step(having("parasite"), [5, 15, 40]), step(having("partner"), [3, 10, 30]), teams];
    global.forEach((c, i) => { const got = levelOf(c, finds); expect(got, c.id).toBe(want[i]); (reached[c.id!] ??= new Set()).add(got); });
  }
  say("levels seen", Object.entries(reached).map(([k, v]) => `${k}:${[...v].sort()}`).join(" "));
});

it("sizes, speed and icons", () => {
  const drawings = new Set([...Object.values(wood.groups).map((g) => g.drawing), ...Object.values(wood.tags).flatMap((l) => l.drawings)]);
  const plain = new Set(Object.values(wood.groups).map((g) => g.drawing));
  say("drawings", drawings.size, "without tags", plain.size, "both", Object.values(wood.tags).flatMap((l) => l.drawings).filter((d) => plain.has(d)));
  const HEAD = "https://duncdennis.github.io/umwelt/#challenge=";
  const row = (c: ChallengeFile) => {
    const text = JSON.stringify(c);
    const code = deflateRawSync(text, { level: 9 }).toString("base64url");
    expect(JSON.parse(inflateRawSync(Buffer.from(code, "base64url")).toString())).toEqual(c);
    return `${c.id ?? "typical"}: json ${Buffer.byteLength(text)}, link ${HEAD.length + code.length}, url-encoded json ${encodeURIComponent(text).length}`;
  };
  const many = Array.from({ length: 300 }, (_, i) => JSON.stringify({ ...vienna, id: `v${i}`, border: vienna.border!.map(([a, b]) => [+(a + random()).toFixed(3), +(b + random()).toFixed(3)]), about: { en: Array.from({ length: 25 }, () => id[Math.floor(random() * 9999)]).join(" ") } }));
  const finds = player(5000, species);
  const list = Array.from({ length: 300 }, (_, i) => (i % 2 ? vienna : global[i % 9]!));
  const start = performance.now(); list.forEach((c) => levelOf(c, finds)); const ms = performance.now() - start;
  say([...[vienna, ...global, typical].map(row), `300 Vienna-sized: ${many.join().length} bytes, gzip ${gzipSync(many.join()).length}`, `300 challenges x 5000 finds: ${Math.round(ms)} ms`].join("\n"));
  for (const c of [vienna, ...global, typical]) expect(drawings.has(c.icon), c.icon).toBe(true);
});

it("can ask for more species in one goal than in another, as in issue 91", () => {
  const taxon = (name: string) => id[country.file.taxa.name.indexOf(name)]!;
  const elder: ChallengeFile = { format: 1, title: "The elder and its guests", icon: "elder", levels: [{}], goals: [
    { taxa: [taxon("Sambucus nigra")] },
    { taxa: ["Turdus merula", "Sturnus vulgaris", "Turdus philomelos", "Erithacus rubecula", "Sylvia atricapilla", "Phylloscopus collybita"].map(taxon), species: 2 },
  ] };
  const found = (...names: string[]): Find[] => names.map((n) => ({ species: taxon(n), branch: branchOf(country.positionOf.get(taxon(n))!), tags: [], confirmed: true }));
  for (const goal of elder.goals) for (const t of goal.taxa!) expect(t).toBeDefined();
  expect(levelOf(elder, found("Sambucus nigra", "Turdus merula", "Turdus merula"))).toBe(0);
  expect(levelOf(elder, found("Turdus merula", "Sturnus vulgaris"))).toBe(0);
  expect(levelOf(elder, found("Sambucus nigra", "Turdus merula", "Sturnus vulgaris"))).toBe(1);
});
