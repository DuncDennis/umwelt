import type { Tier } from "@umwelt/game-core";
import { lch } from "./color";
import { rounded } from "./round";

/** The line on both sides of a frame. Without it, silver and diamond fade into the pale page. */
export const FRAME_EDGE = "#24123a";

/** What a frame is made of: a metal for each rarity, and for a challenge moss, which turns green once the badge is earned. */
export type Metal = Tier | "open" | "earned";

/** Lightness, chroma and hue of each metal, and how much its light side differs from the dark one. The lightness rises from bronze to diamond, so that they differ without colour too. */
const METALS: Record<Metal, readonly [light: number, chroma: number, hue: number, relief: number]> = {
  common: [0.5, 0.105, 50, 0.11],
  uncommon: [0.76, 0.012, 260, 0.11],
  rare: [0.83, 0.165, 88, 0.11],
  epic: [0.88, 0.075, 210, 0.11],
  legendary: [0.25, 0.1, 295, 0.06],
  open: [0.53, 0.035, 130, 0.1],
  earned: [0.6, 0.155, 143, 0.11],
};
const STARS = ["#ffffff", "#ffd9f4", "#9fe8ff", "#ffe9a8"];
/** The glints of cut stone on each side: where they start along it, how wide and how strong they are. */
const GLINTS = [[0.18, 0.1, 0.95], [0.38, 0.05, 0.8], [0.62, 0.16, 0.55], [0.86, 0.06, 0.9]] as const;

/** The colour of a surface of a metal. `lit` goes from -1 in the shade to 1 towards the light. */
export function metalInk(tier: Metal, lit: number): string {
  const [light, chroma, hue, relief] = METALS[tier];
  return lch(light + relief * lit, chroma, hue);
}

/** How far a side of a hexagon faces the light, which comes from the upper left. `angle` is the direction of its middle. */
export const litAt = (angle: number) => Math.cos(angle + (Math.PI * 2) / 3);

/** The size of what a frame holds, with 1 for its outer corners. `radius` is that of the corners in CSS pixels. Small frames are thicker, or they would be too thin to tell apart. */
export const insideFrame = (radius: number) => 1 - Math.max(0.115, Math.min(0.17, 5 / radius));

type Context = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
export type Point = readonly [x: number, y: number];

/** The corner of a hexagon. A `flat` one has a side at the top, and any other one a corner. */
export function cornerAt(radius: number, corner: number, flat: boolean): Point {
  const angle = (Math.PI / 3) * corner + (flat ? 0 : Math.PI / 6);
  return [radius * Math.cos(angle), radius * Math.sin(angle)];
}

/** Adds a hexagon to the path. */
export function hexagon(context: Context, x: number, y: number, radius: number, flat: boolean) {
  const outline = rounded([0, 1, 2, 3, 4, 5].map((corner): Point => {
    const [dx, dy] = cornerAt(radius, corner, flat);
    return [x + dx, y + dy];
  }));
  outline.forEach(([atX, atY], i) => (i === 0 ? context.moveTo(atX, atY) : context.lineTo(atX, atY)));
  context.closePath();
}

const between = ([ax, ay]: Point, [bx, by]: Point, share: number): Point => [ax + (bx - ax) * share, ay + (by - ay) * share];

/** A fixed number from 0 to 1, so that the stars are the same every time. */
function chance(...seeds: [number, number, number]): number {
  const value = Math.sin(seeds[0] * 127.1 + seeds[1] * 311.7 + seeds[2] * 74.7) * 43758.5453;
  return value - Math.floor(value);
}

/** A side of a hexagon is this many times as long as its frame is wide. Longer bars repeat the glints and stars after that. */
const REPEAT = 8;

/**
 * Draws a frame between two outlines with the same number of corners, both clockwise: a bar of bronze, silver, gold,
 * diamond or night sky, with a ridge along its middle. `pixel` is the size of a CSS pixel. What the frame holds stays in
 * sight.
 */
