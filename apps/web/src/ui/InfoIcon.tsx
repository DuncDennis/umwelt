import { hexagonPath } from "../hex/round";

/** An i in a hexagon. The one in the header is for the app, the one beside a name for that group. */
export const InfoIcon = () => (
  <svg viewBox="0 0 20 20" aria-hidden="true"><path d={`${hexagonPath(10, 10, 8.5)}M10 9v5M10 5.500v1.800`} /></svg>
);
