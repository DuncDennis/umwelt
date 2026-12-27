import { useState } from "react";
import { tierOf, type AreaView } from "../data/country";
import { creditText, photoCredit, photoUrl } from "../data/photos";
import { useAtlas } from "./atlas";
import { TierIcon } from "./TierIcon";

/** A photo of a species, or of the best-recorded species on a branch. The default is a tiny square. */
export function Photo({ taxon, view, large = false }: { taxon: number; view: AreaView; large?: boolean }) {
  const { country, photos } = useAtlas();
  const [failed, setFailed] = useState<string>();
  const species = view.best[taxon]!;
  const url = photoUrl(country, photos, species, large ? "medium" : "square");
  if (!url || url === failed) {
    return (
      <span className="photo empty">
        <TierIcon tier={tierOf(view, species)} size={22} />
      </span>
    );
  }
  return <img className="photo" src={url} alt="" loading="lazy" decoding="async" onError={() => setFailed(url)} />;
}

/** A large photo of one species with its credit. */
export function Portrait({ taxon, name }: { taxon: number; name: string }) {
  const { country, photos, t } = useAtlas();
  const url = photoUrl(country, photos, taxon, "medium");
  const credit = photoCredit(country, photos, taxon);
  if (!url || !credit) return null;
  return (
    <figure>
      <img src={url} alt={name} />
      <figcaption><a href={credit.source} target="_blank" rel="noreferrer">{creditText(t, credit)}</a></figcaption>
    </figure>
  );
}
