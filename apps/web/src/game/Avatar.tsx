import { useState } from "react";
import type { Account } from "./accounts";

/** The profile picture of a player, or their first letter. Without an account it is an empty silhouette. */
export function Avatar({ account }: { account: Pick<Account, "login" | "icon" | "picture"> | null }) {
  const [broken, setBroken] = useState<string | null>(null);
  const picture = account && (account.picture ?? account.icon);
  return (
    <span className="avatar" aria-hidden="true">
      {!account && <svg viewBox="0 0 20 20"><path d="M10 10.500a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM2.500 20a7.500 7.500 0 0 1 15 0Z" /></svg>}
      {account && (picture === null || picture === broken) && account.login[0]!.toUpperCase()}
      {picture && picture !== broken && <img src={picture} alt="" onError={() => setBroken(picture)} />}
    </span>
  );
}
