import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

/** The files that src/data/load.ts keeps on the device, and a hash of each to tell when it has changed. */
const DATA = ["CE.json", "CE-photos.json", "CE-world.json", "CE-tags.json"];
const hashOf = (file: string) => createHash("sha256").update(readFileSync(new URL(`public/data/${file}`, import.meta.url))).digest("hex");

export default defineConfig({
  // Relative addresses let the same build run in any folder, such as /umwelt/ on GitHub Pages.
  base: "./",
  plugins: [react()],
  define: { DATA_HASHES: JSON.stringify(Object.fromEntries(DATA.map((file) => [file, hashOf(file)]))) },
});
