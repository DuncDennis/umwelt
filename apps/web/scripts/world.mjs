// Places every species on the world map and writes public/data/CE-world.json.
// Run `npm run world` after the species data or the rules in src/world/plan.ts change.
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const root = fileURLToPath(new URL("..", import.meta.url));
const vite = await createServer({ root, appType: "custom", logLevel: "error", server: { middlewareMode: true, ws: false } });
const { KINGDOMS, indexCountry, viewArea } = await vite.ssrLoadModule("/src/data/country.ts");
const { planWorld } = await vite.ssrLoadModule("/src/world/plan.ts");

const country = indexCountry(JSON.parse(await readFile(`${root}/public/data/CE.json`, "utf8")), KINGDOMS);
const plan = planWorld(country, viewArea(country, country.file.country.id), JSON.parse(await readFile(`${root}/src/world/tree.json`, "utf8")));
await writeFile(`${root}/public/data/CE-world.json`, JSON.stringify(plan));
console.log(`${plan.filter((cell) => cell >= 0).length.toLocaleString("en")} species placed`);
await vite.close();
