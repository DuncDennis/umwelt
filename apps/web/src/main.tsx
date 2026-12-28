import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Game } from "./game/Game";
import "@fontsource-variable/atkinson-hyperlegible-next";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Game />
  </StrictMode>,
);
