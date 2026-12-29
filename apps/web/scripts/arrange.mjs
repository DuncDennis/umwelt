// Arranges the species in the ways of src/world/arrange.ts and writes public/data/lab/*.json, for comparing map designs.
// Run `node scripts/arrange.mjs`, or name the ones to make, such as `node scripts/arrange.mjs honeycomb cells`.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const root = fileURLToPath(new URL("..", import.meta.url));
const vite = await createServer({ root, appType: "custom", logLevel: "error", server: { middlewareMode: true, ws: false } });
const { KINGDOMS, indexCountry, viewArea } = await vite.ssrLoadModule("/src/data/country.ts");
const { ARRANGEMENTS, arrange } = await vite.ssrLoadModule("/src/world/arrange.ts");

const country = indexCountry(JSON.parse(await readFile(`${root}/public/data/CE.json`, "utf8")), KINGDOMS);
const view = viewArea(country, country.file.country.id);
const tree = JSON.parse(await readFile(`${root}/src/world/tree.json`, "utf8"));
await mkdir(`${root}/public/data/lab`, { recursive: true });
for (const kind of process.argv.length > 2 ? process.argv.slice(2) : ARRANGEMENTS) {
  const plan = arrange(country, view, tree, kind);
  await writeFile(`${root}/public/data/lab/${kind}.json`, JSON.stringify(plan));
  console.log(`${kind}: ${plan.filter((cell) => cell >= 0).length.toLocaleString("en")} species placed`);
}
await vite.close();
