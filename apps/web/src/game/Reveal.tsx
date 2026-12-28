import { useEffect, useState } from "react";
import { commonName, lineage, shortName } from "../data/country";
import { FacetPhoto, SHARP } from "../hex/FacetPhoto";
import { useAtlas } from "../ui/atlas";
import type { SavedFind, ViewOf } from "./finds";
import { Rarity } from "./Rarity";
import { Sheet } from "./Sheet";

const STEP_MS = 340;

/** The moment of a find: the lineage lights up from kingdom to species while the picture sharpens. */
export function Reveal({ find, opened, viewOf, more, onClose }: {
  find: SavedFind;
  /** Taxon ids that it unlocked. */
  opened: readonly number[];
  viewOf: ViewOf;
  /** Finds that wait to be shown after this one. */
  more: number;
  onClose: () => void;
}) {
  const { country, language, t } = useAtlas();
  const { taxa } = country.file;
  const taxon = country.positionOf.get(find.taxon)!;
  const path = lineage(country, taxon);
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const [step, setStep] = useState(calm ? path.length : 0);
  const done = step >= path.length;
  useEffect(() => {
    if (done) return;
    const timer = setTimeout(() => setStep(step + 1), STEP_MS);
    return () => clearTimeout(timer);
  }, [step, done]);

  const name = commonName(country, taxon, language);
  const sharpness = done ? SHARP : 1 + Math.floor(((SHARP - 1) * step * step) / (path.length * path.length));

  return (
    <Sheet label={t.reveal.label(name)} className={`reveal ${done ? "done" : ""}`} onClose={onClose}>
      <div className="portrait" onClick={() => setStep(path.length)}><FacetPhoto species={taxon} rings={sharpness} /></div>
      <ol className="branch">
        {path.map((above, i) => (
          <li key={above} className={i < step ? "lit" : undefined}>
            <small>{t.ranks[taxa.rank[above]!]}</small>
            <span>{i < step ? shortName(commonName(country, above, language), language) : "…"}</span>
            {i < step && opened.includes(taxa.id[above]!) && <b>{t.reveal.new}</b>}
          </li>
        ))}
      </ol>
      {done && (
        <div className="result">
          <h2>{name}</h2>
          <Rarity species={taxon} finds={[find]} viewOf={viewOf} />
          <button type="button" className="primary" onClick={onClose}>{more > 0 ? t.reveal.next(more) : t.reveal.back}</button>
        </div>
      )}
    </Sheet>
  );
}
