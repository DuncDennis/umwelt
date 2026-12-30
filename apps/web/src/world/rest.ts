/** How often to look whether the map still moves, and how many times at most, in case fingers hold it for long. */
const LOOK_MS = 100;
const LOOKS = 15;

/** Returns a function that waits until the map rests, so that other work takes no time from the frames of a zoom. All who ask meanwhile wait together. */
export function rester(moving: () => boolean): () => Promise<void> {
  let waiting: Promise<void> | null = null;
  const wait = async () => {
    for (let i = 0; i < LOOKS && moving(); i++) await new Promise((resolve) => setTimeout(resolve, LOOK_MS));
  };
  return () => (waiting ??= wait().finally(() => (waiting = null)));
}
