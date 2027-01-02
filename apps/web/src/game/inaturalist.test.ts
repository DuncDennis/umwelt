import { describe, expect, it } from "vitest";
import { KINGDOMS, indexCountry } from "../data/country";
import { checked, fromOldRecords, type OldRecords } from "./accounts";
import type { SavedFind } from "./finds";
import { UnknownPlayer, newFinds, readPlayer, readRecords, toSaved, type Observation, type Records } from "./inaturalist";
import raw from "../../public/data/CE.json?raw";
import PLACES from "../data/place-ids.json";

const country = indexCountry(JSON.parse(raw), KINGDOMS);
const { taxa } = country.file;
const idOf = (name: string) => taxa.id[taxa.name.indexOf(name)]!;
const THRUSHES = idOf("Turdus");

const DAY = 24 * 3_600_000;
const NOW = Date.parse("2026-12-27T12:00:00Z");
const PLAYER = { login: "Some_One", icon_url: "https://static.example/1.png" };

const observation = (id: number, name: string, more: Partial<Observation> = {}): Observation => ({
  id, observed_on: "2019-05-01", updated_at: "2026-12-20T10:00:00+01:00",
  taxon: { id: idOf(name), name, ancestor_ids: [] }, location: null, place_ids: [7207, PLACES.areas["DE-BY"]],
  place_guess: "Isar, München", obscured: false, photos: [], sounds: [], user: PLAYER, ...more,
});
const stranger = { id: 999999999, name: "Turdus novus", ancestor_ids: [1, THRUSHES, 999999999] };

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
      // Without the filters, the player has an observation that does not count.
      if (!query.has("quality_grade")) return Response.json({ total_results: 1, results: [{ id: 1, user: PLAYER }] });
      const since = Date.parse(query.get("updated_since") ?? "1970-01-01");
      const hits = records
        .filter((one) => one.id > Number(query.get("id_above") ?? 0) && Date.parse(one.updated_at) >= since)
        .sort((a, b) => a.id - b.id);
      return Response.json({ total_results: hits.length, results: hits.slice(0, Number(query.get("per_page"))) });
    },
  };
  return { connection, urls };
}
const read = async (records: Observation[], old: Records | null = null) => (await readRecords(country, "some one", old, site(records).connection)).records;

describe("looking up a player", () => {
  const answer = (body: object, status = 200) => async () => Response.json(body, { status });
  it("gives the name as iNaturalist writes it", async () => expect(await readPlayer("some_one", answer({ results: [PLAYER] }))).toEqual(PLAYER));
  it("tells an unknown name from a failure", async () => {
    await expect(readPlayer("nobody", answer({}, 404))).rejects.toThrow(UnknownPlayer);
    await expect(readPlayer("some_one", answer({}, 500))).rejects.not.toThrow(UnknownPlayer);
  });
  it("does not take a number for the id of somebody", async () => await expect(readPlayer("1", answer({ results: [PLAYER] }))).rejects.toThrow(UnknownPlayer));
});

describe("iNaturalist observations", () => {
  const of = (more: Partial<Observation>) => toSaved(country, observation(1, "Turdus merula", more));

  it("count from the whole history", () => {
    expect(of({ observed_on: "1998-05-01" })).toEqual({ taxon: 12716, on: "1998-05-01", observation: 1, area: "DE-BY", place: "Isar, München", photos: [] });
    expect(of({ observed_on: null })).toMatchObject({ on: null });
  });

  it("keep the public place and the photos with their licences", () => {
    const url = "https://inaturalist-open-data.s3.amazonaws.com/photos/1/square.jpg";
    expect(of({ photos: [{ url, license_code: "cc-by-nc" }, { url, license_code: null }, { url: null, license_code: null }] })!.photos)
      .toEqual([{ url, licence: "CC BY-NC" }, { url, licence: null }]);
    expect(of({ place_guess: "Bayern, DE", obscured: true })).toMatchObject({ place: "Bayern, DE", rough: true });
    expect(of({ place_guess: null })).not.toHaveProperty("place");
  });

  it("keep the coordinates that are public", () => {
    expect(of({ location: "48.1,11.5" })).toMatchObject({ spot: [48.1, 11.5] });
    for (const location of [null, "", "48.1"]) expect(of({ location })).not.toHaveProperty("spot");
  });

  it("keep the recordings that can be played", () => {
    const file_url = "https://static.inaturalist.org/sounds/1.m4a?1";
    const sound = { file_url, license_code: "cc-by-nc", hidden: false };
    expect(of({ sounds: [sound, { ...sound, license_code: null }, { ...sound, file_url: null }, { ...sound, hidden: true }] })!.sounds)
      .toEqual([{ url: file_url, licence: "CC BY-NC" }, { url: file_url, licence: null }]);
    expect(of({ sounds: [{ ...sound, file_url: null }] })).not.toHaveProperty("sounds");
  });

  it("know their region, also outside Germany", () => {
    expect(of({ place_ids: [7207] })).toMatchObject({ area: "DE" });
    expect(of({ place_ids: [97391, 8057] })).toMatchObject({ area: "AT" });
    expect(of({ place_ids: [97391, 7236, 12678] })).toMatchObject({ area: "CH-ZH" });
    expect(of({ place_ids: [8147] })).toMatchObject({ area: "LU" });
    expect(of({ place_ids: [97391] })).toMatchObject({ area: null });
    expect(Object.keys(PLACES.areas).sort()).toEqual(country.regions.map(({ id }) => id).sort());
    expect(Object.keys(PLACES.countries).sort()).toEqual(country.countries.map(({ id }) => id).sort());
  });

  it("count subspecies as their species, and nothing that is not on the map", () => {
    const subspecies = { id: 999999999, name: "Turdus merula novus", ancestor_ids: [48460, 1, 2, 355675, 3, 7251, 15977, 12705, 12716, 999999999] };
    expect(of({ taxon: subspecies })).toMatchObject({ taxon: 12716 });
    expect(of({ taxon: stranger })).toBeNull();
    expect(of({ taxon: { id: 999999997, name: "Bacterium", ancestor_ids: [48460, 47686] } })).toBeNull();
  });
});

