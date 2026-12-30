import { memo, type CSSProperties, type ReactNode, type Ref } from "react";
import { ROOT, commonName, isSpecies, shortName, type AreaView } from "../data/country";
import { Emblem } from "../hex/Emblem";
import { HexIcon, HexLock } from "../hex/HexShape";
import { useTagged } from "../tags/TagMap";
import type { Tag } from "../tags/tags";
import { useApp } from "../ui/app";
import type { Label } from "./labels";
import { isNamed } from "./light";

/** Icons from this width on, in pixels, have the border of their rank. */
const BORDER_FROM = 18;

/** The symbols and names on the map: a lock for a locked region, and for others the icon of their group. They stay as they are while the pointer moves. */
export const Names = memo(function Names({ ref, labels, focus, unlocked }: {
  ref: Ref<HTMLDivElement>;
  labels: Label[];
  focus: number;
  unlocked: ReadonlySet<number>;
}) {
  const { country, language } = useApp();
  return (
    <div ref={ref} className="places" aria-hidden="true">
      {labels.map(({ taxon, x, y, size, symbol, named: withName, aside }) => {
        const species = isSpecies(country, taxon);
        const known = unlocked.has(taxon);
        const named = isNamed(country, unlocked, taxon);
        // The border tells the rank, as on the cards. On a tiny icon it would only be a blur.
        const sign = !known ? <HexLock /> : symbol < BORDER_FROM ? <HexIcon taxon={taxon} /> : <Emblem taxon={taxon} />;
        if (!withName) return <div key={taxon} className={known ? "symbol" : "symbol locked"} style={{ left: x, top: y, width: symbol }}>{sign}</div>;
        const style = { left: x, top: y, "--size": `${size}px`, "--symbol": `${symbol}px`, "--aside": `${aside}px` } as CSSProperties;
        const name = shortName(commonName(country, taxon, language), language);
        let face: ReactNode;
        // A found species has its picture.
        if (species) face = <>{!known && sign}<b>{name}</b></>;
        else if (focus === ROOT) face = <>{sign}<b>{name.split(" & ")[0]!}</b></>;
        else face = <>{sign}<b>{name}</b></>;
        return (
          <div key={taxon} className={`${known ? "known" : "locked"} ${species ? "species" : focus === ROOT ? "continent" : ""} ${named ? "named" : ""}`} style={style}>
            {face}
          </div>
        );
      })}
    </div>
  );
});

/** Says what the pointer is on. It follows the mouse without a new render, see placeSignpost in World.tsx. Otherwise it stands at the top of the map. */
export function Signpost({ ref, taxon, tag, view, unlocked, found, fixed, hint }: {
  ref: Ref<HTMLDivElement> | null;
  taxon: number;
  /** The tag that is lit up, if any. */
  tag: Tag | null;
  view: AreaView;
  unlocked: ReadonlySet<number>;
  /** Found species at or below each taxon. */
  found: ReadonlyMap<number, number>;
  fixed: boolean;
  /** A second tap opens the region, while a mouse needs no hint. */
  hint: boolean;
}) {
  const { country, language, t } = useApp();
  const tagged = useTagged(tag, taxon, view, unlocked);
  return (
    <div ref={ref} className={fixed ? "signpost fixed" : "signpost"} role="status">
      <b>
        {isNamed(country, unlocked, taxon) ? commonName(country, taxon, language)
          : isSpecies(country, taxon) ? t.world.unknownSpecies : t.world.lockedRegion}
      </b>
      <span>
        {t.ranks[country.file.taxa.rank[taxon]!]},{" "}
        {isSpecies(country, taxon)
          ? unlocked.has(taxon) ? t.world.found : t.world.notFound
          : unlocked.has(taxon) ? t.speciesOutOf(found.get(taxon) ?? 0, view.species[taxon]!) : t.world.oneSpecies}
        {hint && ` · ${t.world.tapAgain}`}
      </span>
      {tagged && <span>{tagged}</span>}
    </div>
  );
}
