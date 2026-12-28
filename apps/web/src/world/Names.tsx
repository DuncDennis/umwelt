import { memo, type CSSProperties, type ReactNode, type Ref } from "react";
import { ROOT, commonName, isSpecies, shortName, type AreaView } from "../data/country";
import { HexIcon, HexLock, HexText } from "../hex/HexShape";
import { useApp } from "../ui/app";
import type { Label } from "./labels";
import { isNamed } from "./light";

/** The names on the map. A locked region has a lock instead. They stay as they are while the pointer moves. */
export const Names = memo(function Names({ labels, focus, unlocked }: { labels: Label[]; focus: number; unlocked: ReadonlySet<number> }) {
  const { country, language } = useApp();
  return (
    <div className="places" aria-hidden="true">
      {labels.map(({ taxon, x, y, size }) => {
        const species = isSpecies(country, taxon);
        const known = unlocked.has(taxon);
        const style = { left: x, top: y, "--size": `${size}px` } as CSSProperties;
        const name = shortName(commonName(country, taxon, language), language);
        let face: ReactNode;
        if (!isNamed(country, unlocked, taxon)) face = species ? <i>?</i> : <HexLock />;
        else if (species) face = <b>{name}</b>;
        else if (focus === ROOT) face = <HexText text={name.split(" & ")[0]!} rows={15} />;
        else face = <>{size > 34 && <HexIcon taxon={taxon} rows={15} />}<b>{name}</b></>;
        return (
          <div key={taxon} className={`${known ? "known" : "locked"} ${species ? "species" : focus === ROOT ? "continent" : ""}`} style={style}>
            {face}
          </div>
        );
      })}
    </div>
  );
});

/** Says what the pointer is on. It follows the mouse without a new render, see placeSignpost in World.tsx. For a finger it stands at the top of the map. */
export function Signpost({ ref, taxon, view, unlocked, found, finger }: {
  ref: Ref<HTMLDivElement> | null;
  taxon: number;
  view: AreaView;
  unlocked: ReadonlySet<number>;
  /** Found species at or below each taxon. */
  found: ReadonlyMap<number, number>;
  /** A second tap opens the region, while a mouse needs no hint. */
  finger: boolean;
}) {
  const { country, language, t } = useApp();
  return (
    <div ref={ref} className={finger ? "signpost fixed" : "signpost"} role="status">
      <b>
        {isNamed(country, unlocked, taxon) ? commonName(country, taxon, language)
          : isSpecies(country, taxon) ? t.world.unknownSpecies : t.world.lockedRegion}
      </b>
      <span>
        {t.ranks[country.file.taxa.rank[taxon]!]},{" "}
        {isSpecies(country, taxon)
          ? unlocked.has(taxon) ? t.world.found : t.world.notFound
          : unlocked.has(taxon) ? t.speciesOutOf(found.get(taxon) ?? 0, view.species[taxon]!) : t.world.oneSpecies}
        {finger && ` · ${t.world.tapAgain}`}
      </span>
    </div>
  );
}
