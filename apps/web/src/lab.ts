import { useSyncExternalStore } from "react";
import { type AreaView, type Country } from "./data/country";
import type { SavedFind } from "./game/finds";

/** The trial of islands shaped like their classes. */
export const MAPS = { beetle: "Stag beetle", butterfly: "Butterfly", today: "Map of today" } as const;
export const COASTS = { clean: "Smooth", natural: "Rough" } as const;
export const FINDS = { "0": "None", "25": "25", "200": "200", "600": "600" } as const;
export interface Lab { map: keyof typeof MAPS; coast: keyof typeof COASTS; finds: keyof typeof FINDS }

const asked = new URLSearchParams(location.search);
const pick = <T extends object>(options: T, name: string, usual: keyof T) => (asked.get(name)! in options ? asked.get(name) as keyof T : usual);
let lab: Lab = { map: pick(MAPS, "map", "beetle"), coast: pick(COASTS, "coast", "clean"), finds: pick(FINDS, "finds", "200") };
const listeners = new Set<() => void>();
export function setLab(change: Partial<Lab>) {
  lab = { ...lab, ...change };
  listeners.forEach((listener) => listener());
}
export const useLab = () => useSyncExternalStore((listener) => (listeners.add(listener), () => listeners.delete(listener)), () => lab);
export const labNow = () => lab;
export const fileOf = ({ map, coast }: Lab) => (map === "today" ? "CE-world.json" : `lab/${map}-${coast}.json`);

/** Rows of the species that the page has a photo of. */
let pictured = new Set<number>();
export const setPictured = (rows: Set<number>) => void (pictured = rows);

/** Made-up finds. Often recorded species are more likely, and the same number always gives the same finds. */
export function demoFinds(country: Country, view: AreaView): SavedFind[] {
  const all = [...view.species.keys()].filter((taxon) => pictured.has(taxon - country.firstSpecies) && taxon >= country.firstSpecies && view.species[taxon]);
  let state = 7;
  const random = () => ((state = (Math.imul(state, 1103515245) + 12345) >>> 0) >>> 8) / 2 ** 24;
  const chosen = all.map((taxon) => ({ taxon, key: -Math.log(random() + 1e-9) / Math.sqrt(view.records[taxon]!) }))
    .sort((a, b) => a.key - b.key).slice(0, Number(lab.finds)).map(({ taxon }) => taxon);
  return chosen.map((taxon) => ({ taxon: country.file.taxa.id[taxon]!, on: "2026-12-30", area: null }));
}
