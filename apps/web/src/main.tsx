import { StrictMode, Suspense, lazy } from "react";
import { createRoot } from "react-dom/client";
import { parsePlace } from "./atlas/location";
import "@fontsource-variable/atkinson-hyperlegible-next";

// The game and the atlas have separate styles, so moving between them loads the page again.
const isAtlas = () => parsePlace(location.hash) !== null;
const opened = isAtlas();
addEventListener("hashchange", () => isAtlas() !== opened && location.reload());

const Screen = opened
  ? lazy(async () => ({ default: (await import("./atlas/Atlas")).Atlas }))
  : lazy(async () => ({ default: (await import("./game/Game")).Game }));

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Suspense>
      <Screen />
    </Suspense>
  </StrictMode>,
);
