import { useEffect, useRef, useState } from "react";
import { density, keepPainted } from "../hex/SpeciesIcon";
import { inTurn } from "../hex/turns";
import { INK, RADIUS, SPOTS, backgroundOf, carved, printed, type Logo } from "./logo";

/** The drawings of the game as cells, by name. They are only read once a logo needs them. */
type Prints = Readonly<Record<string, string>>;
let prints: Prints | null = null;
let reading: Promise<unknown> | null = null;
/** The drawings, or null until they are there. Without `wanted`, nothing is read. */
export function usePrints(wanted = true): Prints | null {
  const [, setReady] = useState(prints !== null);
  useEffect(() => {
    if (!wanted || prints) return;
    let here = true;
    reading ??= import("./prints.json").then((file) => (prints = file.default), () => (reading = null));
    void reading.then(() => here && setReady(true));
    return () => void (here = false);
  }, [wanted]);
  return prints;
}

const CORNERS = Array.from({ length: 6 }, (_, i) => [1.04 * Math.sin((i * Math.PI) / 3), 1.04 * Math.cos((i * Math.PI) / 3)] as const);
/** Draws a logo over all of a square canvas. Its outermost cells are cut by the circle. */
function draw(canvas: HTMLCanvasElement, colours: readonly string[]) {
  const { width } = canvas;
  const context = canvas.getContext("2d")!;
  const unit = width / 2 / (RADIUS - 1.4);
  context.setTransform(1, 0, 0, 1, width / 2, width / 2);
  context.beginPath();
  context.arc(0, 0, width / 2, 0, 2 * Math.PI);
  context.clip();
  context.fillStyle = INK;
  context.fillRect(-width, -width, 2 * width, 2 * width);
  const paths = new Map<string, Path2D>();
  colours.forEach((colour, cell) => {
    if (colour === INK) return;
    const [x, y] = SPOTS[cell]!;
    const path = paths.get(colour) ?? new Path2D();
    paths.set(colour, path);
    CORNERS.forEach(([a, b], i) => path[i === 0 ? "moveTo" : "lineTo"]((x + a) * unit, (y + b) * unit));
    path.closePath();
  });
  for (const [colour, path] of paths) {
    context.fillStyle = colour;
    context.fill(path);
  }
}

/** A round logo. `cells` is the drawing of a printed one. Without a drawing, only the background shows. A `patient` one waits for its turn, for when there are many. */
export function LogoPicture({ logo, cells, patient }: { logo: Logo; cells?: string | undefined; patient?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const key = JSON.stringify(logo);
  const paint = () => {
    if (!canvas.current) return;
    const side = Math.round(canvas.current.clientWidth * density());
    if (side === 0) return;
    // This also clears it.
    canvas.current.width = canvas.current.height = side;
    draw(canvas.current, logo.kind === "paint" ? carved(logo) : cells ? printed(cells, logo) : backgroundOf(logo));
  };
  useEffect(() => keepPainted(canvas.current!, () => void (patient ? inTurn(paint) : paint())), [key, cells]);
  return <canvas ref={canvas} className="logo" aria-hidden="true" />;
}
