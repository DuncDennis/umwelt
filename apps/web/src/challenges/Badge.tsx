import cuts from "../../icons/woodcut.json";
import { useMemo } from "react";
import { lineage, type Country } from "../data/country";
import { woodcutOf } from "../hex/woodcuts";
import { LogoPicture, usePrints } from "./LogoPicture";
import { parseLogo } from "./logo";

const tagIcons = import.meta.glob<string>("../tags/icons/*.png", { eager: true, import: "default", query: "?url&no-inline" });
/** The drawings by name, as in icons/woodcut.json. The prints of groups are named after the group. */
const byDrawing = new Map(Object.entries(cuts.groups).toReversed().map(([group, { drawing }]) => [drawing, group]));
const FALLBACK = "tree";

/** The address of a drawing for a challenge: that of a group, such as "beech", or of a tag, such as "forest". Any other name gives a tree. */
export const iconOf = (name: string): string =>
  tagIcons[`../tags/icons/${name}.png`] ?? woodcutOf(byDrawing.get(name) ?? "") ?? woodcutOf(byDrawing.get(FALLBACK)!)!;

/** The names of all drawings: first the tags, then the groups. */
export const DRAWINGS: readonly string[] = [...Object.keys(tagIcons).map((path) => path.slice("../tags/icons/".length, -".png".length)), ...byDrawing.keys()];
/** The drawing of a group, or that of the closest group above it that has one. */
export const drawingOf = (country: Country, taxon: number): string =>
  lineage(country, taxon).flatMap((step) => (cuts.groups as Record<string, { drawing: string }>)[country.file.taxa.name[step]!]?.drawing ?? []).at(-1) ?? FALLBACK;

/** How far the player is with a challenge. */
export interface Standing {
  /** What is found and confirmed, from 0 to 1 for the next level. */
  confirmed: number;
  /** What is found at all, confirmed or not. */
  found: number;
  /** So many levels are reached. */
  level: number;
  levels: number;
}
export const NOT_STARTED: Standing = { confirmed: 0, found: 0, level: 0, levels: 1 };
export const isSolved = ({ level }: Standing) => level > 0;

/** A circle that starts at the top. */
const RING = "M0-36A36 36 0 1 1 0 36A36 36 0 1 1 0-36";

/**
 * The icon of a challenge. It is gray until the challenge is solved. Then it gets its colour and a tick, and is the badge.
 * A logo that the maker gave it has its colours from the start, because they are what its maker chose.
 * The ring fills with the finds: yellow for those that wait, and green for the confirmed ones. Dots count the levels if there are several.
 */
export function Badge({ icon, logo: code, standing }: { icon: string; logo?: string | undefined; standing: Standing }) {
  const logo = useMemo(() => parseLogo(code), [code]);
  const cells = usePrints(logo?.kind === "print")?.[icon];
  const { confirmed, found, level, levels } = standing;
  const part = (share: number) => `${Math.min(1, share) * 100} 100`;
  const all = level === levels;
  return (
    <span className={isSolved(standing) ? "badge solved" : "badge"} aria-hidden="true">
      {logo && (logo.kind === "paint" || cells) ? <LogoPicture logo={logo} cells={cells} /> : <img src={iconOf(icon)} alt="" draggable={false} />}
      <svg viewBox="-40 -40 80 80">
        <path className="edge" d={RING} />
        <path className="track" d={RING} />
        {found > confirmed && !all && <path className="found" d={RING} pathLength="100" strokeDasharray={part(found)} />}
        {(all || confirmed > 0) && <path className="confirmed" d={RING} pathLength="100" strokeDasharray={part(all ? 1 : confirmed)} />}
        {isSolved(standing) && <g transform="translate(26 26)"><circle r="13" /><path className="tick" d="m-6 .5 4.500 4.500 8-9.500" /></g>}
        {levels > 1 && Array.from({ length: levels }, (_, i) => <circle key={i} className={i < level ? "level reached" : "level"} cx={(i - (levels - 1) / 2) * 13} cy="-33" r="5" />)}
      </svg>
    </span>
  );
}
