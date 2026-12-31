import { useEffect } from "react";
import { commonName } from "../data/country";
import { useApp } from "../ui/app";
import { FullPhoto } from "./FullPhoto";
import { useMainPhoto } from "./Gallery";

/** The photo of a species on the whole screen, opened from its icon. */
export function SpeciesPhoto({ species, from, onClose }: { species: number; from: HTMLElement; onClose: () => void }) {
  const { country, language } = useApp();
  const photo = useMainPhoto(species);
  // The icon already says that there is none.
  useEffect(() => {
    if (photo === null) onClose();
  }, [photo, onClose]);
  return photo && <FullPhoto photo={photo} name={commonName(country, species, language)} from={from} onClose={onClose} />;
}
