const files = import.meta.glob<string>("./woodcuts/*.png", { eager: true, import: "default", query: "?url&no-inline" });

/**
 * The address of a woodcut: of a group by its scientific name, or of the lock by "locked". The kingdoms, phyla, classes
 * and the orders with the most species have one.
 * Printed by icons/woodcut.mjs from our own drawings.
 */
export function woodcutOf(name: string): string | undefined {
  return files[`./woodcuts/${name}.png`];
}

/** The woodcut of a group without the colour of its kingdom, almost black. The lock has none. */
export function darkWoodcutOf(name: string): string | undefined {
  return files[`./woodcuts/${name}-dark.png`];
}
