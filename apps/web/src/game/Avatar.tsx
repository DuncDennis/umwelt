import { useState } from "react";
import type { Account } from "./accounts";

/** The profile picture of a player, or their first letter while there is no connection. Without an account it is an empty silhouette. */
export function Avatar({ account }: { account: Pick<Account, "login" | "icon"> | null }) {
  const [broken, setBroken] = useState<string | null>(null);
  const picture = account?.icon ?? null;
  return (
    <span className="avatar" aria-hidden="true">
      <span>
        {!account && <svg viewBox="0 0 20 20"><path d="M10 10.500a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM2.500 20a7.500 7.500 0 0 1 15 0Z" /></svg>}
        {account && (picture === null || picture === broken) && account.login[0]!.toUpperCase()}
        {picture && picture !== broken && <img src={picture} alt="" onError={() => setBroken(picture)} />}
      </span>
    </span>
  );
}
