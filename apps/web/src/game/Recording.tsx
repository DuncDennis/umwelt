import { useRef, useState } from "react";
import { useApp } from "../ui/app";
import type { OwnSound } from "./finds";

/** The recording that plays. Starting another one pauses it. */
let playing: HTMLAudioElement | null = null;

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

/** A sound recording of an observation, played from iNaturalist. Nothing is loaded before the first press. */
export function Recording({ sound: { url, licence }, author, source, title }: {
  sound: OwnSound;
  author: string;
  /** The page of the observation. */
  source: string;
  /** Tells recordings apart for a screen reader. */
  title: string;
}) {
  const { t } = useApp();
  const audio = useRef<HTMLAudioElement>(null);
  const [plays, setPlays] = useState(false);
  const [failed, setFailed] = useState(false);
  const [at, setAt] = useState(0);
  /** Zero until the recording has begun to load. */
  const [length, setLength] = useState(0);

  const press = () => {
    const sound = audio.current!;
    if (plays) return sound.pause();
    // After a failure, such as a lost connection, the browser would not ask again by itself.
    if (failed) sound.load();
    setFailed(false);
    // A failure to load comes as an event as well. A pause before the start ends up here too, and is none.
    sound.play().catch(() => {});
  };

  return (
    <div className="recording">
      <audio
        ref={audio}
        src={url}
        preload="none"
        onPlay={({ currentTarget }) => {
          if (playing !== currentTarget) playing?.pause();
          playing = currentTarget;
          setPlays(true);
        }}
        onPause={() => setPlays(false)}
        onError={() => {
          setPlays(false);
          setFailed(true);
        }}
        onDurationChange={({ currentTarget: { duration } }) => setLength(Number.isFinite(duration) ? duration : 0)}
        onTimeUpdate={({ currentTarget: { currentTime } }) => setAt(currentTime)}
      />
      <button type="button" aria-label={`${plays ? t.card.pause : t.card.play}: ${title}`} onClick={press}>
        <svg viewBox="0 0 20 20" aria-hidden="true"><path d={plays ? "M5 4h3.500v12H5zM11.500 4H15v12h-3.500z" : "M6 3.500v13L16.500 10z"} /></svg>
      </button>
      <input
        type="range"
        aria-label={t.card.position}
        aria-valuetext={clock(at)}
        min={0}
        max={length || 1}
        step="any"
        value={length && Math.min(at, length)}
        disabled={!length}
        onChange={({ currentTarget: { valueAsNumber } }) => {
          audio.current!.currentTime = valueAsNumber;
          setAt(valueAsNumber);
        }}
      />
      <span>{length > 0 && `${clock(at)} / ${clock(length)}`}</span>
      <p role="status">{failed && t.card.noSound}</p>
      <a href={source} target="_blank" rel="noreferrer">{t.card.soundCredit(author, licence)}</a>
    </div>
  );
}
