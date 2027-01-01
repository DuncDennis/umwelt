import { hexagonPath } from "../hex/round";

/** What stands above the names in the bar with the pages: three hexagons for the map, a leaf, a label, a rosette and a plus. */
const PATHS = {
  world: [[10, 5.6], [5.7, 13], [14.3, 13]].map(([x, y]) => hexagonPath(x!, y!, 4.1)).join(""),
  finds: "M4 16C3 8 8 3.500 17 3c0 9-4.500 14-12 12.500M3 17.500 11 9",
  tags: "M3 9.500V3h6.500l7.800 7.800-6.500 6.500ZM6.500 6.500h.01",
  challenges: "M10 2.500a5 5 0 1 1 0 10 5 5 0 0 1 0-10M7 12l-1.500 6L10 15.800l4.500 2.200L13 12M8 7.600l1.500 1.500 2.700-3",
  add: `${hexagonPath(10, 10, 8)}M10 6.500v7M6.500 10h7`,
};

export const TabIcon = ({ page }: { page: keyof typeof PATHS }) => (
  <i className="tab-icon"><svg viewBox="0 0 20 20" aria-hidden="true"><path d={PATHS[page]} /></svg></i>
);
