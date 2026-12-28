import { expect, it } from "vitest";
import raw from "../../public/data/CE.json?raw";
import rawNearby from "../../public/data/CE-nearby.json?raw";
import rawOutlines from "../../public/data/CE-outlines.json?raw";
import { KINGDOMS, ROOT, indexCountry, onlySpecies, presentChildren, speciesBelow, viewArea, type CountryFile } from "./country";
import { TOWNS, regionAt, speciesNear, type Nearby, type Outlines } from "./nearby";

const country = indexCountry(JSON.parse(raw) as CountryFile, KINGDOMS);
const view = viewArea(country, country.file.country.id);
const file = JSON.parse(rawNearby) as Nearby;
const outlines = JSON.parse(rawOutlines) as Outlines;
const species = (name: string) => country.file.taxa.name.indexOf(name, country.firstSpecies);

it("reads runs of cells that are not near and near", () => {
  const small: Nearby = { ...file, south: 45, west: 5, height: 1, width: 1, rows: 2, columns: 3, cells: [0, 1, 3], species: [[0, 1], [1, 2], [2, 1], [], [0, 1, 1, 1]] };
  const near = (lat: number, lon: number) => {
    const found = speciesNear(country, small, { lat, lon });
    return found && [...found].map((position) => position - country.firstSpecies);
  };
  expect(near(45.5, 5.5)).toEqual([0, 4]);
  expect(near(45.5, 6.5)).toEqual([1]);
  expect(near(46.5, 6.5)).toEqual([1, 2, 4]);
  // A cell that the map does not touch, and places beyond the grid.
  expect(near(45.5, 7.5)).toBeNull();
  expect(near(44.9, 5.5)).toBeNull();
  expect(near(45.5, 8.1)).toBeNull();
});

it("covers every species and every town", () => {
  expect(file.species).toHaveLength(country.size - country.firstSpecies);
  for (const town of TOWNS) expect(speciesNear(country, file, town)?.size, town.en).toBeGreaterThan(2000);
});

it("knows what lives around Munich and Rostock", () => {
  const [munich, rostock] = ["Munich", "Rostock"].map((name) => speciesNear(country, file, TOWNS.find(({ en }) => en === name)!)!);
  expect(munich!.size).toBe(7598);
  for (const name of ["Turdus merula", "Gentiana clusii"]) expect(munich!.has(species(name)), name).toBe(true);
  for (const name of ["Turdus merula", "Halichoerus grypus"]) expect(rostock!.has(species(name)), name).toBe(true);
  expect(munich!.has(species("Halichoerus grypus"))).toBe(false);
  expect(rostock!.has(species("Gentiana clusii"))).toBe(false);
});

it("leaves a view with only some species", () => {
  const [blackbird, beech] = [species("Turdus merula"), species("Fagus sylvatica")];
  const few = onlySpecies(country, view, (one) => one === blackbird || one === beech);
  expect(few.totals.species).toBe(2);
  expect(presentChildren(country, few, ROOT)).toHaveLength(2);
  expect(speciesBelow(country, few, ROOT).sort()).toEqual([blackbird, beech].sort());
  expect(few.tier[blackbird]).toBe(view.tier[blackbird]);
  expect(onlySpecies(country, view, () => true)).toEqual(view);
});

it("knows the region of a place", () => {
  expect(Object.keys(outlines).sort()).toEqual(country.file.areas.map(({ id }) => id).sort());
  const expected: Record<string, string> = {
    Munich: "DE-BY", Berlin: "DE-BE", Bremen: "DE-HB", Hamburg: "DE-HH", Ulm: "DE-BW", Salzburg: "AT", Vienna: "AT", Bregenz: "AT",
    Vaduz: "LI", Geneva: "CH", Luxembourg: "LU", Szczecin: "PL", Pilsen: "CZ", Bratislava: "SK", "Košice": "SK", Szeged: "HU", Maribor: "SI",
  };
  for (const [name, region] of Object.entries(expected)) expect(regionAt(outlines, TOWNS.find(({ en }) => en === name)!), name).toBe(region);
  expect(regionAt(outlines, { lat: 47.84, lon: 12.98 }), "Freilassing").toBe("DE-BY");
  expect(regionAt(outlines, { lat: 52.4, lon: 13.06 }), "Potsdam").toBe("DE-BB");
  // In the Baltic Sea, north of Rostock.
  expect(regionAt(outlines, { lat: 54.4, lon: 12.1 })).toBe("DE-MV");
});
