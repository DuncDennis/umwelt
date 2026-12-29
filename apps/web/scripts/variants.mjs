// Grows the map in several shapes and with several seeds, for comparing them. Writes public/data/lab/*.json.
// Run `node scripts/variants.mjs`, or name the variants to make.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const root = fileURLToPath(new URL("..", import.meta.url));
const vite = await createServer({ root, appType: "custom", logLevel: "error", server: { middlewareMode: true, ws: false, watch: null } });
const { KINGDOMS, indexCountry, viewArea } = await vite.ssrLoadModule("/src/data/country.ts");
const { planRifts } = await vite.ssrLoadModule("/src/world/rifts.ts");
const { SHAPE, planWorld } = await vite.ssrLoadModule("/src/world/plan.ts");

const VARIANTS = {
  coasts: {},
  calm: { coast: 0.45, shores: 0.5, bend: 0.45 },
  wild: { coast: 1.5, shores: 1.6, bend: 1.5 },
  wide: { coast: 0.8, water: 2.2 },
  orders: { coast: 0.7, orders: true },
  plain: { coast: 0, shores: 0, bend: 0 },
  // Water by age, see src/world/rifts.ts
  rifts: { from: 250, per: 100, rough: 0 },
  riftsfine: { from: 150, per: 100, rough: 0 },
  drift: { from: 250, per: 100, rough: 1 },
};
/** The numbers of the maps to show. Seed 0 of the coasts is the map of the game. */
const seedsOf = (name) => ({ plain: [0], rifts: [0], riftsfine: [0], drift: [0, 2, 5, 6, 7, 8], wide: [0, 2, 3, 4, 5, 6] })[name] ?? [0, 1, 2, 3, 4, 5];

const country = indexCountry(JSON.parse(await readFile(`${root}/public/data/CE.json`, "utf8")), KINGDOMS);
const view = viewArea(country, country.file.country.id);
const tree = JSON.parse(await readFile(`${root}/src/world/tree.json`, "utf8"));
const ages = JSON.parse(await readFile(process.env.AGES ?? `${root}/src/world/ages.json`, "utf8"));
await mkdir(`${root}/public/data/lab`, { recursive: true });
for (const name of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(VARIANTS)) {
  const plans = [];
  for (const seed of process.env.SEED ? [Number(process.env.SEED)] : seedsOf(name)) plans.push(VARIANTS[name].per ? planRifts(country, view, tree, ages, { ...VARIANTS[name], seed }) : planWorld(country, view, tree, { ...SHAPE, ...VARIANTS[name], seed }));
  await writeFile(`${root}/public/data/lab/${name}${process.env.SEED ?? ""}.json`, `[\n${plans.map((plan) => JSON.stringify(plan)).join(",\n")}\n]`);
  console.log(`${name}: ${plans.map((plan) => new Set(plan.filter((cell) => cell >= 0)).size).join(", ")} species placed`);
}
await vite.close();