describe("reading a player's records", () => {
  const many = () => Array.from({ length: 450 }, (_, i) => observation(i + 1, "Parus major"));

  it("reads all pages, however many, and who the player is", async () => {
    const { connection, urls } = site(many());
    const steps: number[][] = [];
    const { player, records: { finds, readAt, changed } } = await readRecords(country, "some one", null, {
      ...connection, onProgress: (done, all) => void steps.push([done, all]),
    });
    expect(player).toEqual(PLAYER);
    expect(finds.map(({ observation: id }) => id)).toEqual(many().map(({ id }) => id));
    expect({ readAt, changed }).toEqual({ readAt: NOW, changed: "2026-12-20T10:00:00+01:00" });
    expect(urls.map(({ searchParams }) => searchParams.get("id_above"))).toEqual([null, "200", "400"]);
    expect(steps).toEqual([[200, 450], [400, 450], [450, 450]]);
  });

  it("asks only for confirmed species in play in Central Europe", async () => {
    const { connection, urls } = site(many());
    await readRecords(country, "some one", await read(many()), connection);
    for (const { searchParams } of urls) {
      expect(Object.fromEntries(searchParams)).toMatchObject({ quality_grade: "research", hrank: "species", taxon_id: "1,47170,47126" });
      expect(searchParams.get("place_id")!.split(",")).toHaveLength(10);
    }
  });

  it("asks a known player only for changes", async () => {
    const records = many();
    records[7] = observation(8, "Turdus merula", { taxon: stranger });
    const old = await read(records);
    expect(old.others).toEqual([{ taxon: 999999999, name: "Turdus novus", groups: [1, THRUSHES], on: "2019-05-01", observation: 8, area: "DE-BY" }]);
    records[4] = observation(5, "Turdus merula", { updated_at: "2026-12-27T09:00:00Z" });
    records[7] = observation(8, "Turdus merula", { updated_at: "2026-12-27T09:30:00Z" });
    records.push(observation(451, "Cyanistes caeruleus", { updated_at: "2026-12-27T10:00:00Z" }));
    const { connection, urls } = site(records);
    const { player, records: next } = await readRecords(country, "some one", old, connection);
    expect(urls.map(({ searchParams }) => searchParams.get("per_page"))).toEqual(["200", "200", "200", "1"]);
    expect(player).toEqual(PLAYER);
    expect(next.changed).toBe("2026-12-27T10:00:00Z");
    expect(next).toEqual(await read(records));
    expect(newFinds(old.finds, next.finds).map(({ observation: id }) => id)).toEqual([5, 8, 451]);
  });

  it("notices records that were deleted or no longer qualify", async () => {
    const records = many();
    records.push(observation(451, "Turdus merula", { taxon: stranger }));
    const old = await read(records);
    records.splice(10, 1);
    expect((await read(records, old)).finds.map(({ observation: id }) => id)).not.toContain(11);
    records.pop();
    expect(await read(records, old)).toMatchObject({ others: [], finds: { length: 449 } });
  });

  it("reads everything again after a week", async () => {
    const { connection, urls } = site([observation(1, "Parus major")]);
    await readRecords(country, "some one", { ...(await read([observation(1, "Parus major")])), readAt: NOW - 8 * DAY }, connection);
    expect(urls.map(({ searchParams }) => searchParams.has("updated_since"))).toEqual([false]);
  });

  it("knows a player without any record that counts", async () => {
    const { player, records } = await readRecords(country, "some one", null, site([]).connection);
    expect(player).toEqual(PLAYER);
    expect(records).toMatchObject({ finds: [], others: [], changed: null });
  });

  it("tells an unknown player from a failure", async () => {
    const { connection } = site([]);
    await expect(readRecords(country, "nobody", null, connection)).rejects.toThrow(UnknownPlayer);
    const refuse = { ...connection, get: async () => new Response("", { status: 429 }) };
    await expect(readRecords(country, "some one", null, refuse)).rejects.toThrow("429");
  });
});

describe("the accounts on a device", () => {
  const find = (id: number, taxon: number): SavedFind => ({ taxon, on: null, observation: id, area: "DE" });
  const records = (finds: SavedFind[]): Records => ({ version: 8, finds, others: [], changed: null, readAt: NOW });

  it("take over the copy of earlier versions, but only what counts", () => {
    const old: OldRecords = {
      version: 5, login: "some_one", changed: "2026-12-20T10:00:00Z", readAt: NOW,
      finds: [
        { ...find(1, 12716), confirmed: true }, { ...find(2, 12716), confirmed: false },
        { ...find(3, THRUSHES), confirmed: true }, { ...find(4, THRUSHES), confirmed: true, unlisted: "Turdus novus" },
      ],
    };
    expect(fromOldRecords(country, old)).toEqual({
      login: "some_one", icon: null,
      records: { version: 8, finds: [find(1, 12716)], others: [], changed: null, readAt: NOW },
    });
  });

  it("are read again when the copy does not fit the map any more", () => {
    const account = { login: "some_one", icon: null };
    const good = { ...account, records: records([find(1, 12716)]) };
    expect(checked(country, good)).toBe(good);
    expect(checked(country, { ...account, records: records([find(1, 999999999)]) }).records).toBeNull();
    expect(checked(country, { ...account, records: { ...good.records, version: 7 as 8 } }).records).toBeNull();
  });
});
