import { hexagonPath } from "../hex/round";

/** Six rays, one from each corner of the sun. */
const RAYS = [0, 1, 2, 3, 4, 5].map((i) => {
  const [x, y] = [Math.sin((Math.PI / 3) * i), Math.cos((Math.PI / 3) * i)];
  return `M${(10 + 6.4 * x).toFixed(2)} ${(10 + 6.4 * y).toFixed(2)}L${(10 + 8.6 * x).toFixed(2)} ${(10 + 8.6 * y).toFixed(2)}`;
}).join("");

/** A sun while the app is light and a moon while it is dark, as the button beside it shows the language that is on. */
export const ModeIcon = ({ dark }: { dark: boolean }) => (
  <svg viewBox="0 0 20 20" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={dark ? "M16.800 12.300A7.300 7.300 0 0 1 7.700 3.200 7.300 7.300 0 1 0 16.800 12.300Z" : `${hexagonPath(10, 10, 4.1)}${RAYS}`} />
  </svg>
);
