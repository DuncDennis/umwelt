import { hexagonPath } from "../hex/round";
import { RisingLogo } from "../hex/RisingLogo";
import { useApp } from "../ui/app";
import { SyncStatus, UsernameForm, useNewAccount } from "./AccountSheet";
import { Sheet, closeSheet } from "./Sheet";
import type { Game } from "./useGame";

/** A camera, a person with a tick, and the hexagons of the map, one for each step in the texts of the welcome and of the empty list of finds. */
const STEPS = [
  "M4.500 7.500h2.300L8 5.700h4l1.200 1.800h2.300v7h-11ZM10 8.800a2.200 2.200 0 1 1 0 4.400 2.200 2.200 0 0 1 0-4.400",
  "M6.800 8.800a1.700 1.700 0 1 1 .01 0M3.800 14.200c0-2.300 1.300-3.700 3-3.700s2.700 1.100 3 2.600M11 11.500l1.800 1.800 3.700-4.300",
  [[10, 6.9], [7.300, 11.600], [12.700, 11.600]].map(([x, y]) => hexagonPath(x!, y!, 2.7)).join(""),
];

export function StepIcon({ step }: { step: number }) {
  return <svg viewBox="0 0 20 20" aria-hidden="true"><path className="ground-hex" d={hexagonPath(10, 10, 9.8)} /><path d={STEPS[step]} /></svg>;
}

/** What a new player sees first: how the game works in three steps, and the question for the username. Whoever closes it is in the practice world. */
export function Welcome({ game, onClose }: { game: Game; onClose: () => void }) {
  const { t } = useApp();
  useNewAccount(game, onClose);
  return (
    <Sheet label={t.welcome.title} className="welcome" onClose={onClose}>
      <div className="sea"><RisingLogo /></div>
      <h2>{t.welcome.title}</h2>
      <p>{t.welcome.about}</p>
      <ol>
        {t.welcome.steps.map((step, i) => (
          <li key={step}>
            <StepIcon step={i} />
            {step}
          </li>
        ))}
      </ol>
      <UsernameForm game={game} label={t.accounts.username} action={t.welcome.open} />
      <SyncStatus game={game} />
      <p><small>{t.welcome.counts}</small></p>
      <button type="button" className="later" onClick={({ currentTarget }) => void closeSheet(currentTarget)}>{t.welcome.later}</button>
    </Sheet>
  );
}
