import type { Tier } from "@umwelt/game-core";
import { useEffect, useRef } from "react";
import { drawBar, type Point } from "../hex/frame";
import { density, keepPainted } from "../hex/SpeciesIcon";

/** The same numbers as in `.sheet` and `.framed` in game.css: the cut corners at the top, and the width of the frame. */
const CUT = { x: 26, y: 15 };
const WIDTH = 8;

/** The outline of a panel, `inset` pixels inside its edge. The cut corners stay parallel. */
export function outlineOf(width: number, height: number, inset: number): Point[] {
  const slope = Math.hypot(CUT.x, CUT.y);
  // Where the inner slope meets the inner side and the inner top.
  const x = CUT.x + (inset * (slope - CUT.x)) / CUT.y;
  const y = CUT.y + (inset * (slope - CUT.y)) / CUT.x;
  return [
    [width - x, inset], [width - inset, y], [width - inset, height - inset], [inset, height - inset], [inset, y], [x, inset],
  ];
}

/** The frame of a rarity around a panel. On a phone its lower side lies below the screen, because the panel stands on the edge. */
export function CardFrame({ tier }: { tier: Tier }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => keepPainted(canvas.current!, () => {
    if (!canvas.current) return;
    const { clientWidth: width, clientHeight: height } = canvas.current;
    if (width === 0 || height === 0) return;
    const pixels = density();
    canvas.current.width = Math.round(width * pixels);
    canvas.current.height = Math.round(height * pixels);
    const context = canvas.current.getContext("2d")!;
    context.scale(pixels, pixels);
    const bottom = height + (matchMedia("(min-width: 900px)").matches ? 0 : 2 * WIDTH);
    drawBar(context, tier, outlineOf(width, bottom, 0.5), outlineOf(width, bottom, WIDTH), 1);
  }), [tier]);
  return <canvas ref={canvas} className="card-frame" aria-hidden="true" />;
}
