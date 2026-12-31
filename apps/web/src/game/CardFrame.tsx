import type { Tier } from "@umwelt/game-core";
import { useEffect, useRef } from "react";
import { drawBar, type Point } from "../hex/frame";
import { bent } from "../hex/round";
import { SOFT } from "../hex/shapes";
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

/** The same with corners that are bent along `soft` pixels, and on a wide screen also cut at the bottom. */
function softOutline(width: number, height: number, inset: number, soft: number, whole: boolean): Point[] {
  const top = outlineOf(width, height, inset);
  const corners: Point[] = whole ? [top[0]!, top[1]!, ...[top[1]!, top[0]!, top[5]!, top[4]!].map(([x, y]): Point => [x, height - y]), top[4]!, top[5]!] : top;
  return corners.flatMap((corner, i) => {
    const [from, to] = [corners[(i + corners.length - 1) % corners.length]!, corners[(i + 1) % corners.length]!].map((other): Point => {
      const share = Math.min(0.5, soft / Math.hypot(other[0] - corner[0], other[1] - corner[1]));
      return [corner[0] + (other[0] - corner[0]) * share, corner[1] + (other[1] - corner[1]) * share];
    }) as [Point, Point];
    return bent(from, corner, to, 5);
  });
}

/** The frame of a rarity around a panel. On a phone its lower side lies below the screen, because the panel stands on the edge. Around a card of the stack it is always `whole`. */
export function CardFrame({ tier, whole = false }: { tier: Tier; whole?: boolean }) {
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
    const wide = whole || matchMedia("(min-width: 900px)").matches;
    const bottom = height + (wide ? 0 : 2 * WIDTH);
    // Inside, the bends are a little shorter, so that the frame is equally wide there.
    drawBar(context, tier, softOutline(width, bottom, 0.5, SOFT, wide), softOutline(width, bottom, WIDTH, SOFT - 1.5, wide), 1);
  }), [tier, whole]);
  return <canvas ref={canvas} className="card-frame" aria-hidden="true" />;
}
