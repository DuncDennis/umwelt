import { useEffect, useMemo, useState } from "react";
import { Sheet, closeSheet } from "../game/Sheet";
import { useApp } from "../ui/app";
import { hold, type Hold } from "../ui/hold";
import { Badge, type Standing } from "./Badge";
import { say, type Challenge } from "./challenges";

/** How challenges in a list are removed, as on the home screen of an iPhone: holding one lets all of them wiggle, each with a button. */
export interface Removing {
  /** Whether they wiggle. Then a tap does not open them. */
  on: boolean;
  hold: Hold;
  ask: (challenge: Challenge, standing: Standing) => void;
}

/** The state of that. `question` is the panel that asks before one goes, and `stop` ends the wiggling. */
export function useRemoving(count: number, onRemove: (id: string) => void) {
  const [on, setOn] = useState(false);
  const [asked, setAsked] = useState<{ challenge: Challenge; standing: Standing } | null>(null);
  const stop = () => setOn(false);
  // A tap beside them ends it too. An iPhone sends no click for a place without a control, and no `pointerup` after scrolling.
  useEffect(() => {
    if (!on || asked) return;
    const ending = new AbortController();
    const { signal } = ending;
    const isBeside = ({ target }: Event) => !(target instanceof Element && target.closest(".cards li, button, a, input, label"));
    let beside = false;
    addEventListener("pointerdown", (event) => (beside = isBeside(event)), { signal });
    addEventListener("pointerup", (event) => beside && isBeside(event) && stop(), { signal });
    addEventListener("keydown", ({ key }) => key === "Escape" && stop(), { signal });
    return () => ending.abort();
  }, [on, asked]);
  const removing: Removing = {
    on,
    hold: useMemo(() => hold(() => setOn(true)), []),
    ask: (challenge, standing) => setAsked({ challenge, standing }),
  };
  const question = asked && (
    <Question
      {...asked} onClose={() => setAsked(null)}
      onRemove={() => {
        if (count === 1) stop();
        onRemove(asked.challenge.id);
      }}
    />
  );
  return { removing, question, stop };
}

/** The badge comes with the question, because the challenge is gone while the panel still slides away. */
function Question({ challenge, standing, onRemove, onClose }: { challenge: Challenge; standing: Standing; onRemove: () => void; onClose: () => void }) {
  const { language, t } = useApp();
  const title = say(challenge.title, language);
  return (
    <Sheet label={t.challenges.removeOne(title)} className="really-remove" onClose={onClose}>
      <Badge icon={challenge.icon} logo={challenge.logo} standing={standing} />
      <h2>{title}</h2>
      <p>{t.challenges.reallyRemove}</p>
      <div className="ends">
        <button type="button" className="quiet" onClick={({ currentTarget }) => void closeSheet(currentTarget)}>{t.challenges.stay}</button>
        <button
          type="button" className="primary" onClick={({ currentTarget }) => {
            onRemove();
            void closeSheet(currentTarget);
          }}
        >{t.challenges.remove}</button>
      </div>
    </Sheet>
  );
}
