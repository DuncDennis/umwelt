import { useEffect, useMemo, useState } from "react";
import { unlock } from "@umwelt/game-core";
import { isSpecies, type AreaView, type Country } from "../data/country";
import { pathOf } from "../game/finds";
import type { Game } from "../game/useGame";

/** A trial of island shapes. It is not part of the game. */
const OPTIONS = {
  islands: {
    drift: "Rifts by age, natural coasts", rifts: "Rifts by age, no randomness", riftsfine: "Rifts by age, more islands",
    coasts: "Today's coasts", calm: "Calm coasts", wild: "Wild coasts", wide: "Wide water", orders: "Order islands", plain: "Today's rules, no randomness",
  },
  seed: { 0: "1", 1: "2", 2: "3", 3: "4", 4: "5", 5: "6" },
  finds: { some: "60 finds", many: "600 finds", all: "No fog" },
} as const;
export interface Look { islands: keyof typeof OPTIONS.islands; seed: string; finds: keyof typeof OPTIONS.finds }
const LABELS = { islands: "Islands", seed: "Random map", finds: "Finds" };
const START: Look = { islands: "drift", seed: "0", finds: "many" };
const KEY = "umwelt.lab.rifts";

function saved(): Look {
  const look = { ...START };
  try {
    Object.assign(look, JSON.parse(localStorage.getItem(KEY) ?? "{}"));
  } catch {
    // Then it starts anew.
  }
  for (const part of Object.keys(OPTIONS) as (keyof Look)[]) if (!(look[part] in OPTIONS[part])) Object.assign(look, { [part]: START[part] });
  return look;
}

export function useLab(plan: number[]) {
  const [look, setLook] = useState(saved);
  const [plans, setPlans] = useState<Record<string, number[][]>>({});
  const { islands } = look;
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(look));
    } catch {
      // Private windows may refuse to store.
    }
  }, [look]);
  useEffect(() => {
    if (plans[islands]) return;
    void fetch(`${import.meta.env.BASE_URL}data/lab/${islands}.json`).then((response) => response.json() as Promise<number[][]>)
      .then((loaded) => setPlans((plans) => ({ ...plans, [islands]: loaded })));
  }, [islands, plans]);
  // The map stays as it is until the new one is there.
  const [shown, setShown] = useState(look);
  useEffect(() => {
    if (plans[islands]) setShown(look);
  }, [look, plans, islands]);
  const chooser = (
    <form className="lab" aria-label="Map design">
      {(Object.keys(OPTIONS) as (keyof Look)[]).map((part) => (
        <label key={part}>
          {LABELS[part]}
          <select disabled={part === "seed" && ["plain", "rifts", "riftsfine"].includes(islands)} id={`lab-${part}`} value={look[part]} onChange={(event) => setLook({ ...look, [part]: event.target.value })}>
            {Object.entries(OPTIONS[part]).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
          </select>
        </label>
      ))}
    </form>
  );
  const maps = plans[shown.islands];
  return { look: shown, chosen: maps?.[Number(shown.seed)] ?? maps?.[0] ?? plan, chooser };
}

/** Pretend finds among the species that are reported most, the same ones each time. */
export function sampleOf(country: Country, { records }: AreaView, size: number): number[] {
  const mixed = (species: number) => (Math.imul(species ^ (species >>> 7), 2654435761) >>> 0) / 2 ** 32;
  return country.file.taxa.id.map((_, taxon) => taxon).slice(country.firstSpecies)
    .sort((a, b) => records[b]! - records[a]!).slice(0, size * 4 + 500)
    .sort((a, b) => mixed(a) - mixed(b)).slice(0, size);
}

export function useSample(country: Country, game: Game, finds: Look["finds"]): Game {
  const { viewOf } = game;
  const sample = useMemo(() => {
    const species = sampleOf(country, viewOf(country.file.country.id), finds === "some" ? 60 : 600);
    const { id, parent } = country.file.taxa;
    const world = unlock(species.map((taxon) => pathOf(country, taxon)));
    const unlocked = new Set([...world.unlocked].map((one) => country.positionOf.get(one)!));
    if (finds === "all") for (let taxon = 0; taxon < country.size; taxon++) if (!isSpecies(country, taxon)) unlocked.add(taxon);
    const found = new Map<number, number>();
    for (const one of species) for (let at = one; at >= 0; at = parent[at]!) found.set(at, (found.get(at) ?? 0) + 1);
    const records = species.map((taxon, i) => ({ taxon: id[taxon]!, on: `2026-${String(1 + (i % 12)).padStart(2, "0")}-${String(1 + (i % 28)).padStart(2, "0")}`, area: null }));
    return { login: "", account: null, finds: records, species: world.species, unlocked, found, celebrations: [] };
  }, [country, viewOf, finds]);
  return { ...game, ...sample };
}
