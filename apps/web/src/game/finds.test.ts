import { describe, expect, it } from "vitest";
import { ENOUGH, LEVELS, NEWCOMERS, SEASONS, TREES, matches, play, type Goal } from "@umwelt/game-core";
import { KINGDOMS, indexCountry, isSpecies, viewArea, type AreaView } from "../data/country";
import { pathOf, placesOf, somewhere, tiersOf, toFind, walk, type SavedFind } from "./finds";
import { UnknownPlayer, newlyConfirmed, readRecords, toSaved, type Observation } from "./inaturalist";
import raw from "../../public/data/CE.json?raw";
import PLACES from "../data/place-ids.json";

const country = indexCountry(JSON.parse(raw), KINGDOMS);
const views = new Map<string, AreaView>();
const viewOf = (area: string) => {
  if (!views.has(area)) views.set(area, viewArea(country, area));
  return views.get(area)!;
};
const { taxa } = country.file;
const named = (name: string) => taxa.name.indexOf(name);
const saved = (name: string, more: Partial<SavedFind> = {}): SavedFind => ({
  taxon: taxa.id[named(name)]!, on: "2026-12-27", area: "DE-BY", confirmed: true, ...more,
});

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
      const find = toFind(country, viewOf, { taxon: taxa.id[species]!, on: null, area, confirmed: true });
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
    const journey = play(first.map((name) => toFind(country, viewOf, saved(name))));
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

const DAY = 24 * 3_600_000;
const NOW = Date.parse("2026-12-27T12:00:00Z");

const observation = (id: number, name: string, more: Partial<Observation> = {}): Observation => ({
  id, observed_on: "2019-05-01", updated_at: "2026-12-20T10:00:00+01:00", quality_grade: "research",
  taxon: { id: taxa.id[named(name)]!, name, rank_level: 10, ancestor_ids: [] }, place_ids: [7207, PLACES.areas["DE-BY"]],
  place_guess: "Isar, München", obscured: false, photos: [], ...more,
});

/** Answers like iNaturalist for one player whose records the test can change. */
function site(records: Observation[]) {
  const urls: URL[] = [];
  const connection = {
    now: () => NOW,
    onProgress: () => {},
    get: async (url: string) => {
      const asked = new URL(url);
      urls.push(asked);
      const query = asked.searchParams;
      if (query.get("user_id") !== "some one") return Response.json({ error: "Unknown user_id" }, { status: 422 });
      const since = Date.parse(query.get("updated_since") ?? "1970-01-01");
      const hits = records
        .filter((one) => one.id > Number(query.get("id_above") ?? 0) && Date.parse(one.updated_at) >= since)
        .sort((a, b) => a.id - b.id);
      return Response.json({ total_results: hits.length, results: hits.slice(0, Number(query.get("per_page"))) });
    },
  };
  return { connection, urls };
}

describe("iNaturalist observations", () => {
  it("count from the whole history, once they are confirmed", () => {
    const of = (more: Partial<Observation>) => toSaved(country, observation(1, "Turdus merula", more));
    expect(of({ observed_on: "1998-05-01" })).toEqual({
      taxon: 12716, on: "1998-05-01", observation: 1, area: "DE-BY", confirmed: true, place: "Isar, München", photos: [],
    });
    expect(of({ observed_on: null })).toMatchObject({ on: null, confirmed: true });
    expect(of({ quality_grade: "needs_id" })!.confirmed).toBe(false);
    expect(of({ place_ids: [7207] })!.area).toBe("DE");
    expect(of({ quality_grade: "casual" })).toBeNull();
    expect(of({ taxon: null })).toBeNull();
  });

  it("keep the public place and the photos with their licences", () => {
    const of = (more: Partial<Observation>) => toSaved(country, observation(1, "Turdus merula", more))!;
    const url = "https://inaturalist-open-data.s3.amazonaws.com/photos/1/square.jpg";
    expect(of({ photos: [{ url, license_code: "cc-by-nc" }, { url, license_code: null }, { url: null, license_code: null }] }).photos)
      .toEqual([{ url, licence: "CC BY-NC" }, { url, licence: null }]);
    expect(of({ place_guess: "Bayern, DE", obscured: true })).toMatchObject({ place: "Bayern, DE", rough: true });
    expect(of({ place_guess: null })).not.toHaveProperty("place");
  });

  it("ignores kingdoms that are not on the map", () => {
    expect(toSaved(country, observation(1, "Turdus merula", {
      taxon: { id: 999999997, name: "Fuligo septica", rank_level: 10, ancestor_ids: [48460, 47686] },
    }))).toBeNull();
  });

  it("know the region of a find, also outside Germany", () => {
    expect(toSaved(country, observation(1, "Turdus merula", { place_ids: [97391, 8057] }))).toMatchObject({ area: "AT" });
    expect(toSaved(country, observation(1, "Turdus merula", { place_ids: [97391, 7236, 12678] }))).toMatchObject({ area: "CH-ZH" });
    expect(toSaved(country, observation(1, "Turdus merula", { place_ids: [8147] }))).toMatchObject({ area: "LU" });
    expect(toSaved(country, observation(1, "Turdus merula", { place_ids: [97391] }))).toMatchObject({ area: null });
    expect(Object.keys(PLACES.areas).sort()).toEqual(country.regions.map(({ id }) => id).sort());
    expect(Object.keys(PLACES.countries).sort()).toEqual(country.countries.map(({ id }) => id).sort());
  });

  it("uses the closest taxon that is known", () => {
    const subspecies = { id: 999999999, name: "Turdus merula novus", rank_level: 5, ancestor_ids: [48460, 1, 2, 355675, 3, 7251, 15977, 12705, 12716, 999999999] };
    expect(toSaved(country, observation(1, "Turdus merula", { taxon: subspecies }))).toMatchObject({ taxon: 12716 });
    expect(toSaved(country, observation(1, "Turdus merula", { taxon: subspecies }))).not.toHaveProperty("unlisted");
    expect(pathOf(country, named("Aves")).filter((step) => step !== null)).toHaveLength(3);
  });
});

