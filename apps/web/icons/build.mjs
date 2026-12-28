/**
 * Collects the icons named in taxa.json into src/hex/icons.json, so that the app
 * does not ship the whole set. Run it after changing taxa.json or icons/own:
 *   npm run icons -w @umwelt/web
 */
import { readFileSync, writeFileSync } from "node:fs";
import { icons } from "@iconify-json/game-icons";

const here = new URL(".", import.meta.url);
const taxa = JSON.parse(readFileSync(new URL("taxa.json", here), "utf8"));
const shapes = {};
for (const name of [...new Set(Object.values(taxa))].sort()) {
  if (name.startsWith("own:")) {
    const file = readFileSync(new URL(`own/${name.slice(4)}.svg`, here), "utf8");
    shapes[name] = file.replace(/^\s*<svg[^>]*>|<\/svg>\s*$/g, "");
  } else {
    const icon = icons.icons[name];
    if (!icon) throw new Error(`There is no icon called ${name}`);
    shapes[name] = icon.body;
  }
}
writeFileSync(new URL("../src/hex/icons.json", here), `${JSON.stringify({ taxa, shapes })}\n`);
console.log(`${Object.keys(shapes).length} icons for ${Object.keys(taxa).length} taxa`);
