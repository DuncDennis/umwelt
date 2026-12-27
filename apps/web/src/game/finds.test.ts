import { describe, expect, it } from "vitest";
import { STORY, TREES, matches, play } from "@umwelt/game-core";
import { KINGDOMS, indexCountry, viewArea, type AreaView } from "../data/country";
import { pathOf, tiersOf, toFind, walk, type SavedFind } from "./finds";
import { PLACES, merge, readObservations, toSaved, type Observation } from "./inaturalist";
import raw from "../../public/data/DE.json?raw";

const country = indexCountry(JSON.parse(raw), KINGDOMS);
const views = new Map<string, AreaView>();
const viewOf = (area: string) => {
  if (!views.has(area)) views.set(area, viewArea(country, area));
  return views.get(area)!;
};
const { taxa } = country.file;
const named = (name: string) => taxa.name.indexOf(name);
const saved = (name: string, more: Partial<SavedFind> = {}): SavedFind => ({
  taxon: taxa.id[named(name)]!, on: "2026-12-27", from: "practice", area: "DE-BY", status: "counts", ...more,
});

describe("the story", () => {
  const goals = STORY.flatMap((chapter) => chapter.goals);

  it("names the right taxa", () => {
    const expected: Record<string, string> = {
      birch: "Betula pendula", beech: "Fagus sylvatica", conifer: "Pinopsida", daisy: "Bellis perennis",
      nettle: "Urtica dioica", moss: "Bryophyta", "orange-lichen": "Xanthoria parietina", mushroom: "Agaricomycetes",
      blackbird: "Turdus merula", snail: "Gastropoda", spider: "Araneae", insect: "Insecta", "great-tit": "Parus major",
      mallard: "Anas platyrhynchos", ladybird: "Coccinella septempunctata", bumblebee: "Bombus", butterfly: "Lepidoptera",
      mammal: "Mammalia", fern: "Polypodiopsida",
    };
    for (const [id, name] of Object.entries(expected)) {
      expect(goals.find((goal) => goal.id === id)!.within, id).toEqual([taxa.id[named(name)]]);
    }
    for (const tree of TREES) expect(taxa.rank[country.positionOf.get(tree)!]).toBe(country.file.ranks.indexOf("genus"));
  });

  it("can be finished in every state", () => {
    for (const { id: area } of country.areas.slice(1)) {
      const view = viewOf(area);
      const reached = new Map(goals.map(({ id }) => [id, new Set<number>()]));
      for (let species = country.firstSpecies; species < country.size; species++) {
        if (!view.records[species]) continue;
        const find = toFind(country, viewOf, { taxon: taxa.id[species]!, on: "", from: "practice", area, status: "counts" });
        for (const goal of goals) {
          const taxon = matches(goal, find);
          if (taxon !== null) reached.get(goal.id)!.add(taxon);
        }
      }
      for (const { id, count } of goals) expect(reached.get(id)!.size, `${area} ${id}`).toBeGreaterThanOrEqual(count);
    }
  });

  it("starts with trees", () => {
    const first = ["Betula pendula", "Fagus sylvatica", "Picea abies", "Quercus robur", "Acer platanoides"];
    const journey = play(first.map((name) => toFind(country, viewOf, saved(name))));
    expect(journey.chapter).toBe(1);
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

describe("iNaturalist observations", () => {
  const observation = (id: number, name: string, more: Partial<Observation> = {}): Observation => ({
    id, observed_on: "2026-12-27", quality_grade: "research", taxon: { id: taxa.id[named(name)]!, ancestry: null }, ...more,
  });
  const today = "2026-12-27";

  it("sorts them by what they are worth", () => {
    const status = (more: Partial<Observation>) => toSaved(country, observation(1, "Turdus merula", more), null, today)?.status;
    expect(status({})).toBe("counts");
    expect(status({ quality_grade: "needs_id" })).toBe("waiting");
    expect(status({ observed_on: "2026-12-26" })).toBe("before");
    expect(status({ quality_grade: "casual" })).toBeUndefined();
    expect(status({ taxon: null })).toBeUndefined();
  });

  it("ignores kingdoms that are not in play", () => {
    expect(viewOf("DE").records[named("Fuligo septica")]).toBe(0);
    expect(toSaved(country, observation(1, "Fuligo septica", {
      taxon: { id: taxa.id[named("Fuligo septica")]!, ancestry: "48460/47686" },
    }), null, today)).toBeNull();
  });

  it("uses the closest taxon that is known", () => {
    const subspecies = { id: 999999999, ancestry: "48460/1/2/355675/3/7251/15977/12705/12716" };
    expect(toSaved(country, observation(1, "Turdus merula", { taxon: subspecies }), null, today)!.taxon).toBe(12716);
    expect(pathOf(country, named("Aves")).filter((step) => step !== null)).toHaveLength(3);
  });

  it("reads all pages, marks what is from the player's state and pauses between requests", async () => {
    const full = Array.from({ length: 200 }, (_, i) => observation(i + 10, "Parus major"));
    const urls: string[] = [];
    let pauses = 0;
    const get = async (url: string) => {
      urls.push(url);
      const page = new URL(url).searchParams;
      const home = page.get("place_id") === String(PLACES["DE-BY"]);
      return Response.json(home ? [observation(1, "Turdus merula")] : page.get("page") === "1" ? full : [observation(1, "Turdus merula")]);
    };
    const { finds, complete } = await readObservations(country, "some one", "DE-BY", today, get, async () => void pauses++);
    expect(urls).toHaveLength(3);
    expect(urls[0]).toContain("/observations/some%20one.json?");
    expect(pauses).toBe(2);
    expect(complete).toBe(true);
    expect(finds).toHaveLength(201);
    expect(finds.filter(({ area }) => area === "DE-BY").map(({ observation: id }) => id)).toEqual([1]);
  });

  it("fails when iNaturalist refuses", async () => {
    const get = async () => new Response("", { status: 404 });
    await expect(readObservations(country, "nobody", "DE-BY", today, get, async () => {})).rejects.toThrow("404");
  });

  it("keeps practice, moves confirmed finds to the end and drops deleted ones", () => {
    const inat = (id: number, status: SavedFind["status"]) =>
      saved("Turdus merula", { from: "inaturalist", observation: id, status });
    const old = [inat(1, "waiting"), saved("Parus major"), inat(2, "counts"), inat(3, "counts")];
    const next = merge(old, { finds: [inat(1, "counts"), inat(2, "counts"), inat(4, "waiting")], complete: true });
    expect(next.finds.map(({ observation: id }) => id)).toEqual([undefined, 2, 4, 1]);
    expect(next.counting).toBe(1);
    expect(merge(old, { finds: [], complete: false })).toEqual({ finds: old, counting: 0 });
  });

  it("learns the state of a find after the player moved there", () => {
    const old = saved("Turdus merula", { from: "inaturalist", observation: 1, area: null });
    expect(merge([old], { finds: [{ ...old, area: "DE-BE" }], complete: true })).toEqual({ finds: [{ ...old, area: "DE-BE" }], counting: 0 });
  });
});
