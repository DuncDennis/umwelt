import { useId } from "react";
import { lineage } from "../data/country";
import { useApp } from "../ui/app";
import { hexagonPath } from "./round";
import { darkWoodcutOf, woodcutOf } from "./woodcuts";

/** Marks a region that is still locked: a woodcut of a padlock. */
export function HexLock() {
  return <Print src={woodcutOf("locked")} name="hex-lock" />;
}

/** The address of the icon of a group. A group without a woodcut has that of the closest group above it. A `dark` icon is small and almost black. */
export function useIcon(taxon: number, fine?: boolean, dark?: boolean): string | undefined {
  const { country } = useApp();
  const names = country.file.taxa.name;
  const group = lineage(country, taxon).findLast((above) => woodcutOf(names[above]!));
  if (group === undefined) return undefined;
  return dark ? darkWoodcutOf(names[group]!) : woodcutOf(names[group]!, fine);
}

/** A woodcut whose rough edge is cut along a hexagon with round corners, with a clean line around it. */
function Print({ src, name }: { src: string | undefined; name: string }) {
  const id = useId();
  return (
    <svg className={name} viewBox="-39.6 -45 79.2 90" aria-hidden="true">
      <clipPath id={id}><path d={hexagonPath(0, 0, 44)} /></clipPath>
      <image href={src} x={-39.6} y={-45} width={79.2} height={90} clipPath={`url(#${id})`} />
      <path d={hexagonPath(0, 0, 43)} fill="none" stroke="#1b1420" strokeWidth={4} />
    </svg>
  );
}

/** The icon of a group. `fine` is for sizes above 60 pixels. */
export function HexIcon({ taxon, fine }: { taxon: number; fine?: boolean }) {
  return <Print src={useIcon(taxon, fine)} name="hex-icon" />;
}
