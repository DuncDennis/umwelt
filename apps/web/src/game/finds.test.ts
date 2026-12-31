import { describe, expect, it } from "vitest";
import { KINGDOMS, ROOT, indexCountry, speciesPerTier, tierOf, typicalOneIn, viewsOf } from "../data/country";
import { branchesOf, countsOf, everyFind, findsOf, isTypicalIn, markOf, newsOf, pathOf, placesOf, raritiesOf, sitesOf, somewhere, timesOf } from "./finds";
import raw from "../../public/data/CE.json?raw";
import tagged from "../../public/data/CE-tags.json?raw";
import { indexTags, type TagFile } from "../tags/tags";

const country = indexCountry(JSON.parse(raw), KINGDOMS);
const viewOf = viewsOf(country);
const tags = indexTags(country, JSON.parse(tagged) as TagFile);
const { taxa } = country.file;
const named = (name: string) => taxa.name.indexOf(name);

describe("a typical species", () => {
  it("is reported more often in the region than in Central Europe", () => {
    const eagle = named("Haliaeetus albicilla");
    expect(isTypicalIn(country, viewOf, eagle, "DE-MV")).toBe(true);
    expect(isTypicalIn(country, viewOf, eagle, "DE-BY")).toBe(false);
  });
});

it("rates the species of Central Europe within their kingdoms", () => {
  const whole = viewOf("CE");
  expect(speciesPerTier(country, whole).reduce((sum, species) => sum + species, 0)).toBe(whole.totals.species);
  expect(["Anas platyrhynchos", "Canis lupus", "Lynx lynx", "Crex crex"].map((name) => tierOf(whole, named(name)))).toEqual(["common", "rare", "epic", "legendary"]);
  // The info pop-up tells what the average record of each kingdom corresponds to.
  expect(KINGDOMS.map((id) => Math.round(typicalOneIn(country, whole, country.positionOf.get(id)!)))).toEqual([1324, 1025, 349]);
});

it("keeps only the finds of a tag, with the groups that they are in", () => {
  const [thrush, oak, lynx] = ["Turdus merula", "Quercus robur", "Lynx lynx"].map(named) as [number, number, number];
  const finds = [thrush, oak, thrush].map((species) => ({ taxon: taxa.id[species]!, on: null, area: "DE-BY" }));
  const left = findsOf(country, [thrush, lynx], countsOf(country, [thrush, oak]), finds);
  expect(left.finds).toEqual([finds[0], finds[2]]);
  expect(left.found.get(named("Animalia"))).toBe(1);
  expect([oak, lynx, named("Plantae")].some((taxon) => left.found.has(taxon))).toBe(false);
});

describe("new finds", () => {
  const find = (name: string, observation: number) => ({ taxon: taxa.id[named(name)]!, on: null, area: "DE-BY", observation });
  const names = (ids: number[]) => ids.map((id) => taxa.name[country.positionOf.get(id)!]);

  it("tell for each species what it unlocks, the most first", () => {
    const news = newsOf(country, tags, [find("Turdus merula", 1)], [
      find("Turdus merula", 2), find("Turdus philomelos", 3), find("Quercus robur", 4), find("Turdus philomelos", 5),
    ]);
    expect(news.map(({ taxon }) => taxa.name[taxon])).toEqual(["Quercus robur", "Turdus philomelos", "Turdus merula"]);
    expect(names(news[0]!.opened)).toContain("Plantae");
    expect(names(news[1]!.opened)).toEqual(["Turdus philomelos"]);
    expect(news[1]!.finds.map(({ observation }) => observation)).toEqual([3, 5]);
    expect(news[2]!.opened).toEqual([]);
  });

  it("unlock a shared group only once", () => {
    const news = newsOf(country, tags, [], [find("Parus major", 1), find("Cyanistes caeruleus", 2)]);
    expect(names(news[0]!.opened)).toContain("Paridae");
    expect(names(news[1]!.opened)).toEqual(["Cyanistes", "Cyanistes caeruleus"]);
    expect(newsOf(country, tags, [], [])).toEqual([]);
  });

  it("tell which tags a species is the first find of", () => {
    const first = newsOf(country, tags, [find("Turdus merula", 1)], [find("Vipera berus", 2), find("Vipera berus", 3)]);
    expect(first[0]!.tags).toContain("venomous");
    for (const tag of tags.of(named("Turdus merula"))) expect(first[0]!.tags).not.toContain(tag);
    expect(newsOf(country, tags, [find("Vipera berus", 1)], [find("Vipera berus", 2)])[0]!.tags).toEqual([]);
    // Of two species that arrive together, the first one unlocks what they share.
    const both = newsOf(country, tags, [], [find("Parus major", 1), find("Cyanistes caeruleus", 2)]);
    expect(both.flatMap(({ tags }) => tags)).toHaveLength(new Set(both.flatMap(({ tags }) => tags)).size);
  });
});