describe("what a record unlocks", () => {
  const thrushes = taxa.id[named("Turdus")]!;
  const unlockedBy = (taxon: Observation["taxon"]) =>
    play([toFind(country, viewOf, toSaved(country, observation(1, "Turdus merula", { taxon }))!)]).unlocked;

  it("is nothing when only the group is known", () => {
    expect(unlockedBy({ id: thrushes, name: "Turdus", rank_level: 20, ancestor_ids: [1] }).size).toBe(0);
    // A species complex is not a species yet.
    expect(unlockedBy({ id: 999999998, name: "Turdus merula", rank_level: 11, ancestor_ids: [1, thrushes] }).size).toBe(0);
  });

  it("is nothing when the species is not on the map", () => {
    const stranger = { id: 999999999, name: "Turdus novus", rank_level: 10, ancestor_ids: [1, thrushes, 999999999] };
    expect(toSaved(country, observation(1, "Turdus merula", { taxon: stranger }))).toMatchObject({ taxon: thrushes, unlisted: "Turdus novus" });
    expect(unlockedBy(stranger).size).toBe(0);
  });
});

describe("reading a player's records", () => {
  const many = () => Array.from({ length: 450 }, (_, i) => observation(i + 1, "Parus major"));

  it("reads all pages, however many", async () => {
    const { connection, urls } = site(many());
    const steps: number[][] = [];
    const { finds, readAt, changed } = await readRecords(country, "some one", null, {
      ...connection, onProgress: (done, all) => void steps.push([done, all]),
    });
    expect(finds.map(({ observation: id }) => id)).toEqual(many().map(({ id }) => id));
    expect({ readAt, changed }).toEqual({ readAt: NOW, changed: "2026-12-20T10:00:00+01:00" });
    expect(urls.map(({ searchParams }) => searchParams.get("id_above"))).toEqual([null, "200", "400"]);
    expect(urls[0]!.searchParams.get("taxon_id")).toBe("1,47170,47126");
    expect(urls[0]!.searchParams.get("place_id")!.split(",")).toHaveLength(10);
    expect(steps).toEqual([[200, 450], [400, 450], [450, 450]]);
  });

  it("asks a known player only for changes", async () => {
    const records = many();
    const old = await readRecords(country, "some one", null, site(records).connection);
    records[4] = observation(5, "Turdus merula", { updated_at: "2026-12-27T09:00:00Z" });
    records.push(observation(451, "Cyanistes caeruleus", { updated_at: "2026-12-27T10:00:00Z" }));
    const { connection, urls } = site(records);
    const next = await readRecords(country, "some one", old, connection);
    expect(urls.map(({ searchParams }) => searchParams.get("per_page"))).toEqual(["200", "200", "200", "1"]);
    expect(next.changed).toBe("2026-12-27T10:00:00Z");
    expect(next).toMatchObject(await readRecords(country, "some one", null, site(records).connection));
    expect(newlyConfirmed(country, old.finds, next.finds).map(({ observation: id }) => id)).toEqual([5, 451]);
  });

  it("notices records that were deleted or no longer qualify", async () => {
    const records = many();
    const old = await readRecords(country, "some one", null, site(records).connection);
    records.splice(10, 1);
    const next = await readRecords(country, "some one", old, site(records).connection);
    expect(next.finds).toHaveLength(449);
    expect(next.finds.some(({ observation: id }) => id === 11)).toBe(false);
  });

  it("reads everything again after a week, or for another player", async () => {
    const { connection, urls } = site([observation(1, "Parus major")]);
    const old = await readRecords(country, "some one", null, connection);
    urls.length = 0;
    await readRecords(country, "some one", { ...old, readAt: NOW - 8 * DAY }, connection);
    await readRecords(country, "some one", { ...old, login: "other" }, connection);
    expect(urls.map(({ searchParams }) => searchParams.has("updated_since"))).toEqual([false, false]);
  });

  it("tells an unknown player from a failure", async () => {
    const { connection } = site([]);
    await expect(readRecords(country, "nobody", null, connection)).rejects.toThrow(UnknownPlayer);
    const refuse = { ...connection, get: async () => new Response("", { status: 429 }) };
    await expect(readRecords(country, "some one", null, refuse)).rejects.toThrow("429");
  });

  it("celebrates only what is confirmed for the first time", () => {
    const at = (id: number, more: Partial<SavedFind> = {}) => saved("Turdus merula", { observation: id, ...more });
    const old = [at(1, { confirmed: false }), at(2), at(3)];
    const now = [at(1), at(2), at(3, { taxon: 13094 }), at(4), at(5, { confirmed: false }), at(6, { taxon: 3 }), at(7, { taxon: 3, unlisted: "Avis nova" })];
    expect(newlyConfirmed(country, old, now).map(({ observation: id }) => id)).toEqual([1, 3, 4]);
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
