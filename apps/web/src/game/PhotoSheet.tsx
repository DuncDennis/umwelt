import { useLayoutEffect, useRef, useState } from "react";
import { commonName } from "../data/country";
import { sizedUrl } from "../data/photos";
import { ONLINE } from "../host";
import { useApp } from "../ui/app";
import { useMainPhoto } from "./Gallery";
import { PhotoCredit } from "./PhotoCredit";
import { Sheet } from "./Sheet";

/** A tap enlarges the photo this many times, and two fingers up to the most. */
const CLOSER = 2.5;
const MOST = 5;

/** The photo of a species as large as the panel allows. */
export function PhotoSheet({ species, onClose }: { species: number; onClose: () => void }) {
  const { country, language, t } = useApp();
  const photo = useMainPhoto(species);
  const name = commonName(country, species, language);
  const scientific = country.file.taxa.name[species]!;
  return (
    <Sheet label={name} className="photo-sheet" onClose={onClose}>
      <h2>{name}</h2>
      {scientific !== name && <p className="names"><i>{scientific}</i></p>}
      {ONLINE && photo ? <Zoomed key={photo.url} src={sizedUrl(photo.url, "large")} alt={name} /> : <p>{t.noPhoto}</p>}
      {photo && <p className="credit"><PhotoCredit photo={photo} /></p>}
    </Sheet>
  );
}

/** A photo that a tap or two fingers enlarge. It then scrolls inside its frame. */
function Zoomed({ src, alt }: { src: string; alt: string }) {
  const { t } = useApp();
  const frame = useRef<HTMLButtonElement>(null);
  const image = useRef<HTMLImageElement>(null);
  const zoom = useRef(1);
  const [near, setNear] = useState(false);

  /** Changes the size, and keeps the spot of the photo that is at this place on the screen. */
  const resize = (to: number, x: number, y: number) => {
    const [box, picture] = [frame.current!, image.current!];
    const before = picture.getBoundingClientRect();
    const [across, down] = [(x - before.left) / before.width, (y - before.top) / before.height];
    zoom.current = Math.min(MOST, Math.max(1, to));
    picture.style.width = `${zoom.current * 100}%`;
    const after = picture.getBoundingClientRect();
    box.scrollLeft += after.left + across * after.width - x;
    box.scrollTop += after.top + down * after.height - y;
    setNear(zoom.current > 1);
  };

  useLayoutEffect(() => {
    const box = frame.current!;
    let last: { apart: number } | null = null;
    const move = (event: TouchEvent) => {
      const [one, two] = event.touches;
      if (!one || !two) return void (last = null);
      event.preventDefault();
      const apart = Math.hypot(one.clientX - two.clientX, one.clientY - two.clientY);
      if (last) resize(zoom.current * (apart / last.apart), (one.clientX + two.clientX) / 2, (one.clientY + two.clientY) / 2);
      last = { apart };
    };
    const end = () => void (last = null);
    box.addEventListener("touchmove", move, { passive: false });
    box.addEventListener("touchend", end);
    box.addEventListener("touchcancel", end);
    return () => {
      box.removeEventListener("touchmove", move);
      box.removeEventListener("touchend", end);
      box.removeEventListener("touchcancel", end);
    };
  }, []);

  return (
    <button
      ref={frame}
      type="button"
      className={near ? "zoomed near" : "zoomed"}
      aria-label={near ? t.challenges.smaller(alt) : t.challenges.enlarge(alt)}
      onClick={(event) => {
        // A key has no place on the screen, so it enlarges the middle.
        const { left, top, width, height } = event.currentTarget.getBoundingClientRect();
        const byKey = event.detail === 0;
        resize(near ? 1 : CLOSER, byKey ? left + width / 2 : event.clientX, byKey ? top + height / 2 : event.clientY);
      }}
    >
      <img ref={image} src={src} alt={alt} />
    </button>
  );
}