it("knows the group of a taxon at every rank", () => {
  expect(pathOf(country, named("Aves")).filter((step) => step !== null)).toHaveLength(3);
});

describe("the finds in a group", () => {
  const view = viewOf("CE");
  const species = ["Turdus merula", "Quercus robur", "Parus major", "Turdus philomelos", "Vulpes vulpes", "Cyanistes caeruleus"].map(named);
  const found = new Map<number, number>();
  for (const one of species) for (let at = one; at >= 0; at = taxa.parent[at]!) found.set(at, (found.get(at) ?? 0) + 1);
  const names = (list: readonly { taxon: number; species: number[] }[]) =>
    list.map(({ taxon, species }) => [taxa.name[taxon], species.map((one) => taxa.name[one])]);

  it("stand in the order of the tree", () => {
    const [animals, plants, ...rest] = branchesOf(country, view, ROOT, found);
    expect(rest).toEqual([]);
    expect(names([animals!, plants!]).map(([name]) => name)).toEqual(["Animalia", "Plantae"]);
    expect(names(animals!.parts)[0]![0]).toBe("Chordata");
    const order = animals!.species.map((one) => taxa.name[one]);
    // Relatives stand together, whatever the order of the finds.
    expect(Math.abs(order.indexOf("Turdus merula") - order.indexOf("Turdus philomelos"))).toBe(1);
    expect(Math.abs(order.indexOf("Parus major") - order.indexOf("Cyanistes caeruleus"))).toBe(1);
    expect([...animals!.species, ...plants!.species].sort()).toEqual([...species].sort());
  });

  it("are only those of the group, down to the species", () => {
    const birds = branchesOf(country, view, named("Passeriformes"), found);
    expect(birds.flatMap(({ species }) => species)).toHaveLength(4);
    // Headings for genera would mostly stand over a single species.
    expect(birds.every(({ parts }) => parts.length === 0)).toBe(true);
    expect(names(branchesOf(country, view, named("Turdus"), found)).map(([name]) => name).sort()).toEqual(["Turdus merula", "Turdus philomelos"]);
    expect(branchesOf(country, view, named("Fungi"), found)).toEqual([]);
  });
});

describe("the places of a species", () => {
  const places = (...areas: (string | null)[]) => placesOf(country, areas.map((area) => ({ area }))).map(({ id }) => id);

  it("are the countries and states of its observations, each once", () => {
    expect(places("DE-BY")).toEqual(["DE", "DE-BY"]);
    expect(places("DE-BE", "AT", "DE-BY", "DE-BY")).toEqual(["DE", "DE-BY", "DE-BE", "AT"]);
    expect(places("DE-BY", "AT", "AT")).toEqual(["AT", "DE", "DE-BY"]);
    expect(places("CH-ZH", null, "LU", "CH", "AT-9", "CH-ZH")).toEqual(["CH", "CH-ZH", "AT", "AT-9", "LU"]);
    expect(places(null)).toEqual([]);
    expect(places()).toEqual([]);
  });

  it("have a rarity, where Germany is the sum of its states", () => {
    const species = named("Turdus merula");
    const states = country.areas.filter(({ id }) => id.startsWith("DE-"));
    expect(states).toHaveLength(16);
    expect(viewOf("DE").records[species]).toBe(states.reduce((sum, { id }) => sum + viewOf(id).records[species]!, 0));
    expect(viewOf("DE").totals.records).toBeLessThan(viewOf("CE").totals.records);
  });

  it("are drawn for pretend finds from where the species is reported", () => {
    const species = named("Haliaeetus albicilla");
    for (const share of [0, 0.3, 0.6, 0.999999]) expect(viewOf(somewhere(country, species, () => share)).records[species]).toBeGreaterThan(0);
  });

  it("are pretended for every species where it is reported most", () => {
    const finds = everyFind(country, "2026-12-30");
    expect(finds).toHaveLength(viewOf("CE").totals.species);
    expect(new Set(finds.map(({ taxon }) => taxon)).size).toBe(finds.length);
    const species = named("Turdus merula");
    const { area } = finds.find(({ taxon }) => taxon === taxa.id[species])!;
    expect(viewOf(area!).records[species]).toBe(Math.max(...country.regions.map(({ id }) => viewOf(id).records[species]!)));
  });
});

