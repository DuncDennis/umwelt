import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { commonName } from "../data/country";
import { defaultPhoto } from "../data/defaultPhoto";
import { creditText, mayAdapt, photoCredit, photoUrl, sizedUrl, type OnlinePhoto } from "../data/photos";
import { DarkHex } from "../hex/DarkHex";
import { SpeciesIcon } from "../hex/SpeciesIcon";
import { ONLINE } from "../host";
import { useApp } from "../ui/app";
import { placeText } from "./ObservationList";
import type { Game } from "./useGame";
import type { SavedFind } from "./finds";

interface Slide {
  title: string;
  photo: OnlinePhoto;
}

/** The default photo of a species on iNaturalist, or the one from the photo file where that cannot be asked for. */
export function useMainPhoto(species: number): OnlinePhoto | null {
  const { country, photos } = useApp();
  const [main, setMain] = useState<OnlinePhoto | null>(null);
  useEffect(() => {
    let current = true;
    const stored = (): OnlinePhoto | null => {
      const [url, credit] = [photoUrl(country, photos, species, "square"), photoCredit(country, photos, species)];
      return url && credit ? { url, ...credit } : null;
    };
    defaultPhoto(country.file.taxa.id[species]!).catch(() => null).then((photo) => current && setMain(photo ?? stored()));
    return () => {
      current = false;
    };
  }, [country, photos, species]);
  return main;
}

/** Photos of a species to swipe through: the default one of iNaturalist first, then the player's own. */
export function Gallery({ species, own, game, veil, onPhoto }: {
  species: number;
  own: readonly SavedFind[];
  game: Game;
  /** Lies on the first photo. */
  veil?: ReactNode;
  /** The first photo shows, or will not come. */
  onPhoto?: (() => void) | undefined;
}) {
  const { country, inkOf, language, t } = useApp();
  const strip = useRef<HTMLUListElement>(null);
  const [at, setAt] = useState(0);
  const main = useMainPhoto(species);
  const name = commonName(country, species, language);
  useEffect(() => {
    if (!ONLINE) onPhoto?.();
  }, []);

  const slides: Slide[] = own.flatMap((find) =>
    (find.photos ?? []).map(({ url, licence }) => ({
      title: `${find.on ? t.card.on(find.on) : t.card.noDate}, ${placeText(t, find)}`,
      photo: { url, licence, author: game.login, source: `https://www.inaturalist.org/observations/${find.observation}` },
    })));
  const count = slides.length + 1;
  const go = (to: number) => {
    const { current } = strip;
    current?.scrollTo({ left: to * current.clientWidth, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };

  return (
    <section className="gallery" aria-label={t.card.pictures} style={{ "--land": inkOf(species) } as CSSProperties}>
      <ul
        ref={strip}
        tabIndex={0}
        aria-label={t.card.pictures}
        onScroll={({ currentTarget: { scrollLeft, clientWidth } }) => setAt(Math.round(scrollLeft / clientWidth))}
      >
        <li>
          <div className="stage">
            {!ONLINE && (own.length > 0 ? <SpeciesIcon species={species} label={name} /> : <DarkHex taxon={species} />)}
            {ONLINE && main && <img className={lookOf(main)} src={sizedUrl(main.url, "medium")} alt={name} onLoad={onPhoto} onError={onPhoto} />}
            {veil}
          </div>
          <p><b>{t.card.defaultPhoto}</b>{main && <PhotoCredit photo={main} />}</p>
        </li>
        {slides.map(({ title, photo }) => (
          <li key={photo.url}>
            <div className="stage"><img className={lookOf(photo)} src={sizedUrl(photo.url, "medium")} alt={`${name}, ${title}`} loading="lazy" decoding="async" /></div>
            <p><b>{title}</b><PhotoCredit photo={photo} /></p>
          </li>
        ))}
      </ul>
      {count > 1 && (
        <div className="turn">
          <button type="button" aria-label={t.card.previous} disabled={at === 0} onClick={() => go(at - 1)}>
            <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m12.500 4-6 6 6 6" /></svg>
          </button>
          <span>{t.outOf(at + 1, count)}</span>
          <button type="button" aria-label={t.card.next} disabled={at === count - 1} onClick={() => go(at + 1)}>
            <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m7.500 4 6 6-6 6" /></svg>
          </button>
        </div>
      )}
    </section>
  );
}

/** The edges of a photo fade into the colour that the species has on the map. A photo that may not be changed lies on that colour as it is. */
const lookOf = (photo: OnlinePhoto) => (mayAdapt(photo) ? "fading" : "whole");

export function PhotoCredit({ photo }: { photo: OnlinePhoto }) {
  const { t } = useApp();
  return <a href={photo.source} target="_blank" rel="noreferrer">{creditText(t, photo)}</a>;
}
