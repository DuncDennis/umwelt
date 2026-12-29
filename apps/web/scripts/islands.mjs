// Grows the islands in the ways of src/world/islands.ts and writes public/data/lab/*.json, for comparing map designs.
// Run `node scripts/islands.mjs`, or name the styles to make, such as `node scripts/islands.mjs round whole`.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const root = fileURLToPath(new URL("..", import.meta.url));
const vite = await createServer({ root, appType: "custom", logLevel: "error", server: { middlewareMode: true, ws: false, watch: null } });
const { KINGDOMS, indexCountry, viewArea } = await vite.ssrLoadModule("/src/data/country.ts");
const { SPOTS, STYLES, growKingdoms, stand } = await vite.ssrLoadModule("/src/world/islands.ts");

const country = indexCountry(JSON.parse(await readFile(`${root}/public/data/CE.json`, "utf8")), KINGDOMS);
const view = viewArea(country, country.file.country.id);
const tree = JSON.parse(await readFile(`${root}/src/world/tree.json`, "utf8"));
await mkdir(`${root}/public/data/lab`, { recursive: true });
for (const style of process.argv.length > 2 ? process.argv.slice(2) : STYLES) {
  const lands = growKingdoms(country, view, tree, style);
  for (const spots of SPOTS) {
    const plan = stand(country, lands, spots);
    await writeFile(`${root}/public/data/lab/${style}-${spots}.json`, JSON.stringify(plan));
    console.log(`${style}-${spots}: ${new Set(plan.filter((cell) => cell >= 0)).size.toLocaleString("en")} species placed`);
  }
}
await vite.close();