describe("the finds by time and place", () => {
  const find = (name: string, on: string | null, area: string | null, observation: number) => ({ taxon: taxa.id[named(name)]!, on, area, observation });
  const finds = [
    find("Turdus merula", "2024-05-01", "DE-BY", 1),
    find("Quercus robur", "2026-03-02", "AT-7", 2),
    find("Turdus merula", "2026-03-09", "DE-BE", 3),
    find("Parus major", "2026-01-05", "DE-BY", 4),
    find("Vulpes vulpes", null, null, 5),
    find("Cyanistes caeruleus", "2025-07-01", "DE", 6),
  ];
  type Listed = { key: string | null; species: number[] };
  const plain = (sections: (Listed & { parts: Listed[] })[]) => {
    const one = ({ key, species }: Listed) => [key, species.map((taxon) => taxa.name[taxon])];
    return sections.map((section) => [...one(section), section.parts.map(one)]);
  };

  it("stand in the month of their last observation, the last ones first", () => {
    expect(plain(timesOf(country, ROOT, finds))).toEqual([
      ["2026", ["Turdus merula", "Quercus robur", "Parus major"], [["2026-03", ["Turdus merula", "Quercus robur"]], ["2026-01", ["Parus major"]]]],
      ["2025", ["Cyanistes caeruleus"], [["2025-07", ["Cyanistes caeruleus"]]]],
      [null, ["Vulpes vulpes"], []],
    ]);
  });

  it("stand in every place where they were observed", () => {
    expect(plain(sitesOf(country, ROOT, finds))).toEqual([
      ["DE", ["Turdus merula", "Parus major", "Cyanistes caeruleus"], [
        ["DE-BY", ["Parus major", "Turdus merula"]], ["DE-BE", ["Turdus merula"]], [null, ["Cyanistes caeruleus"]],
      ]],
      ["AT", ["Quercus robur"], [["AT-7", ["Quercus robur"]]]],
      [null, ["Vulpes vulpes"], []],
    ]);
  });

  it("are only those of the open group", () => {
    expect(plain(timesOf(country, named("Turdus"), finds)).map(([key]) => key)).toEqual(["2026"]);
    expect(plain(sitesOf(country, named("Plantae"), finds)).map(([key]) => key)).toEqual(["AT"]);
    expect(timesOf(country, named("Fungi"), finds)).toEqual([]);
  });

  it("have the icon of the next level below the open group", () => {
    const mark = (group: number) => taxa.name[markOf(country, group, named("Turdus merula"))];
    expect([ROOT, named("Animalia"), named("Chordata"), named("Aves"), named("Passeriformes"), named("Turdidae"), named("Turdus")].map(mark))
      .toEqual(["Animalia", "Chordata", "Aves", "Passeriformes", "Turdidae", "Turdus", "Turdus"]);
  });
});

describe("the finds by rarity", () => {
  const view = viewOf("CE");
  const found = new Map<number, number>();
  for (const name of ["Anas platyrhynchos", "Crex crex", "Canis lupus", "Parus major", "Lynx lynx", "Quercus robur"]) {
    for (let at = named(name); at >= 0; at = taxa.parent[at]!) found.set(at, (found.get(at) ?? 0) + 1);
  }
  const plain = (group: number) => raritiesOf(country, view, group, found).map(({ key, species }) => [key, species.map((taxon) => taxa.name[taxon])]);

  it("stand in their tiers, the rarest first, without empty ones", () => {
    const [legendary, epic, rare, common, ...rest] = plain(ROOT);
    expect([legendary, epic, rare]).toEqual([["legendary", ["Crex crex"]], ["epic", ["Lynx lynx"]], ["rare", ["Canis lupus"]]]);
    expect(common![0]).toBe("common");
    expect([...common![1]!].sort()).toEqual(["Anas platyrhynchos", "Parus major", "Quercus robur"]);
    expect(rest).toEqual([]);
  });

  it("are ordered by the number of records within a kingdom", () => {
    const birds = raritiesOf(country, view, named("Aves"), found).flatMap(({ species }) => species);
    expect(birds).toHaveLength(3);
    const records = birds.map((taxon) => view.records[taxon]!);
    expect(records).toEqual([...records].sort((a, b) => a - b));
  });

  it("are only those of the open group", () => {
    expect(plain(named("Mammalia"))).toEqual([["epic", ["Lynx lynx"]], ["rare", ["Canis lupus"]]]);
    expect(plain(named("Fungi"))).toEqual([]);
  });
});
