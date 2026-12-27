/** iNaturalist asks for about one request per second. */
const SPACING_MS = 1000;

let next = 0;

/** Waits for a free second. Every request to the API goes through here, whoever asks. */
export async function turn(): Promise<void> {
  const at = Math.max(Date.now(), next);
  next = at + SPACING_MS;
  if (at > Date.now()) await new Promise((resolve) => setTimeout(resolve, at - Date.now()));
}
