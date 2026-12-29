const files = import.meta.glob<string>("./woodcuts/*.png", { eager: true, import: "default", query: "?url" });

/**
 * The address of a woodcut: of a kingdom, phylum or class by its scientific name, or of the lock by "locked".
 * The fine one is for cards. The other is simpler, for sizes of about 40 pixels. Printed by icons/woodcut.mjs from our own drawings.
 */
export function woodcutOf(name: string, fine = false): string | undefined {
  return files[`./woodcuts/${name}${fine ? "" : "-small"}.png`];
}
