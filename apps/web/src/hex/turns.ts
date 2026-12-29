/** So many milliseconds of work go in one piece, and then the page gets so many to move and to listen. */
const WORK_MS = 5;
const PAUSE_MS = 12;

const waiting: (() => void)[] = [];
let busy = false;

function next() {
  const start = performance.now();
  while (waiting.length > 0 && performance.now() - start < WORK_MS) waiting.shift()!();
  busy = waiting.length > 0;
  if (busy) setTimeout(next, PAUSE_MS);
}

/** Does small pieces of work one after the other. Many photos can arrive at once, and together they would hold up the map. */
export function inTurn<T>(work: () => T): Promise<T> {
  return new Promise((resolve, reject) => {
    waiting.push(() => {
      try {
        resolve(work());
      } catch (error) {
        reject(error);
      }
    });
    if (!busy) setTimeout(next);
    busy = true;
  });
}
