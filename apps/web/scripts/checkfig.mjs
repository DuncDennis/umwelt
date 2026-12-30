// Checks a shaped map: one hexagon per species, and every class in one piece on its own land, away from the others.
import { readFileSync } from "node:fs";
const c = JSON.parse(readFileSync("public/data/CE.json")), { rank, parent, name } = c.taxa, first = rank.indexOf(6), ROW = 381, S = [1, ROW, ROW - 1, -1, -ROW, 1 - ROW];
for (const f of process.argv.slice(2)) {
  const { plan } = JSON.parse(readFileSync(f)), at = new Map(), owner = [];
  plan.forEach((cell, i) => { if (cell < 0) return; if (at.has(cell)) throw f; at.set(cell, first + i); });
  const island = (s) => { while (rank[s] > 2 && rank[parent[s]] >= 2) s = parent[s]; return s; };
  const touch = new Set(), groups = new Map();
  for (const [cell, s] of at) { const a = island(s); (groups.get(a) ?? groups.set(a, new Set()).get(a)).add(cell); for (const d of S) { const n = at.get(cell + d); if (n !== undefined && island(n) !== a) touch.add(name[a]); } }
  let split = 0; for (const cells of groups.values()) { const seen = new Set([[...cells][0]]); for (const x of seen) for (const d of S) if (cells.has(x + d)) seen.add(x + d); if (seen.size !== cells.size) split++; }
  console.log(f, at.size, "species", groups.size, "islands", split, "split", touch.size, "touching");
}
