import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Game } from "./game/Game";
import { watchInstall } from "./game/install";
import { watchDevice } from "./ui/dark";
import { keepSize } from "./ui/keepSize";
import { watchPointer } from "./ui/pointer";
import { putShapes } from "./hex/shapes";
import "@fontsource/averia-sans-libre/400.css";
import "@fontsource/averia-sans-libre/700.css";
import "@fontsource/averia-serif-libre/700.css";

putShapes();
watchDevice();
watchInstall();
watchPointer();
keepSize();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Game />
  </StrictMode>,
);
