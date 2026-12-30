import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Game } from "./game/Game";
import { watchInstall } from "./game/install";
import { LabBar } from "./LabBar";
import { watchPointer } from "./ui/pointer";
import "@fontsource-variable/atkinson-hyperlegible-next";

watchInstall();
watchPointer();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <LabBar />
    <Game />
  </StrictMode>,
);
