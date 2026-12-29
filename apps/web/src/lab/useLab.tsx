import { useEffect, useMemo, useState } from "react";
import { unlock } from "@umwelt/game-core";
import { isSpecies, type AreaView, type Country } from "../data/country";
import { pathOf } from "../game/finds";
import { ONLINE } from "../host";
import type { Game } from "../game/useGame";

/** A trial of map designs. It is not part of the game. */
const OPTIONS = {
  layout: { blocks: "Hexagons", honeycomb: "Honeycomb", cells: "Cells", wheel: "Wheel", path: "Path", today: "Today" },
  palette: { nature: "Nature", photos: "Photos", calm: "One hue", today: "Today" },
  backdrop: { black: "Black", none: "None", water: "Water" },
  finds: { some: "60 finds", many: "600 finds", all: "No fog", own: "My own" },
} as const;
export type Look = { [Part in keyof typeof OPTIONS]: keyof (typeof OPTIONS)[Part] };
const LABELS = { layout: "Layout", palette: "Colours", backdrop: "Background", finds: "Finds" };
export const START: Look = { layout: "honeycomb", palette: "nature", backdrop: "black", finds: "many" };
const KEY = "umwelt.lab";

/** Part of the address like #world?layout=wheel would clash with the pages, so the choice lives on the device. */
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
  const [plans, setPlans] = useState<Record<string, number[]>>({ today: plan });
  const { layout } = look;
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(look));
    } catch {
      // Private windows may refuse to store.
    }
  }, [look]);
  useEffect(() => {
    if (plans[layout]) return;
    void fetch(`${import.meta.env.BASE_URL}data/lab/${layout}.json`).then((response) => response.json() as Promise<number[]>)
      .then((loaded) => setPlans((plans) => ({ ...plans, [layout]: loaded })));
  }, [layout, plans]);
  // The colours and the finds change along with the layout, once that is there.
  const [shown, setShown] = useState(look);
  useEffect(() => {
    if (plans[layout]) setShown(look);
  }, [look, plans, layout]);
  const chooser = (
    <form className="lab" aria-label="Map design">
      {(Object.keys(OPTIONS) as (keyof Look)[]).map((part) => (
        <label key={part}>
          {LABELS[part]}
          <select id={`lab-${part}`} value={look[part]} onChange={(event) => setLook({ ...look, [part]: event.target.value })}>
            {Object.entries(OPTIONS[part]).filter(([value]) => ONLINE || value !== "own").map(([value, name]) => <option key={value} value={value}>{name}</option>)}
          </select>
        </label>
      ))}
    </form>
  );
  return { look: { ...shown, layout: plans[shown.layout] ? shown.layout : ("today" as const) }, chosen: plans[shown.layout] ?? plan, chooser };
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
    if (finds === "own") return null;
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
  return sample ? { ...game, ...sample } : game;
}
