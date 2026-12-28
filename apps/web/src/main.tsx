import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Game } from "./game/Game";
import { watchInstall } from "./game/install";
import "@fontsource-variable/atkinson-hyperlegible-next";

watchInstall();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Game />
  </StrictMode>,
);
