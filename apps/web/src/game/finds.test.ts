import { describe, expect, it } from "vitest";
import { ENOUGH, LEVELS, NEWCOMERS, SEASONS, TREES, matches, play, type Goal } from "@umwelt/game-core";
import { KINGDOMS, ROOT, indexCountry, isSpecies, viewsOf } from "../data/country";
import { branchesOf, pathOf, placesOf, somewhere, tiersOf, toFind, walk } from "./finds";
import raw from "../../public/data/CE.json?raw";

const country = indexCountry(JSON.parse(raw), KINGDOMS);
const viewOf = viewsOf(country);
const { taxa } = country.file;
const named = (name: string) => taxa.name.indexOf(name);

describe("the levels and the seasons", () => {
  const goals = [...LEVELS.flatMap((level) => level.goals), ...SEASONS];

  it("name taxa that are on the map", () => {
    for (const { id, within, except = [] } of goals) {
      for (const taxon of [...within, ...except]) expect(taxon === 0 || country.positionOf.has(taxon), `${id} ${taxon}`).toBe(true);
    }
  });

  it("name the right taxa", () => {
    const names = (ids: readonly number[]) => ids.map((id) => taxa.name[country.positionOf.get(id)!]);
    const expected: Record<string, string[]> = {
      conifer: ["Pinus", "Picea", "Abies", "Larix", "Pseudotsuga", "Taxus"],
      shrubs: ["Corylus", "Crataegus", "Sambucus", "Prunus", "Cornus", "Euonymus", "Rosa", "Viburnum", "Ligustrum", "Berberis", "Frangula", "Rhamnus", "Lonicera", "Ilex", "Hedera"],
      composites: ["Asteraceae"], mints: ["Lamiaceae"], "spore-plants": ["Bryophyta", "Marchantiophyta", "Polypodiopsida"],
      "plant-families": ["Magnoliopsida", "Liliopsida"], songbirds: ["Passeriformes"], "bird-orders": ["Aves"],
      swimmers: ["Anseriformes", "Podicipediformes", "Suliformes", "Gruiformes", "Charadriiformes", "Pelecaniformes", "Alcedinidae"],
      lichens: ["Lecanoromycetes"], brackets: ["Polyporales", "Hymenochaetales"], mushrooms: ["Agaricales", "Boletales", "Russulales"],
      "fungus-families": ["Fungi"], spiders: ["Araneae"], snails: ["Gastropoda"], "many-legs": ["Isopoda", "Diplopoda", "Chilopoda"],
      spineless: ["Animalia"], beetles: ["Coleoptera"], moths: ["Lepidoptera"], wasps: ["Hymenoptera"], "insect-orders": ["Insecta"],
      dragonflies: ["Odonata"], amphibians: ["Amphibia"], hoverflies: ["Syrphidae"], ladybirds: ["Coccinellidae"], mammals: ["Mammalia"],
      bees: ["Apidae", "Andrenidae", "Megachilidae", "Halictidae", "Colletidae", "Melittidae"],
      "plant-parasites": ["Cynipidae", "Cecidomyiidae", "Eriophyidae", "Pucciniales", "Erysiphaceae", "Rhytisma"],
      waterside: [
        "Alnus", "Phragmites", "Typha", "Iris", "Caltha", "Nymphaea", "Nuphar", "Lythrum", "Filipendula", "Petasites", "Butomus",
        "Sagittaria", "Mentha", "Lycopus", "Eupatorium", "Lemna", "Hydrocharis", "Sparganium", "Hottonia", "Menyanthes", "Stratiotes", "Potamogeton",
      ],
      "winter-birds": ["Aves"], "autumn-mushrooms": ["Agaricomycetes"],
      "early-bloomers": [
        "Anemonoides", "Ficaria", "Corydalis", "Pulmonaria", "Galanthus", "Leucojum", "Tussilago", "Viola", "Primula",
        "Gagea", "Scilla", "Hepatica", "Petasites", "Adoxa", "Lathraea", "Chrysosplenium", "Caltha",
      ],
      "summer-butterflies": ["Papilionidae", "Pieridae", "Nymphalidae", "Lycaenidae", "Hesperiidae", "Riodinidae"],
    };
    for (const [id, wanted] of Object.entries(expected)) expect(names(goals.find((goal) => goal.id === id)!.within), id).toEqual(wanted);
    for (const tree of TREES) expect(taxa.rank[country.positionOf.get(tree)!]).toBe(country.file.ranks.indexOf("genus"));
    for (const newcomer of NEWCOMERS) expect(isSpecies(country, country.positionOf.get(newcomer)!)).toBe(true);
  });

  /** The taxa that fill each goal when every species recorded in the area is found there. */
  const reachedIn = (area: string) => {
    const view = viewOf(area);
    const reached = new Map(goals.map(({ id }) => [id, new Set<number>()]));
    for (let species = country.firstSpecies; species < country.size; species++) {
      if (!view.records[species]) continue;
      const find = toFind(country, viewOf, { taxon: taxa.id[species]!, on: null, area });
      for (const goal of goals) {
        const taxon = matches(goal, find);
        if (taxon !== null) reached.get(goal.id)!.add(taxon);
      }
    }
    return ({ id, count }: Goal) => reached.get(id)!.size >= count;
  };

  it("can be finished in every region, except in three with very few records", () => {
    const stuck = country.regions.filter(({ id }) => {
      const possible = reachedIn(id);
      return LEVELS.some((level) => level.goals.filter(possible).length < ENOUGH);
    });
    expect(stuck.map(({ name }) => name)).toEqual(["Appenzell Innerrhoden", "Koroška", "Zasavska"]);
  }, 30_000);

  it("have seasons that can be finished in every country", () => {
    for (const { id } of country.countries) expect(SEASONS.filter((season) => !reachedIn(id)(season)), id).toEqual([]);
  });

  it("start with trees and shrubs", () => {
    const first = ["Fagus sylvatica", "Picea abies", "Hedera helix"];
    const journey = play(first.map((name) => toFind(country, viewOf, { taxon: taxa.id[named(name)]!, on: "2026-12-27", area: "DE-BY" })));
    expect(journey.level).toBe(1);
  });
});

describe("rarity on two levels", () => {
  it("can differ between the country and a state", () => {
    const eagle = named("Haliaeetus albicilla");
    expect(tiersOf(country, viewOf, eagle, "DE-MV")).toEqual({ country: "uncommon", state: "common", typical: true });
    expect(tiersOf(country, viewOf, eagle, null)).toEqual({ country: "uncommon", state: null, typical: false });
  });
  it("does not exist above species", () => {
    expect(tiersOf(country, viewOf, named("Aves"), "DE-BY").country).toBeNull();
  });
});

describe("a practice walk", () => {
  it("draws different species that live in the state", () => {
    let seed = 1;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const drawn = walk(country, viewOf("DE-HB"), 40, random);
    expect(new Set(drawn).size).toBe(40);
    expect(drawn.every((species) => viewOf("DE-HB").records[species]! > 0)).toBe(true);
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
});
