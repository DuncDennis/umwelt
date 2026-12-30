import { expect, test } from "vitest";
import raw from "../../public/data/CE.json?raw";
import tagged from "../../public/data/CE-tags.json?raw";
import { KINGDOMS, indexCountry, isSpecies, type CountryFile } from "../data/country";
import { settlePins } from "./TagMap";
import { ITSELF, LAYERS, RECORDS, TAGS, indexTags, layerOf, type TagFile } from "./tags";

const country = indexCountry(JSON.parse(raw) as CountryFile, KINGDOMS);
const file = JSON.parse(tagged) as TagFile;
const tags = indexTags(country, file);
const species = [...country.positionOf.values()].filter((taxon) => isSpecies(country, taxon));
const named = (name: string) => tags.of(country.file.taxa.name.lastIndexOf(name));

test("the file has a place for every species", () => {
  expect([...file.tags].sort()).toEqual([...TAGS].sort());
  for (const column of [file.of, file.role, file.habitat]) expect(column.length).toBe(species.length);
});

test("a species has one role and one or two habitats at most, and they rest on something", () => {
  for (const one of species) {
    const count = { role: 0, habitat: 0, badge: 0 };
    for (const tag of tags.of(one)) count[layerOf(tag)]++;
    expect(count.role, country.file.taxa.name[one]).toBe(tags.basis(one, "role") === null ? 0 : 1);
    expect(count.habitat > 0, country.file.taxa.name[one]).toBe(tags.basis(one, "habitat") !== null);
    expect(count.habitat).toBeLessThanOrEqual(2);
  }
});

test("a role or habitat that does not rest on the species itself names a group above it", () => {
  for (const one of species) {
    for (const layer of ["role", "habitat"] as const) {
      const basis = tags.basis(one, layer);
      if (basis === null || basis === ITSELF || basis === RECORDS) continue;
      expect(country.file.taxa.name[basis.group]).toBeTruthy();
    }
  }
});

test("a few species that anyone can check", () => {
  expect(named("Drosera rotundifolia")).toEqual(["producer", "wetland", "carnivorous"]);
  expect(named("Atropa bella-donna")).toContain("poisonous");
  expect(named("Amanita phalloides")).toEqual(expect.arrayContaining(["partner", "forest", "poisonous"]));
  expect(named("Vipera berus")).toContain("venomous");
  expect(named("Hirundo rustica")).toEqual(expect.arrayContaining(["predator", "migratory"]));
  expect(named("Allium ursinum")).not.toContain("poisonous");
});

test("every tag has species", () => {
  for (const layer of Object.values(LAYERS)) for (const tag of layer) expect(tags.having(tag).length, tag).toBeGreaterThan(5);
});

test("pins stay on the map, apart from each other and off the names", () => {
  const spots = Array.from({ length: 12 }, (_, i) => ({ x: 180 + i, y: 170 }));
  const name = { x: 185, y: 180, across: 40, down: 10 };
  const pins = settlePins(spots, 374, 340, [name]);
  pins.forEach((pin, i) => {
    expect(pin.x).toBeGreaterThan(20);
    expect(pin.x).toBeLessThan(354);
    expect(pin.y).toBeGreaterThan(20);
    expect(pin.y).toBeLessThan(320);
    expect(Math.abs(pin.x - name.x) >= 40 + 20 || Math.abs(pin.y - name.y) >= 10 + 20).toBe(true);
    for (const other of pins.slice(i + 1)) expect(Math.hypot(pin.x - other.x, pin.y - other.y)).toBeGreaterThan(36);
  });
});
