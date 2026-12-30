const files = await fetch(`${import.meta.env.BASE_URL}data/icons.json`).then((answer) => answer.json() as Promise<Record<string, string>>);

/**
 * The address of a woodcut: of a group by its scientific name, or of the lock by "locked". The kingdoms, phyla, classes
 * and the orders with the most species have one.
 * The fine one is for cards. The other is simpler, for sizes of about 40 pixels. Printed by icons/woodcut.mjs from our own drawings.
 */
export function woodcutOf(name: string, fine = false): string | undefined {
  return files[`./woodcuts/${name}${fine ? "" : "-small"}.png`];
}

/** The simpler woodcut of a group without the colour of its kingdom, almost black. The lock has none. */
export function darkWoodcutOf(name: string): string | undefined {
  return files[`./woodcuts/${name}-dark.png`];
}
