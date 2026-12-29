/** Swings per second, times 2π. The first arrival takes about a third of a second, and most of the way half of that. */
const PACE = 13;
/** Below 1 a spring goes a little too far and comes back. At 1 it would not bounce at all. */
const DAMPING = 0.8;

/** Where a spring is after some seconds, as the way that is left and the speed. It rests at 0. */
export function spring(left: number, speed: number, seconds: number): [left: number, speed: number] {
  const fade = DAMPING * PACE;
  const swing = PACE * Math.sqrt(1 - DAMPING ** 2);
  const [cos, sin, rest] = [Math.cos(swing * seconds), Math.sin(swing * seconds), Math.exp(-fade * seconds)];
  const push = (speed + fade * left) / swing;
  return [rest * (left * cos + push * sin), rest * (speed * cos - (fade * push + swing * left) * sin)];
}

/** Gives way less and less, and never more than `most`. Small values stay as they are. */
export const yielding = (pull: number, most: number) => most * Math.tanh(pull / most);
