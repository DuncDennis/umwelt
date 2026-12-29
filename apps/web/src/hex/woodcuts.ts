const files = import.meta.glob<string>("./woodcuts/*.png", { eager: true, import: "default", query: "?url&no-inline" });

/**
 * The address of a woodcut: of a group by its scientific name, or of the lock by "locked". The kingdoms, phyla, classes
 * and the orders with the most species have one.
 * The fine one is for cards. The other is simpler, for sizes of about 40 pixels. Printed by icons/woodcut.mjs from our own drawings.
 */
export function woodcutOf(name: string, fine = false): string | undefined {
  return files[`./woodcuts/${name}${fine ? "" : "-small"}.png`];
}