export function drawBar(context: Context, tier: Metal, outer: readonly Point[], inner: readonly Point[], pixel: number) {
  const ridge = outer.map((corner, i) => between(corner, inner[i]!, 0.5));
  const trace = (points: readonly Point[]) => {
    points.forEach(([x, y], i) => (i === 0 ? context.moveTo(x, y) : context.lineTo(x, y)));
    context.closePath();
  };
  const area = (points: readonly Point[]) => {
    context.beginPath();
    trace(points);
  };
  context.lineJoin = "miter";
  const sides = outer.map((from, side) => {
    const to = outer[(side + 1) % outer.length]!;
    const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
    const [ix, iy] = inner[side]!;
    const length = Math.hypot(dx, dy);
    const width = Math.abs((ix - from[0]) * dy - (iy - from[1]) * dx) / length;
    return { facing: Math.atan2(-dx, dy), width, pieces: Math.max(1, Math.round(length / width / REPEAT)), long: length > 2.6 * width };
  });
  const along = (points: readonly Point[], side: number, share: number) => between(points[side]!, points[(side + 1) % points.length]!, share);
  // The outer slope faces outwards, and the inner one the other way.
  for (const [from, to, way] of [[outer, ridge, 1], [ridge, inner, -1]] as const) {
    sides.forEach(({ facing }, side) => {
      area([along(from, side, 0), along(from, side, 1), along(to, side, 1), along(to, side, 0)]);
      context.fillStyle = context.strokeStyle = metalInk(tier, way * litAt(facing));
      context.fill();
      // Closes the hairline between two surfaces.
      context.lineWidth = pixel / 4;
      context.stroke();
    });
  }
  sides.forEach(({ width, pieces, facing, long }, side) => {
    // Along a round corner, one glint is enough.
    if (!long && (tier === "epic" ? Math.abs(Math.sin(facing * 3)) < 0.85 : side % 3 !== 0)) return;
    for (let piece = 0; piece < pieces; piece++) {
      if (tier === "epic") {
        for (const [start, wide, strength] of GLINTS) {
          const at = (points: readonly Point[], share: number) => along(points, side, (piece + share) / pieces);
          area([at(outer, start), at(outer, start + wide), at(inner, start + wide - 0.09), at(inner, start - 0.09)]);
          context.fillStyle = `rgb(255 255 255 / ${strength})`;
          context.fill();
        }
      }
      if (tier === "legendary") {
        for (let i = 0; i < 3; i++) {
          const star = piece * 3 + i;
          const share = (star + 0.2 + 0.6 * chance(side, star, 1)) / (3 * pieces);
          const [x, y] = between(along(inner, side, share), along(outer, side, share), 0.28 + 0.44 * chance(side, star, 2));
          drawStar(context, x, y, width * (0.37 + 0.35 * chance(side, star, 3)), Math.floor(chance(side, star, 4) * STARS.length));
        }
      }
    }
  });
  context.beginPath();
  trace(outer);
  trace(inner);
  context.strokeStyle = FRAME_EDGE;
  context.lineWidth = pixel;
  context.stroke();
}

/** Draws the frame of a hexagon. `pixel` is the size of a CSS pixel. */
export function drawFrame(context: Context, tier: Tier, x: number, y: number, radius: number, flat: boolean, pixel: number) {
  const corners = (size: number) => rounded([0, 1, 2, 3, 4, 5].map((corner): Point => {
    const [dx, dy] = cornerAt(size, corner, flat);
    return [x + dx, y + dy];
  }));
  drawBar(context, tier, corners(radius - pixel / 2), corners(radius * insideFrame(radius / pixel)), pixel);
}

function drawStar(context: Context, x: number, y: number, size: number, ink: number) {
  context.beginPath();
  for (let i = 0; i < 8; i++) {
    const reach = i % 2 === 0 ? size : size * 0.26;
    context.lineTo(x + reach * Math.cos((Math.PI / 4) * i), y + reach * Math.sin((Math.PI / 4) * i));
  }
  context.closePath();
  context.fillStyle = STARS[ink]!;
  context.fill();
}
