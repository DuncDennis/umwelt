import { TIERS } from "@umwelt/game-core";

export function App() {
  return (
    <main>
      <img src="/icon.svg" alt="" width="96" height="96" />
      <h1>Umwelt</h1>
      <p>Discover the species around you. The game is not playable yet.</p>
      <h2>Rarity tiers</h2>
      <ol>
        {TIERS.map((tier) => (
          <li key={tier}>{tier}</li>
        ))}
      </ol>
    </main>
  );
}
