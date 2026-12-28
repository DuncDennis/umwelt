import type { Tier } from "@umwelt/game-core";
import { lch } from "./color";
import type { Cell } from "./grid";

/** Rings of facets in the frame that shows how rare a species is. */
export const FRAME = 3;

/** The line on both sides of a frame. Without it, silver and diamond fade into the pale page. */
export const FRAME_EDGE = "#24123a";

/** Lightness, chroma and hue of each metal. The lightness rises from bronze to diamond, so that they differ without colour too. */
const METALS = { common: [0.47, 0.1, 48], uncommon: [0.7, 0.012, 260], rare: [0.83, 0.17, 90] } as const;
const STARS = ["#ffffff", "#ffd9f4", "#9fe8ff", "#ffe9a8"];

/** A fixed number from 0 to 1 for each cell, so that a frame looks the same every time. */
function chance(q: number, r: number): number {
  const value = Math.sin(q * 127.1 + r * 311.7) * 43758.5453;
  return value - Math.floor(value);
}

/** The colour of one facet: bronze, silver, gold, diamond, or a night sky with stars. The light comes from the upper left. */
export function frameInk(tier: Tier, { q, r, x, y }: Cell): string {
  const side = Math.floor(Math.atan2(y, x) / (Math.PI / 3));
  const lit = Math.cos((side + 0.5) * (Math.PI / 3) + (Math.PI * 2) / 3);
  const luck = chance(q, r);
  if (tier === "legendary") {
    if (luck > 0.83) return STARS[Math.floor(luck * 1000) % STARS.length]!;
    return lch(0.17 + 0.16 * chance(r, q), 0.1, 285 + 45 * luck);
  }
  // Cut stone: neighbouring facets catch the light differently.
  if (tier === "epic") return luck > 0.6 ? "#ffffff" : lch(0.85 + 0.06 * lit - 0.12 * luck, 0.1, 210);
  const [lightness, chroma, hue] = METALS[tier];
  return lch(lightness + 0.1 * lit + 0.05 * (luck - 0.5), chroma, hue);
}
