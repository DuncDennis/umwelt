import { useSyncExternalStore } from "react";

/** The script in index.html reads it as well, before anything is drawn. */
const KEY = "umwelt.mode";
/** The colour of the page, --ground in game.css, for the bars that a phone puts around it. */
const GROUND = { light: "#cfd9b4", dark: "#11190f" };

const isDark = () => document.documentElement.dataset.mode === "dark";
const listeners = new Set<() => void>();

function show(dark: boolean) {
  const mode = dark ? "dark" : "light";
  document.documentElement.dataset.mode = mode;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", GROUND[mode]);
  for (const listener of listeners) listener();
}

/** Whether a player has chosen on this device. */
let chosen = false;
try {
  chosen = localStorage.getItem(KEY) !== null;
} catch {
  // Private windows may refuse to read. The setting of the device counts then.
}

/** Until a player chooses, the app changes with the device. */
export function watchDevice() {
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", ({ matches }) => {
    if (!chosen) show(matches);
  });
}

/** Turns light to dark or back, and keeps that on the device. */
export function toggleDark() {
  chosen = true;
  show(!isDark());
  try {
    localStorage.setItem(KEY, isDark() ? "dark" : "light");
  } catch {
    // Without storage the choice lasts until the page closes.
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** Whether the app is dark. The style sheet knows by itself, but the map is drawn. */
export const useDark = () => useSyncExternalStore(subscribe, isDark);
