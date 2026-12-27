import { useState } from "react";
import type { Texts } from "../text";
import { useAtlas } from "../ui/atlas";
import type { SavedFind } from "./finds";

const FIRST = 12;

export function placeText(t: Texts, { place, rough }: SavedFind): string {
  if (!place) return t.card.noPlace;
  return rough ? t.card.rough(place) : place;
}

/** The player's observations of one species. Each one links to its page on iNaturalist. */
export function ObservationList({ own }: { own: readonly SavedFind[] }) {
  const { t } = useAtlas();
  const [all, setAll] = useState(false);
  return (
    <>
      <h3>{t.card.observations(own.length)}</h3>
      <ul className="observations">
        {(all ? own : own.slice(0, FIRST)).map((find) => (
          <li key={find.observation}>
            <a href={`https://www.inaturalist.org/observations/${find.observation}`} target="_blank" rel="noreferrer">
              {find.photos?.[0] ? <img src={find.photos[0].url} alt="" loading="lazy" decoding="async" /> : <i />}
              <span>
                <b>{find.on ? t.card.on(find.on) : t.card.noDate}</b>
                {placeText(t, find)}
                {!find.confirmed && <small>{t.card.unconfirmed}</small>}
              </span>
              <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M8 4H4v12h12v-4M11 4h5v5M16 4l-7 7" /></svg>
            </a>
          </li>
        ))}
      </ul>
      {!all && own.length > FIRST && (
        <button type="button" className="quiet" onClick={() => setAll(true)}>{t.card.showAll(own.length)}</button>
      )}
    </>
  );
}
