import { useState } from "react";
import { sourceOf } from "../data/photos";
import type { Texts } from "../text";
import { useApp } from "../ui/app";
import type { SavedFind } from "./finds";
import { Recording } from "./Recording";

const FIRST = 12;

const pageOf = ({ observation }: SavedFind) => `https://www.inaturalist.org/observations/${observation}`;

export function placeText(t: Texts, { place, rough }: SavedFind): string {
  if (!place) return t.card.noPlace;
  return rough ? t.card.rough(place) : place;
}

/** Observations of the player. Each one links to its page on iNaturalist, and its sound recordings can be played. */
export function ObservationList({ own, author, title }: { own: readonly SavedFind[]; author: string; title: string }) {
  const { t } = useApp();
  const [all, setAll] = useState(false);
  return (
    <>
      <h3>{title}</h3>
      <ul className="observations">
        {(all ? own : own.slice(0, FIRST)).map((find) => (
          <li key={find.observation}>
            <a href={pageOf(find)} target="_blank" rel="noreferrer">
              {find.photos?.[0] ? <img {...sourceOf(find.photos[0].url, "square")} alt="" loading="lazy" decoding="async" /> : <i>{find.sounds && <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 8v4M6.500 5v10M10 2.500v15M13.500 6v8M17 8.500v3" /></svg>}</i>}
              <span>
                <b>{find.on ? t.card.on(find.on) : t.card.noDate}</b>
                {placeText(t, find)}
              </span>
              <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M8 4H4v12h12v-4M11 4h5v5M16 4l-7 7" /></svg>
            </a>
            {find.sounds?.map((sound) => (
              <Recording key={sound.url} sound={sound} author={author} source={pageOf(find)} title={`${find.on ? t.card.on(find.on) : t.card.noDate}, ${placeText(t, find)}`} />
            ))}
          </li>
        ))}
      </ul>
      {!all && own.length > FIRST && (
        <button type="button" className="quiet" onClick={() => setAll(true)}>{t.card.showAll(own.length)}</button>
      )}
    </>
  );
}
