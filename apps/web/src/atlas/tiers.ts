import type { Tier } from "@umwelt/game-core";

/**
 * One mark per tier. The shapes differ as well as the colours, so the tiers can
 * be told apart without colour vision. Paths are drawn on a 24 by 24 grid.
 */
export const TIER_SHAPE: Record<Tier, string> = {
  common: "M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16Z",
  uncommon: "M5 5h14v14H5Z",
  rare: "M12 2 22 12 12 22 2 12Z",
  epic: "M12 3 22.5 21h-21Z",
  legendary: "m12 1.5 3.2 7 7.6.9-5.6 5.2 1.5 7.5L12 18.3l-6.7 3.8 1.5-7.5L1.200 9.400l7.600-.9Z",
};

export const TIER_COLOR: Record<Tier, string> = {
  common: "#4b9148",
  uncommon: "#d9f2c4",
  rare: "#4b93ff",
  epic: "#e55fb0",
  legendary: "#ffb224",
};
