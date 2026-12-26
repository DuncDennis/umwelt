import type { Tier } from "@umwelt/game-core";

/**
 * One small sprite per tier. The shapes differ as well as the colours, so the
 * tiers can be told apart without colour vision.
 */
export const TIER_ART: Record<Tier, { colors: Record<string, string>; pixels: string[] }> = {
  common: {
    colors: { a: "#4b9148", b: "#35703a" },
    pixels: ["...aa", ".aaaa", ".aaba", "aaba.", "bb..."],
  },
  uncommon: {
    colors: { a: "#d9f2c4", b: "#8fbf83" },
    pixels: [".a.a.", "aabaa", ".bbb.", "aabaa", ".a.a."],
  },
  rare: {
    colors: { a: "#4b93ff", b: "#2b63c4", c: "#cfe2ff" },
    pixels: ["..b..", ".aaa.", "acaaa", "aaaab", ".abb."],
  },
  epic: {
    colors: { a: "#e55fb0", b: "#a83a80", c: "#ffe6f5" },
    pixels: ["..aa..", ".aaaa.", "aaccaa", "aaccaa", ".abba.", "..bb.."],
  },
  legendary: {
    colors: { a: "#ffb224", b: "#c97a08", c: "#fff3c9" },
    pixels: ["...a...", "...a...", "aaacaaa", ".aacaa.", "..aaa..", ".ab.ba.", ".b...b."],
  },
};

export const TIER_COLOR: Record<Tier, string> = {
  common: TIER_ART.common.colors.a!,
  uncommon: TIER_ART.uncommon.colors.a!,
  rare: TIER_ART.rare.colors.a!,
  epic: TIER_ART.epic.colors.a!,
  legendary: TIER_ART.legendary.colors.a!,
};
